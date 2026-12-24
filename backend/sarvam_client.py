import os
from dotenv import load_dotenv
import httpx

load_dotenv()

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
        Day 1 stub / wiring for Sarvam Document AI.
        Replace endpoint path & payload if your Sarvam Indus dashboard specifies a versioned route.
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
            f"Passage:\n{text}"
        )
        payload = {
            "model": "sarvam-105b",
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.6,
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{BASE_URL}/v1/chat/completions",
                headers=self.headers,
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            return {
                "content": data["choices"][0]["message"]["content"]
            }
