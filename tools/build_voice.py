#!/usr/bin/env python3
"""Record Dosi's fixed lines ONCE with ElevenLabs, so the app can play them offline.

Input:  static/vv/assets/voice/phrases.json   (made by: node tools/voice_phrases.js)
Output: static/vv/assets/voice/<lang>/<hash>.mp3 + manifest.json (commit both)

Only texts written by the app (greeting, quiz, feedback, rule sheet texts) are sent, once,
at build time. At runtime the app plays the files: nothing leaves the device.

    ELEVENLABS_API_KEY=... python3 tools/build_voice.py            # records only what is missing
    python3 tools/build_voice.py --dry-run                          # shows what it would record
    python3 tools/build_voice.py --env-file /path/to/.env           # key in a .env file (never commit it)

Options via env: ELEVENLABS_VOICE_ID (or BOOKLET_VOICE_ID), ELEVENLABS_MODEL (default
eleven_multilingual_v2), ELEVENLABS_FORMAT (default mp3_44100_64). Python standard library only.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE_DIR = ROOT / "static" / "vv" / "assets" / "voice"
PHRASES = VOICE_DIR / "phrases.json"
MANIFEST = VOICE_DIR / "manifest.json"
DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL"  # "Sarah", an ElevenLabs default voice: warm, clear, multilingual
DEFAULT_MODEL = "eleven_multilingual_v2"
DEFAULT_FORMAT = "mp3_44100_64"


def _dotenv_value(raw: str) -> str:
    """Read a simple dotenv value without evaluating shell or Python expressions."""
    value = raw.strip()
    if value.startswith(("'", '"')):
        quote = value[0]
        escaped = False
        for index in range(1, len(value)):
            char = value[index]
            if escaped:
                escaped = False
                continue
            if char == "\\":
                escaped = True
                continue
            if char == quote:
                trailing = value[index + 1 :].strip()
                if not trailing or trailing.startswith("#"):
                    return value[1:index]
                break
    else:
        comment = re.search(r"\s+#", value)
        if comment:
            value = value[: comment.start()].rstrip()
        return value
    return value


def load_env_file(path: Path) -> None:
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        key = k.strip().removeprefix("export ").strip()
        os.environ.setdefault(key, _dotenv_value(v))


def clip_name(lang: str, text: str, voice: str, model: str) -> str:
    digest = hashlib.sha1(f"{voice}|{model}|{lang}|{text}".encode()).hexdigest()[:12]
    return f"{lang}/{digest}.mp3"


SEND_LANGUAGE = True  # turned off if the model refuses language_code


def record(text: str, lang: str, voice: str, model: str, fmt: str, key: str) -> bytes:
    global SEND_LANGUAGE
    body = {"text": text, "model_id": model,
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.75, "style": 0.2, "speed": 0.95}}
    if SEND_LANGUAGE:
        body["language_code"] = lang
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format={fmt}",
        data=json.dumps(body).encode(), method="POST",
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                audio = r.read()
            if not audio:
                raise ValueError("empty audio")
            return audio
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            if SEND_LANGUAGE and e.code in (400, 422) and "language" in detail.lower():
                SEND_LANGUAGE = False  # this model picks the language from the text itself
                return record(text, lang, voice, model, fmt, key)
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(2 * (attempt + 1))
                continue
            sys.exit(f"ElevenLabs refused ({e.code}): {detail}")
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 3:
                time.sleep(2 * (attempt + 1))
                continue
            sys.exit(f"Cannot reach ElevenLabs: {e}")
    raise AssertionError("unreachable")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--env-file", type=Path, help="file with ELEVENLABS_API_KEY=...")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if args.env_file:
        load_env_file(args.env_file)
    elif (ROOT / ".env").exists():
        load_env_file(ROOT / ".env")

    voice = os.environ.get("ELEVENLABS_VOICE_ID") or os.environ.get("BOOKLET_VOICE_ID") or DEFAULT_VOICE
    model = os.environ.get("ELEVENLABS_MODEL", DEFAULT_MODEL)
    fmt = os.environ.get("ELEVENLABS_FORMAT", DEFAULT_FORMAT)
    phrases = json.loads(PHRASES.read_text(encoding="utf-8"))

    clips: dict[str, str] = {}
    todo = []
    for p in phrases:
        name = clip_name(p["lang"], p["text"], voice, model)
        clips[f"{p['lang']}|{p['text']}"] = name
        if not (VOICE_DIR / name).exists():
            todo.append((p, name))
    chars = sum(len(p["text"]) for p, _ in todo)
    print(f"{len(phrases)} lines, {len(todo)} to record ({chars} characters ~ {chars} credits), voice {voice}, {model}")
    if args.dry_run:
        return
    key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if todo and not key:
        sys.exit("Set ELEVENLABS_API_KEY (or put it in a .env file, see --env-file).")

    for i, (p, name) in enumerate(todo, 1):
        out = VOICE_DIR / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(record(p["text"], p["lang"], voice, model, fmt, key))
        print(f"  [{i}/{len(todo)}] {p['lang']} {p['text'][:60]}")

    # drop recordings no line uses any more (old texts, other voice)
    used = set(clips.values())
    for f in VOICE_DIR.glob("*/*.mp3"):
        if f.relative_to(VOICE_DIR).as_posix() not in used:
            f.unlink()
    MANIFEST.write_text(json.dumps({"voice": voice, "model": model, "format": fmt, "clips": clips},
                                   ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    size = sum(f.stat().st_size for f in VOICE_DIR.glob("*/*.mp3"))
    print(f"Done: {len(clips)} clips, {size / 1e6:.1f} MB -> {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
