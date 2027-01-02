import os

import httpx
from fastapi import HTTPException

BASE_URL = "https://api.sarvam.ai"


def auth_headers() -> dict[str, str]:
    key = os.getenv("SARVAM_API_KEY", "").strip()
    if not key:
        raise HTTPException(503, "SARVAM_API_KEY is not set on the server.")
    return {"api-subscription-key": key}


async def call_sarvam(client: httpx.AsyncClient, path: str, **kwargs) -> dict:
    try:
        resp = await client.post(f"{BASE_URL}{path}", **kwargs)
        resp.raise_for_status()
        return resp.json()
    except httpx.HTTPStatusError as exc:
        # A rejected or unpaid server key must not look like the user's own session (401) or credits (402).
        code = exc.response.status_code
        raise HTTPException(502 if code in (401, 402, 403) else code, f"Sarvam error: {exc.response.text[:300]}") from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(502, "Could not reach Sarvam. Please try again.") from exc
