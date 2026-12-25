import os
from typing import Any
import httpx
from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/sarvam", tags=["sarvam-suite"])

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
SARVAM_BASE_URL = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")
TOKEN_FACTORY_BASE_URL = os.getenv(
    "TOKEN_FACTORY_BASE_URL", "https://api.sarvam.ai/v1"
).rstrip("/")


def _headers() -> dict[str, str]:
    return {
        "api-subscription-key": SARVAM_API_KEY,
        "Authorization": f"Bearer {SARVAM_API_KEY}",
        "Content-Type": "application/json",
    }


async def _post_json(url: str, payload: dict[str, Any], fallback_feature: str) -> dict[str, Any]:
    if not SARVAM_API_KEY:
        return {"status": "stubbed", "feature": fallback_feature, "payload": payload}
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, json=payload, headers=_headers())
            resp.raise_for_status()
            return resp.json()
    except httpx.HTTPError as exc:
        return {
            "status": "fallback",
            "feature": fallback_feature,
            "detail": str(exc),
            "payload": payload,
        }


class TranslateIn(BaseModel):
    text: str
    target_language_code: str
    source_language_code: str = "auto"
    mode: str = "formal"


class TokenFactoryIn(BaseModel):
    prompt: str
    model: str = "qwen-2.5-coder"  # swap to configured Token Factory model ID


class PrismScoreIn(BaseModel):
    question: str
    options: list[str] = Field(min_length=2)
    selected_option: str


class AudioTextIn(BaseModel):
    text_or_transcript: str
    target_language_code: str = "hi-IN"
    voice_profile: str = "default"


class AgentTaskIn(BaseModel):
    book_title: str
    goal: str = "Generate chapter summary, flashcards, and revision schedule"


@router.post("/translate")
async def mayura_translate(body: TranslateIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/translate",
        body.model_dump(),
        "mayura_translate",
    )


@router.post("/token-factory/complete")
async def token_factory_complete(body: TokenFactoryIn):
    payload = {
        "model": body.model,
        "messages": [{"role": "user", "content": body.prompt}],
    }
    return await _post_json(
        f"{TOKEN_FACTORY_BASE_URL}/chat/completions",
        payload,
        "token_factory",
    )


@router.post("/prism/score")
async def prism_score(body: PrismScoreIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/prism/score",
        body.model_dump(),
        "sarvam_prism",
    )


@router.post("/saaras/transcribe-translate")
async def saaras_endpoint(body: AudioTextIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/speech-to-text-translate",
        body.model_dump(),
        "saaras",
    )


@router.post("/dictate/notes")
async def dictate_endpoint(body: AudioTextIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/dictate",
        body.model_dump(),
        "dictate",
    )


@router.post("/voice-agents/session")
async def voice_agent_session(body: AgentTaskIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/voice-agents/sessions",
        body.model_dump(),
        "voice_agents",
    )


@router.post("/content-studio/dub")
async def content_studio_dub(body: AudioTextIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/content-studio/dub",
        body.model_dump(),
        "content_studio",
    )


@router.post("/cowork/study-pack")
async def cowork_study_pack(body: AgentTaskIn):
    return await _post_json(
        f"{SARVAM_BASE_URL}/cowork/runs",
        body.model_dump(),
        "cowork",
    )