from pathlib import Path
from typing import Optional
import uuid

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
try:
    from backend.sarvam_client import SarvamClient
except ModuleNotFoundError:
    from sarvam_client import SarvamClient
    
app = FastAPI(title="Ink n Lens API", version="1.0.0")

# Allow local Vite dev servers & deployed frontend URLs
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

AUDIO_DIR = Path(__file__).resolve().parent / "generated_audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)

sarvam = SarvamClient()


class NarrateRequest(BaseModel):
  text: str
  language_code: str = "en-IN"
  speaker: str = "shubh_en_narration"
  pace: float = 1.0


@app.get("/health")
async def health():
  return {"status": "ok", "service": "Ink n Lens Backend"}


@app.post("/process")
async def process_content(
    text: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
    language_code: str = Form(default="en-IN"),
):
  """
    Accepts either pasted text or an uploaded PDF/TXT/MD file plus target language_code.
    Returns structured story prose + active-recall MCQ quiz array in that language.
    """
  try:
    source_text = ""

    if file is not None and file.filename:
      file_bytes = await file.read()
      if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
      source_text = await sarvam.extract_document_text(
          file_bytes, file.filename
      )
    elif text and text.strip():
      source_text = text.strip()
    else:
      raise HTTPException(
          status_code=400,
          detail="Please provide text or upload a PDF/TXT/MD file.",
      )

    result = await sarvam.reimagine_story(
        source_text, language_code=language_code
    )
    story = result.get("story", "")
    quiz = result.get("quiz", [])

    return {
        "story": story,
        "reimagined_story": story,
        "quiz": quiz,
        "language_code": language_code,
    }

  except HTTPException:
    raise
  except Exception as exc:
    raise HTTPException(status_code=500, detail=str(exc))


@app.post("/narrate")
async def narrate_story(req: NarrateRequest):
  """
    Synthesizes the given text into WAV audio using Bulbul v4 Pro
    and streams the generated audio file back to the frontend.
    """
  try:
    clean_text = (req.text or "").strip()
    if not clean_text:
      raise HTTPException(status_code=400, detail="Text is required.")

    wav_bytes = await sarvam.synthesize_speech(
        text=clean_text,
        language_code=req.language_code,
        speaker=req.speaker,
        pace=req.pace,
    )

    out_path = AUDIO_DIR / f"narration_{uuid.uuid4().hex[:8]}.wav"
    out_path.write_bytes(wav_bytes)

    return FileResponse(
        path=str(out_path),
        media_type="audio/wav",
        filename=out_path.name,
    )

  except HTTPException:
    raise
  except Exception as exc:
    raise HTTPException(status_code=500, detail=str(exc))

from backend.sarvam_adapters import router as sarvam_router

app.include_router(sarvam_router)