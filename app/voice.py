"""Optional spoken voice for learning mode (ElevenLabs), text written by the app only.

The browser only sends texts the app itself wrote (greeting, quiz, feedback, answer
summaries). Nothing is written to disk and the text is never logged.
"""
from __future__ import annotations

import os
import json
import re
from collections import OrderedDict
from pathlib import Path
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field, field_validator, model_validator

Language = Literal["de", "fr", "it", "en"]
CACHE_SIZE = 64
COOLDOWN_SECONDS = 30
PHRASES_FILE = Path(__file__).resolve().parents[1] / "static" / "vv" / "assets" / "voice" / "phrases.json"


def load_phrases() -> frozenset[tuple[str, str]]:
    """Load the app-authored lines that may be sent to ElevenLabs."""
    try:
        entries = json.loads(PHRASES_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return frozenset()
    if not isinstance(entries, list):
        return frozenset()
    return frozenset(
        (entry["lang"], re.sub(r"\s+", " ", entry["text"]).strip())
        for entry in entries
        if isinstance(entry, dict)
        and entry.get("lang") in {"de", "fr", "it", "en"}
        and isinstance(entry.get("text"), str)
        and entry["text"].strip()
    )


ALLOWED_PHRASES = load_phrases()

router = APIRouter(prefix="/api")
lock = Lock()
cache: "OrderedDict[tuple[str, str, str], bytes]" = OrderedDict()
retry_after = 0.0


class VoiceSegment(BaseModel):
    text: str = Field(min_length=1, max_length=700)
    lang: Language

    @field_validator("text")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("text is blank")
        return value.strip()


class VoiceIn(BaseModel):
    lang: Language
    text: str | None = Field(default=None, min_length=1, max_length=700)
    segments: list[VoiceSegment] | None = Field(default=None, min_length=1, max_length=32)

    @field_validator("text")
    @classmethod
    def not_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("text is blank")
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def has_one_payload(self) -> "VoiceIn":
        if (self.text is None) == (self.segments is None):
            raise ValueError("provide either text or segments")
        if self.segments is not None and (
            sum(len(segment.text) for segment in self.segments) + len(self.segments) - 1 > 700
        ):
            raise ValueError("segments are too long")
        return self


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
    if body.segments is not None:
        segments = [(s.lang, re.sub(r"\s+", " ", s.text).strip()) for s in body.segments]
        if any(segment not in ALLOWED_PHRASES for segment in segments):
            raise HTTPException(422, "Voice phrase is not in the approved phrase catalog.")
        text = " ".join(phrase for _, phrase in segments)
    else:
        text = re.sub(r"\s+", " ", body.text or "").strip()
        if (body.lang, text) not in ALLOWED_PHRASES:
            raise HTTPException(422, "Voice phrase is not in the approved phrase catalog.")
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    voice_id = (os.environ.get("BOOKLET_VOICE_ID", "").strip()
                or os.environ.get("BOOKLET_KIOSK_VOICE_ID", "").strip())
    if not api_key or not voice_id:
        raise HTTPException(503, "Voice is unavailable.")
    key = (body.lang, text, voice_id)
    with lock:
        audio = cache.get(key)
        if audio is not None:
            cache.move_to_end(key)
        else:
            if monotonic() < retry_after:
                raise HTTPException(503, "Voice is unavailable.")
            try:
                audio = synthesize(text, voice_id, api_key)
            except (httpx.HTTPError, ValueError):
                retry_after = monotonic() + COOLDOWN_SECONDS
                raise HTTPException(503, "Voice is unavailable.") from None
            retry_after = 0.0
            cache[key] = audio
            while len(cache) > CACHE_SIZE:
                cache.popitem(last=False)
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
