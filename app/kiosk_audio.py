"""Generate and reuse audio for fixed kiosk instructions."""
from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

Language = Literal["en", "de", "fr", "it"]
Cue = Literal["start", "prepare", "ticket"]
COPY_PATH = Path(__file__).resolve().parents[1] / "static" / "vv" / "data" / "kiosk-copy.json"
COPY = json.loads(COPY_PATH.read_text(encoding="utf-8"))

router = APIRouter(prefix="/api/kiosk/audio")
lock = Lock()
retry_after: dict[tuple[Language, Cue], float] = {}


@lru_cache(maxsize=12)
def synthesize(language: Language, cue: Cue, voice: str, api_key: str) -> bytes:
    copy = COPY[language]
    if cue == "start":
        text = f"{copy['choose']}. {copy['continue']}."
    elif cue == "prepare":
        text = copy["prepareAudio"]
    else:
        text = copy["next"]
    url = httpx.URL("https://api.elevenlabs.io").copy_with(path=f"/v1/text-to-speech/{voice}")
    result = httpx.post(
        url,
        params={"output_format": "mp3_44100_128"},
        headers={"xi-api-key": api_key, "Accept": "audio/mpeg"},
        json={"text": text, "model_id": "eleven_multilingual_v2"},
        timeout=6.0,
    )
    result.raise_for_status()
    if not result.content or not result.headers.get("Content-Type", "").startswith("audio/"):
        raise ValueError("Invalid audio response")
    return result.content


@router.get("/{language}/{cue}")
def instructions(language: Language, cue: Cue) -> Response:
    if os.environ.get("BOOKLET_MOCK", "0") == "1":
        raise HTTPException(503, "External voice is disabled in demo mode.")
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    voice = os.environ.get("BOOKLET_KIOSK_VOICE_ID", "").strip()
    if not api_key or not voice:
        raise HTTPException(503, "Kiosk audio is unavailable.")
    with lock:
        key = (language, cue)
        if monotonic() < retry_after.get(key, 0):
            raise HTTPException(503, "Kiosk audio is unavailable.")
        try:
            audio = synthesize(language, cue, voice, api_key)
        except (httpx.HTTPError, ValueError):
            retry_after[key] = monotonic() + 30
            raise HTTPException(503, "Kiosk audio is unavailable.") from None
        retry_after.pop(key, None)
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "private, max-age=3600"})
