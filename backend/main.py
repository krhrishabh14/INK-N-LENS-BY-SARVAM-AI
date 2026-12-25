from __future__ import annotations

import inspect
import os
import uuid
from pathlib import Path
from typing import Any, Optional, cast

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

try:
    from backend.sarvam_adapters import router as sarvam_router
    from backend.sarvam_client import SarvamClient
except ModuleNotFoundError:
    from sarvam_adapters import router as sarvam_router
    from sarvam_client import SarvamClient

app = FastAPI(title="Ink n Lens API", version="1.0.0")

# Explicit origins only (avoid "*" with allow_credentials=True)
DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:5175",
    "http://127.0.0.1:5175",
]
extra_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
allow_origins = list(dict.fromkeys(DEFAULT_ORIGINS + extra_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "generated_audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)

sarvam = SarvamClient()
sarvam_any = cast(Any, sarvam)


async def _maybe_await(fn: Any, *args: Any, **kwargs: Any) -> Any:
    res = fn(*args, **kwargs)
    return await res if inspect.isawaitable(res) else res


async def _call_with_signature_fallback(
    fn: Any,
    candidates: list[tuple[tuple[Any, ...], dict[str, Any]]],
) -> Any:
    last_type_err: Optional[TypeError] = None
    for args, kwargs in candidates:
        try:
            return await _maybe_await(fn, *args, **kwargs)
        except TypeError as exc:
            last_type_err = exc
    if last_type_err is not None:
        raise last_type_err
    return await _maybe_await(fn)


def _supports_kwarg(fn: Any, name: str) -> bool:
    try:
        sig = inspect.signature(fn)
    except (TypeError, ValueError):
        return False
    for param in sig.parameters.values():
        if param.kind == inspect.Parameter.VAR_KEYWORD:
            return True
        if param.name == name:
            return True
    return False


class NarrateRequest(BaseModel):
    text: str = Field(..., min_length=1)
    language: str = Field(default="en-IN")
    speaker: Optional[str] = None
    output_filename: Optional[str] = None


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "ink-n-lens-api",
        "audio_dir": str(AUDIO_DIR),
    }


@app.post("/process")
async def process_content(
    file: Optional[UploadFile] = File(default=None),
    text: Optional[str] = Form(default=None),
    language: str = Form(default="en-IN"),
    mode: str = Form(default="story_and_quiz"),
) -> dict[str, Any]:
    if file is None and (text is None or not text.strip()):
        raise HTTPException(
            status_code=400,
            detail="Provide either an uploaded document/PDF or non-empty text.",
        )

    try:
        extracted_text = (text or "").strip()
        file_meta: dict[str, Any] = {}

        if file is not None:
            raw_bytes = await file.read()
            filename = file.filename or "upload.bin"
            content_type = file.content_type or "application/octet-stream"
            file_meta = {
                "filename": filename,
                "content_type": content_type,
                "size_bytes": len(raw_bytes),
            }
            extract_fn = getattr(sarvam_any, "extract_document_text", None)
            if callable(extract_fn):
                doc_text = await _call_with_signature_fallback(
                    extract_fn,
                    [
                        ((), {"file_bytes": raw_bytes, "filename": filename}),
                        (
                            (),
                            {
                                "raw_bytes": raw_bytes,
                                "filename": filename,
                                "content_type": content_type,
                            },
                        ),
                        ((raw_bytes, filename), {}),
                        ((raw_bytes,), {}),
                    ],
                )
                if doc_text:
                    extracted_text = f"{extracted_text}\n\n{doc_text}".strip()
            elif not extracted_text:
                extracted_text = raw_bytes.decode("utf-8", errors="ignore").strip()

        if not extracted_text:
            raise HTTPException(
                status_code=422,
                detail="Could not extract readable text from the input.",
            )

        reimagine_fn = getattr(sarvam_any, "reimagine_story", None)
        if callable(reimagine_fn):
            preferred_kwargs: dict[str, Any] = {}
            if _supports_kwarg(reimagine_fn, "language"):
                preferred_kwargs["language"] = language
            if _supports_kwarg(reimagine_fn, "mode"):
                preferred_kwargs["mode"] = mode

            candidates: list[tuple[tuple[Any, ...], dict[str, Any]]] = [
                ((extracted_text,), preferred_kwargs),
                ((extracted_text,), {"language": language, "mode": mode}),
                ((extracted_text,), {"mode": mode}),
                ((extracted_text, mode), {}),
                ((extracted_text,), {}),
            ]
            result = await _call_with_signature_fallback(reimagine_fn, candidates)
        else:
            result = {
                "story": extracted_text[:1500],
                "quiz": [],
                "language": language,
            }

        return {
            "status": "ok",
            "source": file_meta or {"type": "raw_text"},
            "language": language,
            "mode": mode,
            "result": result,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/narrate")
async def narrate_story(req: NarrateRequest) -> dict[str, Any]:
    cleaned_text = req.text.strip()
    if not cleaned_text:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    try:
        filename = req.output_filename or f"{uuid.uuid4().hex}.wav"
        safe_name = Path(filename).name
        if not safe_name.lower().endswith((".wav", ".mp3")):
            safe_name = f"{safe_name}.wav"
        out_path = AUDIO_DIR / safe_name

        narrate_fn = (
            getattr(sarvam_any, "synthesize_speech", None)
            or getattr(sarvam_any, "synthesize_narration", None)
            or getattr(sarvam_any, "text_to_speech", None)
            or getattr(sarvam_any, "narrate", None)
        )
        if not callable(narrate_fn):
            raise HTTPException(
                status_code=501,
                detail="No narration method found on SarvamClient.",
            )

        speaker_kwargs: dict[str, Any] = (
            {"speaker": req.speaker} if req.speaker else {}
        )
        audio_info = await _call_with_signature_fallback(
            narrate_fn,
            [
                (
                    (cleaned_text,),
                    {
                        "language": req.language,
                        "output_path": out_path,
                        **speaker_kwargs,
                    },
                ),
                (
                    (cleaned_text,),
                    {
                        "language": req.language,
                        "output_dir": AUDIO_DIR,
                        **speaker_kwargs,
                    },
                ),
                (
                    (cleaned_text,),
                    {"language": req.language, "output_path": out_path},
                ),
                ((cleaned_text,), {"language": req.language}),
                ((cleaned_text, req.language), {}),
                ((cleaned_text,), {}),
            ],
        )

        # If synthesize_speech returned raw bytes instead of writing out_path, persist it
        if isinstance(audio_info, (bytes, bytearray)):
            out_path.write_bytes(bytes(audio_info))
            meta: dict[str, Any] = {"bytes_written": len(audio_info)}
        elif isinstance(audio_info, dict):
            meta = audio_info
            returned_path = audio_info.get("output_path") or audio_info.get("file_path")
            if returned_path and Path(returned_path).is_file() and not out_path.exists():
                out_path.write_bytes(Path(returned_path).read_bytes())
        else:
            meta = {}

        return {
            "status": "ok",
            "filename": safe_name,
            "audio_url": f"/audio/{safe_name}",
            "meta": meta,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/audio/{filename}")
async def get_audio(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = AUDIO_DIR / safe_name
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found.")
    media_type = "audio/mpeg" if safe_name.lower().endswith(".mp3") else "audio/wav"
    return FileResponse(path=target, media_type=media_type, filename=safe_name)


app.include_router(sarvam_router)