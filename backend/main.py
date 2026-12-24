from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from sarvam_client import SarvamClient

app = FastAPI(title="Ink n Lens — Sarvam AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

AUDIO_DIR = Path("generated_audio")
AUDIO_DIR.mkdir(exist_ok=True)


class NarrateRequest(BaseModel):
    text: str
    language_code: str = "en-IN"
    speaker: str = "simran_en_customer"
    pace: float = 1.0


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
        return {
            "source_chars": len(source_text),
            "reimagined": result["content"],
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/narrate")
async def narrate_story(payload: NarrateRequest):
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    try:
        client = SarvamClient()
        audio_bytes = await client.synthesize_speech(
            text=payload.text,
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
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))