from pathlib import Path
import re
from uuid import uuid4

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from sarvam_client import SarvamClient

app = FastAPI(title="Ink n Lens — Sarvam AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

AUDIO_DIR = Path("generated_audio")
AUDIO_DIR.mkdir(exist_ok=True)


class NarrateRequest(BaseModel):
    text: str
    language_code: str = "en-IN"
    speaker: str = "shubh_en_narration"
    pace: float = 1.0


def _strip_reasoning(raw: str) -> str:
    return re.sub(r"<think>[\s\S]*?</think>", "", raw or "", flags=re.IGNORECASE).strip()


def _extract_story_and_quiz(raw_content: str) -> tuple[str, list[dict[str, str]]]:
    cleaned = _strip_reasoning(raw_content)

    # Optional split if Sarvam 105B outputs a "Quiz:" / "Active-Recall Quiz:" section
    split_match = re.search(
        r"(?:^|\n)#*\s*(?:Active[- ]Recall\s+)?Quiz\s*:?\s*\n",
        cleaned,
        flags=re.IGNORECASE,
    )
    if not split_match:
        return cleaned, []

    story = cleaned[: split_match.start()].strip()
    quiz_block = cleaned[split_match.end() :].strip()

    items: list[dict[str, str]] = []
    for block in re.split(r"\n(?=\s*(?:\d+[\).\]]|[-*])\s*)", quiz_block):
        block = block.strip()
        if not block:
            continue
        q_match = re.search(r"(?:Q(?:uestion)?\s*[:\-]\s*)?(.+?)(?:\n+\s*A(?:nswer)?\s*[:\-]\s*(.+))?$", block, flags=re.DOTALL | re.IGNORECASE)
        if q_match:
            question = re.sub(r"^\s*(?:\d+[\).\]]|[-*])\s*", "", q_match.group(1)).strip()
            answer = (q_match.group(2) or "Review the narrative above.").strip()
            if question:
                items.append({"question": question, "answer": answer})

    return (story or cleaned), items[:3]


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/process")
async def process_input(
    text: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
):
    try:
        client = SarvamClient()

        if file is not None:
            file_bytes = await file.read()
            if file.filename and file.filename.lower().endswith(".txt"):
                source_text = file_bytes.decode("utf-8", errors="ignore")
            else:
                source_text = await client.extract_document_text(
                    file_bytes, file.filename or "upload.pdf"
                )
        elif text and text.strip():
            source_text = text.strip()
        else:
            raise HTTPException(
                status_code=400, detail="Provide either text or a file upload."
            )

        if not source_text.strip():
            raise HTTPException(
                status_code=422, detail="Could not extract readable text."
            )

        result = await client.reimagine_story(source_text)
        raw_content = result.get("content", "")
        story, quiz = _extract_story_and_quiz(raw_content)

        return {
            "source_chars": len(source_text),
            "story": story,
            "reimagined": story,
            "quiz": quiz,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/narrate")
async def narrate_story(payload: NarrateRequest):
    clean_text = _strip_reasoning(payload.text)
    if not clean_text:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    try:
        client = SarvamClient()
        audio_bytes = await client.synthesize_speech(
            text=clean_text,
            language_code=payload.language_code,
            speaker=payload.speaker,
            pace=payload.pace,
        )
        out_path = AUDIO_DIR / f"narration_{uuid4().hex[:8]}.wav"
        out_path.write_bytes(audio_bytes)
        return FileResponse(
            path=out_path,
            media_type="audio/wav",
            filename=out_path.name,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))