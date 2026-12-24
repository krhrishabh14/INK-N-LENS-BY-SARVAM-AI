import asyncio
import base64
import io
import os
from pathlib import Path
import re
import wave

from dotenv import load_dotenv
import httpx
from sarvamai import SarvamAI

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
BASE_URL = "https://api.sarvam.ai"
MAX_TTS_CHARS = 490  # Safe margin under the 500-char bulbul:v4-pro limit (tags included)
MAX_TTS_SEGMENTS = 10  # Well below bulbul:v4-pro's 24-segment limit per request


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
        Extracts clean text from an uploaded PDF/image using Sarvam Document AI.
        """
    async with httpx.AsyncClient(timeout=60.0) as client:
      files = {"file": (filename, file_bytes)}
      headers = {"api-subscription-key": self.api_key}
      resp = await client.post(
          f"{BASE_URL}/document-ai/extract",
          headers=headers,
          files=files,
      )
      resp.raise_for_status()
      data = resp.json()
      return data.get("text", "")

  async def reimagine_story(self, text: str) -> dict:
    """
        Calls Sarvam 105B to rewrite dense text into a cinematic summary + 3 recall quiz questions.
        """
    prompt = (
            "You are Ink n Lens. Convert the following passage into:\n"
            "1. A crisp, cinematic short-form narrative (150-250 words) written for dramatic voice narration.\n"
            "   You may sprinkle ONLY these exact Bulbul v4 Pro tags where they naturally fit the story:\n"
            "   - Emotion tags (place before a sentence, close with </tag> when returning to normal): <happy>, <sad>, <angry>, <fear>, <confused>, <whisper>, <shout>\n"
            "   - Sound tags (place at a pause, never close): [LAUGH], [CRY], [SIGH], [COUGH]\n"
            "   Use at most one emotion tag and one sound tag per sentence. Do NOT use any other tags or Markdown.\n"
            "2. Exactly 3 active-recall quiz questions with short answers.\n\n"
            "Output ONLY the narrative and the 3 quiz questions. Do not include word counts or reasoning.\n\n"
            f"Passage:\n{text}"
        )
    payload = {
        "model": "sarvam-105b",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.6,
        "max_tokens": 4096,
    }
    async with httpx.AsyncClient(timeout=90.0) as client:
      resp = await client.post(
          f"{BASE_URL}/v1/chat/completions",
          headers=self.headers,
          json=payload,
      )
      resp.raise_for_status()
      data = resp.json()
      msg = data["choices"][0]["message"]
      print(
          "[Sarvam 105B debug] keys:",
          list(msg.keys()),
          "finish_reason:",
          data["choices"][0].get("finish_reason"),
      )

      content = (msg.get("content") or "").strip()
      if not content:
        content = (msg.get("reasoning_content") or "").strip()
      if not content:
        raise ValueError(
            "Sarvam 105B returned empty content. Response keys:"
            f" {list(msg.keys())}"
        )
      return {"content": content}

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
      speaker: str = "shubh_en_narration",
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

    wav_parts: list[bytes] = []
    for chunk in chunks:
      wav_bytes = await asyncio.to_thread(
          self._synthesize_chunk_sync,
          chunk,
          language_code,
          speaker,
          pace,
      )
      wav_parts.append(wav_bytes)

    return _merge_wav_bytes(wav_parts)