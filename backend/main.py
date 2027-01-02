from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
import re
import time
from typing import Any, Optional
import uuid

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
import httpx
from pydantic import BaseModel, Field
from sarvamai.core.api_error import ApiError

try:
    from backend.sarvam_adapters import MAX_UPLOAD, _format_api_error, upstream_status, router as sarvam_router
    from backend.sarvam_client import DEFAULT_SPEAKERS, LANGUAGE_NAMES, STORY_LENGTHS, STORY_MODES, SarvamClient
    from backend import account, auth, billing
    from backend.routers import cowork, voice_agent
except ModuleNotFoundError:
    from sarvam_adapters import MAX_UPLOAD, _format_api_error, upstream_status, router as sarvam_router
    from sarvam_client import DEFAULT_SPEAKERS, LANGUAGE_NAMES, STORY_LENGTHS, STORY_MODES, SarvamClient
    import account, auth, billing
    from routers import cowork, voice_agent

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "generated_audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
MAX_AUDIO_FILES = 40
AUDIO_MAX_AGE_SECONDS = 24 * 60 * 60
SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9._-]")

PROCESS_TEXT_COST = 4
PROCESS_FILE_COST = 10
NARRATE_COST = 5
BOOK_STORY_COST = 6
BOOK_STORY_NARRATED_COST = 12

_sarvam_instance: Optional[SarvamClient] = None


def get_sarvam() -> SarvamClient:
    """Lazily initialize SarvamClient so /health stays up even without a key."""
    global _sarvam_instance
    if _sarvam_instance is None:
        try:
            _sarvam_instance = SarvamClient()
        except ValueError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
    return _sarvam_instance


def _prune_audio_dir() -> None:
    """Keep generated_audio/ tidy by pruning stale or excess files."""
    try:
        now = time.time()
        files = sorted(
            (p for p in AUDIO_DIR.iterdir() if p.is_file() and p.suffix.lower() in {".wav", ".mp3"}),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        for idx, path in enumerate(files):
            try:
                age = now - path.stat().st_mtime
                if idx >= MAX_AUDIO_FILES or age > AUDIO_MAX_AGE_SECONDS:
                    path.unlink(missing_ok=True)
            except OSError:
                continue
    except OSError:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    billing.init_billing_db()
    _prune_audio_dir()
    yield
    if _sarvam_instance is not None:
        await _sarvam_instance.aclose()


app = FastAPI(title="Ink n Lens API", version="1.2.0", lifespan=lifespan)

# Explicit origins only (avoid "*" with allow_credentials=True)
DEFAULT_ORIGINS = [
    "https://ink-n-lens-by-sarvam-ai.vercel.app",
    "https://ink-n-lens.vercel.app",
]
if not os.getenv("RENDER"):  # Render sets this on the live server, which has no business with local pages
    DEFAULT_ORIGINS += [f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (5173, 5174, 5175)]
extra_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
allow_origins = list(dict.fromkeys(DEFAULT_ORIGINS + extra_origins))

# Register inner middlewares FIRST (Starlette executes middleware in LIFO order)
app.middleware("http")(auth.require_auth)
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000.0
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.1f}"
    return response


# Register CORSMiddleware LAST so it is the outermost layer and handles OPTIONS
# preflights and attaches CORS headers even on 401/403/500 responses.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Process-Time-Ms"],
)


def _sanitize_audio_filename(requested: Optional[str]) -> str:
    """A readable but unguessable name, so no request can overwrite another's audio."""
    stem = SAFE_FILENAME_RE.sub("_", Path(requested or "").stem).strip("._")[:40]
    return f"{stem or 'narration'}_{uuid.uuid4().hex}.wav"


async def _reserve_for_user(request: Request, cost: int, reason: str) -> tuple[Optional[str], int]:
    """Reserve credits when user auth is attached; returns (user_id, reserved_cost)."""
    try:
        user_id = billing.get_user_id(request)
    except HTTPException:
        # If auth.require_auth already enforces login globally, this only happens
        # when running in unauthenticated/no-auth mode.
        return None, 0
    idem = request.headers.get("Idempotency-Key")
    await run_in_threadpool(billing.reserve_credits, user_id, cost, reason, idem)
    return user_id, cost


async def _require_plan_for_epic(request: Request, length: str) -> None:
    user = getattr(request.state, "user", None)  # None only when sign-in is turned off
    if length == "epic" and user and not await run_in_threadpool(billing.epic_unlocked, user["id"]):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "PLAN_REQUIRED",
                "message": "Epic stories are part of the upgrade plans. Open Upgrade plans, or pick a shorter length.",
            },
        )


async def _refund_if_reserved(user_id: Optional[str], reserved_cost: int, reason: str) -> None:
    if user_id and reserved_cost > 0:
        try:
            await run_in_threadpool(billing.credit_wallet, user_id, reserved_cost, f"refund:{reason}")
        except Exception:
            logger.exception("Could not refund %s credits for %s", reserved_cost, reason)


class NarrateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=40000)  # well above the longest story the app writes
    language: str = Field(default="en-IN")
    speaker: Optional[str] = None
    pace: float = Field(default=1.0, ge=0.5, le=2.0)
    output_filename: Optional[str] = None


class BookStoryRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    author: str = Field(default="", max_length=160)
    book_key: Optional[str] = Field(default=None, max_length=120)
    chapter_hint: str = Field(default="", max_length=200)
    language: str = Field(default="en-IN")
    length: str = Field(default="medium")
    style: str = Field(default="cinematic")
    speaker: Optional[str] = None
    pace: float = Field(default=1.0, ge=0.5, le=2.0)
    auto_narrate: bool = Field(default=False)


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "ink-n-lens-api",
        "version": app.version,
        "api_key_configured": bool(os.getenv("SARVAM_API_KEY", "").strip()),
        "story_languages": len(LANGUAGE_NAMES),
        "voice_languages": len(DEFAULT_SPEAKERS),
        "max_upload_mb": MAX_UPLOAD // (1024 * 1024),
        "modes": list(STORY_MODES.keys()),
        "lengths": list(STORY_LENGTHS.keys()),
    }


@app.post("/process")
async def process_content(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    text: Optional[str] = Form(default=None),
    language: str = Form(default="en-IN"),
    mode: str = Form(default="story_and_quiz"),
    length: str = Form(default="medium"),
) -> dict[str, Any]:
    if file is None and (text is None or not text.strip()):
        raise HTTPException(
            status_code=400,
            detail="Provide either an uploaded document/PDF or non-empty text.",
        )
    if language not in LANGUAGE_NAMES:
        supported = ", ".join(sorted(LANGUAGE_NAMES.keys()))
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language '{language}'. Supported languages: {supported}",
        )
    resolved_mode = mode if mode in STORY_MODES else "story_and_quiz"
    resolved_length = length if length in STORY_LENGTHS else "medium"

    await _require_plan_for_epic(request, resolved_length)
    cost = PROCESS_FILE_COST if file is not None else PROCESS_TEXT_COST
    sarvam = get_sarvam()
    user_id, reserved = await _reserve_for_user(request, cost, "process")

    try:
        extracted_text = (text or "").strip()
        file_meta: dict[str, Any] = {}

        if file is not None:
            raw_bytes = await file.read(MAX_UPLOAD + 1)
            if not raw_bytes:
                raise HTTPException(status_code=400, detail="Uploaded file is empty.")
            if len(raw_bytes) > MAX_UPLOAD:
                raise HTTPException(status_code=413, detail="File is larger than 25 MB.")
            filename = file.filename or "upload.bin"
            content_type = file.content_type or "application/octet-stream"
            file_meta = {
                "filename": filename,
                "content_type": content_type,
                "size_bytes": len(raw_bytes),
            }
            doc_text = await sarvam.extract_document_text(raw_bytes, filename)
            if doc_text:
                extracted_text = f"{extracted_text}\n\n{doc_text}".strip()

        if not extracted_text:
            raise HTTPException(
                status_code=422,
                detail="Could not extract readable text from the input.",
            )

        result = await sarvam.reimagine_story(
            extracted_text,
            language,
            mode=resolved_mode,
            length=resolved_length,
        )

        return {
            "status": "ok",
            "source": file_meta or {"type": "raw_text"},
            "language": language,
            "mode": resolved_mode,
            "length": resolved_length,
            "credits_charged": reserved,
            "result": result,
        }
    except HTTPException as exc:
        await _refund_if_reserved(user_id, reserved, "process")
        raise
    except ValueError as exc:
        await _refund_if_reserved(user_id, reserved, "process")
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except httpx.HTTPStatusError as exc:
        await _refund_if_reserved(user_id, reserved, "process")
        code = exc.response.status_code if exc.response is not None else 502
        raise HTTPException(status_code=upstream_status(code), detail=f"Upstream Sarvam error ({code}).") from exc
    except httpx.HTTPError as exc:
        await _refund_if_reserved(user_id, reserved, "process")
        raise HTTPException(status_code=502, detail=f"Upstream network error: {exc}") from exc
    except Exception as exc:
        await _refund_if_reserved(user_id, reserved, "process")
        logger.exception("Request failed")
        raise HTTPException(status_code=500, detail="Something went wrong. Please try again.") from exc


@app.post("/narrate")
async def narrate_story(req: NarrateRequest, request: Request) -> dict[str, Any]:
    cleaned_text = req.text.strip()
    if not cleaned_text:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if req.language not in DEFAULT_SPEAKERS:
        supported = ", ".join(sorted(DEFAULT_SPEAKERS.keys()))
        raise HTTPException(
            status_code=400,
            detail=f"Voice narration is not supported for '{req.language}'. Supported languages: {supported}",
        )

    sarvam = get_sarvam()
    user_id, reserved = await _reserve_for_user(request, NARRATE_COST, "narrate")

    try:
        safe_name = _sanitize_audio_filename(req.output_filename)
        out_path = AUDIO_DIR / safe_name

        resolved_speaker = req.speaker or DEFAULT_SPEAKERS[req.language]
        audio = await sarvam.synthesize_speech(
            cleaned_text,
            language_code=req.language,
            speaker=resolved_speaker,
            pace=req.pace,
        )
        out_path.write_bytes(audio)
        meta = {
            "bytes_written": len(audio),
            "language": req.language,
            "speaker": resolved_speaker,
            "pace": req.pace,
        }

        await asyncio.to_thread(_prune_audio_dir)

        return {
            "status": "ok",
            "filename": safe_name,
            "audio_url": f"/audio/{safe_name}",
            "credits_charged": reserved,
            "meta": meta,
        }
    except HTTPException as exc:
        await _refund_if_reserved(user_id, reserved, "narrate")
        raise
    except ValueError as exc:
        await _refund_if_reserved(user_id, reserved, "narrate")
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ApiError as exc:
        await _refund_if_reserved(user_id, reserved, "narrate")
        raise HTTPException(status_code=upstream_status(exc.status_code), detail=f"Sarvam: {_format_api_error(exc.body)}") from exc
    except httpx.HTTPError as exc:
        await _refund_if_reserved(user_id, reserved, "narrate")
        raise HTTPException(status_code=502, detail=f"Upstream network error: {exc}") from exc
    except Exception as exc:
        await _refund_if_reserved(user_id, reserved, "narrate")
        logger.exception("Request failed")
        raise HTTPException(status_code=500, detail="Something went wrong. Please try again.") from exc


@app.get("/books/search")
async def search_books(q: str, limit: int = 6) -> dict[str, Any]:
    query = q.strip()
    if len(query) < 2:
        raise HTTPException(status_code=400, detail="Enter at least 2 characters to search for a book.")
    try:
        if _sarvam_instance is not None:
            results = await _sarvam_instance.fetch_book_results(query, limit=limit)
        else:
            async with httpx.AsyncClient(timeout=8.0) as http:
                resp = await http.get(
                    "https://openlibrary.org/search.json",
                    params={
                        "q": query,
                        "limit": max(1, min(limit, 12)),
                        "fields": "key,title,author_name,first_publish_year,cover_i,subject,first_sentence",
                    },
                    headers={"User-Agent": "InkNLens/1.2 (Sarvam Hackathon)"},
                )
                resp.raise_for_status()
                docs = resp.json().get("docs") or []
                results = []
                for doc in docs:
                    title = str(doc.get("title") or "").strip()
                    if not title:
                        continue
                    authors = doc.get("author_name") or []
                    cover_id = doc.get("cover_i")
                    first_sent = doc.get("first_sentence")
                    if isinstance(first_sent, list):
                        snippet = str(first_sent[0]).strip() if first_sent else ""
                    elif isinstance(first_sent, dict):
                        snippet = str(first_sent.get("value") or "").strip()
                    else:
                        snippet = str(first_sent or "").strip()
                    results.append({
                        "id": str(doc.get("key") or f"title:{title}"),
                        "title": title,
                        "author": ", ".join(str(a).strip() for a in authors[:2] if a) or "Unknown Author",
                        "year": doc.get("first_publish_year"),
                        "cover_url": f"https://covers.openlibrary.org/b/id/{cover_id}-M.jpg" if cover_id else None,
                        "subjects": [str(s).strip() for s in (doc.get("subject") or [])[:4] if s],
                        "snippet": snippet[:240],
                        "source": "openlibrary",
                    })
        return {"status": "ok", "query": query, "results": results, "notice": None}
    except (httpx.HTTPError, ValueError):
        return {
            "status": "ok",
            "query": query,
            "results": [],
            "notice": "Book catalog is temporarily unreachable — you can still generate an audio story directly from the title.",
        }


@app.post("/books/story")
async def create_book_audio_story(req: BookStoryRequest, request: Request) -> dict[str, Any]:
    title = req.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Book title cannot be empty.")
    if req.language not in LANGUAGE_NAMES:
        supported = ", ".join(sorted(LANGUAGE_NAMES.keys()))
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language '{req.language}'. Supported languages: {supported}",
        )
    resolved_length = req.length if req.length in STORY_LENGTHS else "medium"
    resolved_style = req.style if req.style in STORY_MODES else "cinematic"

    await _require_plan_for_epic(request, resolved_length)
    cost = BOOK_STORY_NARRATED_COST if req.auto_narrate else BOOK_STORY_COST
    sarvam = get_sarvam()
    user_id, reserved = await _reserve_for_user(request, cost, "books_story")

    try:
        result = await sarvam.generate_book_audio_story(
            title=title,
            author=req.author,
            language_code=req.language,
            length=resolved_length,
            style=resolved_style,
            book_key=req.book_key,
            chapter_hint=req.chapter_hint,
        )

        audio_url: Optional[str] = None
        narration_error: Optional[str] = None
        if req.auto_narrate and result.get("story") and req.language in DEFAULT_SPEAKERS:
            try:
                resolved_speaker = req.speaker or DEFAULT_SPEAKERS[req.language]
                wav_bytes = await sarvam.synthesize_speech(
                    result["story"],
                    language_code=req.language,
                    speaker=resolved_speaker,
                    pace=req.pace,
                )
                safe_name = _sanitize_audio_filename("book")
                (AUDIO_DIR / safe_name).write_bytes(wav_bytes)
                await asyncio.to_thread(_prune_audio_dir)
                audio_url = f"/audio/{safe_name}"
            except Exception:
                logger.exception("Book narration failed")
                narration_error = "Narration failed. The story is ready; try Play audio again."
                extra = BOOK_STORY_NARRATED_COST - BOOK_STORY_COST
                await _refund_if_reserved(user_id, extra if reserved else 0, "books_narration")
                reserved = BOOK_STORY_COST if reserved else 0

        return {
            "status": "ok",
            "result": result,
            "audio_url": audio_url,
            "credits_charged": reserved,
            "narration_error": narration_error,
        }
    except HTTPException as exc:
        await _refund_if_reserved(user_id, reserved, "books_story")
        raise
    except ValueError as exc:
        await _refund_if_reserved(user_id, reserved, "books_story")
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except httpx.HTTPStatusError as exc:
        await _refund_if_reserved(user_id, reserved, "books_story")
        code = exc.response.status_code if exc.response is not None else 502
        raise HTTPException(status_code=upstream_status(code), detail=f"Upstream Sarvam error ({code}).") from exc
    except httpx.HTTPError as exc:
        await _refund_if_reserved(user_id, reserved, "books_story")
        raise HTTPException(status_code=502, detail=f"Upstream network error: {exc}") from exc
    except Exception as exc:
        await _refund_if_reserved(user_id, reserved, "books_story")
        logger.exception("Request failed")
        raise HTTPException(status_code=500, detail="Something went wrong. Please try again.") from exc


@app.get("/audio/{filename}")
async def get_audio(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = (AUDIO_DIR / safe_name).resolve()
    if target.parent != AUDIO_DIR.resolve() or not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found.")
    media_type = "audio/mpeg" if safe_name.lower().endswith(".mp3") else "audio/wav"
    return FileResponse(
        path=target,
        media_type=media_type,
        filename=safe_name,
        headers={"Cache-Control": "public, max-age=3600"},
    )


app.include_router(sarvam_router)
app.include_router(auth.router)
app.include_router(account.router)
app.include_router(billing.router)
app.include_router(voice_agent.router)
app.include_router(cowork.router)
