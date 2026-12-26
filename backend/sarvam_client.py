import asyncio
import base64
import io
import json
import os
from pathlib import Path
import re
import wave

from dotenv import load_dotenv
import httpx
from pypdf import PdfReader
from sarvamai import SarvamAI

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
BASE_URL = "https://api.sarvam.ai"
MAX_TTS_CHARS = 490  # Safe margin under the 500-char bulbul:v4-pro limit (tags included)
MAX_TTS_SEGMENTS = 10  # Well below bulbul:v4-pro's 24-segment limit per request

LANGUAGE_NAMES = {
    "en-IN": "English",
    "hi-IN": "Hindi",
    "bn-IN": "Bengali",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
    "mr-IN": "Marathi",
    "gu-IN": "Gujarati",
    "kn-IN": "Kannada",
    "ml-IN": "Malayalam",
    "pa-IN": "Punjabi",
    "od-IN": "Odia",
    "as-IN": "Assamese",
    "ur-IN": "Urdu",
    "ne-IN": "Nepali",
    "kok-IN": "Konkani",
    "ks-IN": "Kashmiri",
    "mai-IN": "Maithili",
    "mni-IN": "Manipuri",
    "brx-IN": "Bodo",
    "doi-IN": "Dogri",
    "sa-IN": "Sanskrit",
    "sat-IN": "Santali",
    "sd-IN": "Sindhi",
}

DEFAULT_SPEAKERS = {
    "en-IN": "shubh_en_narration",
    "hi-IN": "roopa_hi_narration",
    "bn-IN": "roopa_bn_conversational",
    "ta-IN": "gokul_ta_narration",
    "te-IN": "kavitha_te_narration",
    "mr-IN": "rupali_mr_stories",
    "gu-IN": "bhavik_gu_conversation",
    "kn-IN": "chaitra_kn_narration",
    "ml-IN": "anagha_ml_companion",
    "pa-IN": "harpreet_pa_narration",
    "od-IN": "barsha_or_stories",
}


def _clean_llm_output(text: str) -> str:
  """Removes any <think>...</think> reasoning blocks if present."""
  text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
  return text.strip()


def _split_text_for_bulbul(
    text: str,
    max_len: int = MAX_TTS_CHARS,
    max_segments: int = MAX_TTS_SEGMENTS,
) -> list[str]:
  """
    Splits text into chunks <= max_len characters AND <= max_segments sentences,
    carrying over any active emotion tag to the next chunk.
    """
  sentences = [
      s.strip()
      for s in re.split(r"(?<=[.!?।])\s+|\n+", text.strip())
      if s.strip()
  ]
  chunks: list[str] = []
  current = ""
  current_segments = 0
  active_emotion = ""

  for sentence in sentences:
    tags = re.findall(
        r"<(/?)(happy|sad|angry|fear|confused|lust|whisper|shout)>", sentence
    )
    candidate = f"{current} {sentence}".strip() if current else sentence

    if (
        current
        and len(candidate) <= max_len
        and current_segments + 1 <= max_segments
    ):
      current = candidate
      current_segments += 1
    else:
      if current:
        chunks.append(current)
      prefixed = (
          f"{active_emotion}{sentence}"
          if active_emotion and not sentence.startswith("<")
          else sentence
      )
      current = prefixed[:max_len]
      current_segments = 1

    for is_closing, tag_name in tags:
      active_emotion = "" if is_closing else f"<{tag_name}>"

  if current:
    chunks.append(current)

  return chunks


def _merge_wav_bytes(wav_parts: list[bytes]) -> bytes:
  """
    Merges multiple WAV byte chunks into a single valid WAV file.
    """
  if not wav_parts:
    return b""
  if len(wav_parts) == 1:
    return wav_parts[0]

  out_buf = io.BytesIO()
  with wave.open(out_buf, "wb") as out_wav:
    for i, part in enumerate(wav_parts):
      with wave.open(io.BytesIO(part), "rb") as in_wav:
        if i == 0:
          out_wav.setparams(in_wav.getparams())
        out_wav.writeframes(in_wav.readframes(in_wav.getnframes()))
  return out_buf.getvalue()


class SarvamClient:

  def __init__(self, api_key: str | None = None):
    self.api_key = api_key or SARVAM_API_KEY
    if not self.api_key:
      raise ValueError("SARVAM_API_KEY is missing. Set it in your .env file.")
    self.headers = {
        "api-subscription-key": self.api_key,
        "Content-Type": "application/json",
    }
    self.sdk_client = SarvamAI(
        api_subscription_key=self.api_key,
        timeout=90,
    )

  async def extract_document_text(self, file_bytes: bytes, filename: str) -> str:
    """
        Extracts clean text from uploaded PDF, TXT, or MD files locally.
        """
    lower = (filename or "").lower()

    if lower.endswith((".txt", ".md")):
      return file_bytes.decode("utf-8", errors="ignore").strip()

    if lower.endswith(".pdf"):
      reader = PdfReader(io.BytesIO(file_bytes))
      pages = [page.extract_text() or "" for page in reader.pages]
      text = "\n\n".join(p.strip() for p in pages if p.strip())
      if not text:
        raise ValueError(
            "Could not extract readable text from this PDF (it may be scanned)."
        )
      return text[:6000].strip()

    raise ValueError(f"Unsupported file type: {filename}")

  async def reimagine_story(
      self, text: str, language_code: str = "en-IN"
  ) -> dict:
    """
        Calls Sarvam 105B to rewrite dense text into a cinematic story + 3 structured MCQ quiz cards
        in the requested language. Retries once automatically if the model returns empty/invalid output.
        """
    lang_name = LANGUAGE_NAMES.get(language_code, "English")
    prompt = (
        f"Rewrite the passage below as a vivid 150-word spoken-word story in {lang_name}, "
        f"and create 3 multiple-choice active-recall quiz questions based on it in {lang_name}.\n\n"
        "Respond with ONLY valid JSON in this exact format (no Markdown code fences, no extra text):\n"
        "{\n"
        '  "story": "The vivid spoken-word story as plain text...",\n'
        '  "quiz": [\n'
        "    {\n"
        '      "question": "Question text?",\n'
        '      "options": ["Option A", "Option B", "Option C", "Option D"],\n'
        '      "answer": "Option A",\n'
        '      "explanation": "Brief 1-sentence explanation."\n'
        "    }\n"
        "  ]\n"
        "}\n\n"
        f"Passage:\n{text}"
    )
    payload = {
        "model": "sarvam-105b",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.6,
        "max_tokens": 8192,
        "reasoning_effort": "low",
    }
    async with httpx.AsyncClient(timeout=90.0) as client:
      last_finish_reason = None
      for attempt in range(2):
        resp = await client.post(
            f"{BASE_URL}/v1/chat/completions",
            headers=self.headers,
            json=payload,
        )
        resp.raise_for_status()
        data = resp.json()
        choice = data["choices"][0]
        msg = choice["message"]
        last_finish_reason = choice.get("finish_reason")
        print(
            f"[Sarvam 105B debug] attempt={attempt + 1} lang={language_code} "
            f"keys={list(msg.keys())} finish_reason={last_finish_reason}"
        )

        raw = _clean_llm_output(msg.get("content") or "")
        if not raw:
          continue

        # Strip optional ```json ... ``` fences if the model adds them
        cleaned = re.sub(
            r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE
        ).strip()
        try:
          parsed = json.loads(cleaned)
          if isinstance(parsed, dict) and parsed.get("story"):
            return {
                "story": parsed["story"].strip(),
                "quiz": (
                    parsed.get("quiz", [])
                    if isinstance(parsed.get("quiz"), list)
                    else []
                ),
            }
        except json.JSONDecodeError:
          if attempt == 1:
            return {"story": raw, "quiz": []}

      raise ValueError(
          "Sarvam 105B returned empty final content "
          f"(finish_reason={last_finish_reason})."
      )

  def _synthesize_chunk_sync(
      self,
      chunk: str,
      language_code: str,
      speaker: str,
      pace: float,
  ) -> bytes:
    response = self.sdk_client.text_to_speech.convert(
        text=chunk,
        language_code=language_code,
        model="bulbul:v4-pro",
        speaker=speaker,
        pace=pace,
        output_audio_codec="wav",
    )
    warnings = getattr(response, "warnings", None)
    if warnings:
      req_id = getattr(response, "request_id", None)
      print(f"[Bulbul v4 Pro warning] request_id={req_id}: {warnings}")

    audio_b64 = response.audios[0]
    return base64.b64decode(audio_b64)

  async def synthesize_speech(
      self,
      text: str,
      language_code: str = "en-IN",
      speaker: str | None = None,
      pace: float = 1.0,
  ) -> bytes:
    """
        Calls Bulbul v4 Pro via the sarvamai SDK.
        Automatically splits text over 490 chars or 10 segments into chunks
        and merges the resulting WAV audio.
        """
    chunks = _split_text_for_bulbul(text)
    if not chunks:
      raise ValueError("No text provided for speech synthesis.")

    resolved_speaker = speaker or DEFAULT_SPEAKERS.get(
        language_code, "shubh_en_narration"
    )
    wav_parts: list[bytes] = []
    for chunk in chunks:
      wav_bytes = await asyncio.to_thread(
          self._synthesize_chunk_sync,
          chunk,
          language_code,
          resolved_speaker,
          pace,
      )
      wav_parts.append(wav_bytes)

    return _merge_wav_bytes(wav_parts)