import base64
import os
from pathlib import Path
from dotenv import load_dotenv
import httpx

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
BASE_URL = "https://api.sarvam.ai"


class SarvamClient:
    def __init__(self, api_key: str | None = None):
        self.api_key = api_key or SARVAM_API_KEY
        if not self.api_key:
            raise ValueError("SARVAM_API_KEY is missing. Set it in your .env file.")
        self.headers = {
            "api-subscription-key": self.api_key,
            "Content-Type": "application/json",
        }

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
            "1. A crisp, cinematic short-form narrative (150-250 words).\n"
            "2. Exactly 3 active-recall quiz questions with short answers.\n\n"
            "Output ONLY the narrative and the 3 quiz questions. Do not include word counts or reasoning.\n\n"
            f"Passage:\n{text}"
        )
        payload = {
            "model": "sarvam-105b",
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.6,
            "max_tokens": 2048,
            "reasoning_effort": "low",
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
            content = (msg.get("content") or "").strip()
            if not content:
                content = (msg.get("reasoning_content") or "").strip()
            return {"content": content}

    async def synthesize_speech(
        self,
        text: str,
        language_code: str = "en-IN",
        speaker: str = "simran_en_customer",
        pace: float = 1.0,
    ) -> bytes:
        """
        Calls Bulbul v4 Flash (POST /text-to-speech) and returns decoded WAV audio bytes.
        REST limit is 2,500 characters per request.
        """
        payload = {
            "text": text[:2500],
            "language_code": language_code,
            "model": "bulbul:v4-flash",
            "speaker": speaker,
            "pace": pace,
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{BASE_URL}/text-to-speech",
                headers=self.headers,
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            audio_b64 = data["audios"][0]
            return base64.b64decode(audio_b64)