"""Optional spoken voice for learning mode (ElevenLabs), text written by the app only.

The browser only sends texts the app itself wrote (greeting, quiz, feedback, answer
summaries). Nothing is written to disk and the text is never logged.
"""
from __future__ import annotations

import os
from collections import OrderedDict
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field, field_validator

Language = Literal["de", "fr", "it", "en"]
CACHE_SIZE = 64
COOLDOWN_SECONDS = 30

router = APIRouter(prefix="/api")
lock = Lock()
cache: "OrderedDict[tuple[str, str, str], bytes]" = OrderedDict()
retry_after = 0.0


class VoiceIn(BaseModel):
    text: str = Field(min_length=1, max_length=700)
    lang: Language

    @field_validator("text")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text is blank")
        return value.strip()


def synthesize(text: str, voice: str, api_key: str) -> bytes:
    url = httpx.URL("https://api.elevenlabs.io").copy_with(path=f"/v1/text-to-speech/{voice}")
    result = httpx.post(
        url,
        params={"output_format": "mp3_44100_128"},
        headers={"xi-api-key": api_key, "Accept": "audio/mpeg"},
        json={"text": text, "model_id": "eleven_multilingual_v2"},
        timeout=8.0,
    )
    result.raise_for_status()
    if not result.content or not result.headers.get("Content-Type", "").startswith("audio/"):
        raise ValueError("Invalid audio response")
    return result.content


@router.post("/voice")
def voice(body: VoiceIn) -> Response:
    global retry_after
    if os.environ.get("BOOKLET_MOCK", "0") == "1":
        raise HTTPException(503, "External voice is disabled in demo mode.")
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    voice_id = (os.environ.get("BOOKLET_VOICE_ID", "").strip()
                or os.environ.get("BOOKLET_KIOSK_VOICE_ID", "").strip())
    if not api_key or not voice_id:
        raise HTTPException(503, "Voice is unavailable.")
    key = (body.lang, body.text, voice_id)
    with lock:
        audio = cache.get(key)
        if audio is not None:
            cache.move_to_end(key)
        else:
            if monotonic() < retry_after:
                raise HTTPException(503, "Voice is unavailable.")
            try:
                audio = synthesize(body.text, voice_id, api_key)
            except (httpx.HTTPError, ValueError):
                retry_after = monotonic() + COOLDOWN_SECONDS
                raise HTTPException(503, "Voice is unavailable.") from None
            retry_after = 0.0
            cache[key] = audio
            while len(cache) > CACHE_SIZE:
                cache.popitem(last=False)
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
