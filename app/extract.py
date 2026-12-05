"""Read a booklet photo with a LOCAL vision model (Ollama) and return entries.

Privacy: the image only lives in memory, is sent to Ollama on localhost and
is never written to disk. Remote/cloud Ollama hosts and '-cloud' models are refused.
"""
from __future__ import annotations

import base64
import io
import json
import os
import re
from datetime import date
from urllib.parse import urlparse

import httpx
from PIL import Image, ImageOps

from .vaccines import match_vaccine

OLLAMA_HOST = os.environ.get("OLLAMA_HOST_URL", "http://127.0.0.1:11434")
MODEL = os.environ.get("BOOKLET_MODEL", "qwen3-vl:8b")
MAX_SIDE = int(os.environ.get("BOOKLET_MAX_SIDE", "1600"))  # smaller = faster, less accurate
LOW_CONFIDENCE = 0.75

PROMPT = """You are reading ONE photo of a Swiss vaccination booklet (Impfausweis / carnet de vaccination /
libretto delle vaccinazioni) or an international certificate. Entries are often handwritten, stamped,
or a small vaccine sticker with product name and batch number (Lot / Ch.-B. / Ch.-Nr.).
Pages are often organised by disease with a heading (e.g. "Tetanus / Diphtherie", "Grippe", "FSME").

Transcribe EVERY vaccination row you can see, exactly as written. Do not guess or correct:
- If a field is unreadable, use null and give it low confidence.
- vaccine_text: product or disease name as written (sticker or handwriting).
- section: the page/column heading the row sits under, if any.
- date_text: the date exactly as written (e.g. "12.03.19", "3/2021", "2015").
- dose_text: dose number if written (e.g. "1", "2.", "Booster", "Rappel").
- batch_text: batch/lot number if written.
- confidence_*: your confidence 0.0-1.0 that you read that field correctly.
Return only JSON matching the schema."""

SCHEMA = {
    "type": "object",
    "properties": {
        "entries": {"type": "array", "items": {"type": "object", "properties": {
            "row": {"type": "integer"},
            "section": {"type": ["string", "null"]},
            "vaccine_text": {"type": ["string", "null"]},
            "date_text": {"type": ["string", "null"]},
            "dose_text": {"type": ["string", "null"]},
            "batch_text": {"type": ["string", "null"]},
            "confidence_vaccine": {"type": "number"},
            "confidence_date": {"type": "number"},
            "confidence_dose": {"type": "number"},
            "confidence_batch": {"type": "number"},
        }, "required": ["vaccine_text", "date_text", "confidence_vaccine", "confidence_date"]}},
        "unreadable_notes": {"type": ["string", "null"]},
    },
    "required": ["entries"],
}


class PrivacyError(RuntimeError):
    pass


def _check_local():
    host = urlparse(OLLAMA_HOST).hostname or ""
    if host not in ("127.0.0.1", "localhost", "::1"):
        raise PrivacyError(f"OLLAMA_HOST_URL must be localhost, got {host!r}: nothing may leave the device.")
    if "cloud" in MODEL.lower():
        raise PrivacyError(f"Model {MODEL!r} looks like an Ollama cloud model; use a local one.")


def prepare_image(raw: bytes) -> str:
    """Fix phone rotation, downscale for speed, return base64 JPEG (in memory)."""
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return base64.b64encode(buf.getvalue()).decode()


# ---------- date parsing (Swiss formats) ----------
def parse_date(text: str | None, today: date | None = None) -> tuple[str | None, str | None]:
    """'12.03.19' -> ('2019-03-12','day'); '3/2021' -> ('2021-03-01','month'); '2015' -> ('2015-01-01','year').
    Year-only/month-only dates are set to the EARLIEST possible day (conservative: a booster
    then shows as due sooner rather than later) and flagged with their precision."""
    if not text:
        return None, None
    today = today or date.today()
    t = text.strip().replace(" ", "")
    def yy(y: str) -> int:
        y = int(y)
        if y < 100:
            y += 2000 if y <= today.year % 100 else 1900
        return y
    m = re.fullmatch(r"(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})", t)
    if m:
        d, mo, y = int(m[1]), int(m[2]), yy(m[3])
        try:
            dt = date(y, mo, d)
            return (dt.isoformat(), "day") if dt <= today else (None, None)
        except ValueError:
            return None, None
    m = re.fullmatch(r"(\d{1,2})[./-](\d{4}|\d{2})", t)
    if m and 1 <= int(m[1]) <= 12:
        dt = date(yy(m[2]), int(m[1]), 1)
        return (dt.isoformat(), "month") if dt <= today else (None, None)
    m = re.fullmatch(r"(19|20)\d{2}", t)
    if m:
        dt = date(int(t), 1, 1)
        return (dt.isoformat(), "year") if dt <= today else (None, None)
    return None, None


def postprocess(model_json: dict, today: date | None = None) -> list[dict]:
    """Model output -> entries for the review screen / rules engine.

    Confidence = min(model's own confidence, our checks). Our checks: the date must parse
    as a real past date, the name must match the vaccine dictionary."""
    out = []
    for i, e in enumerate(model_json.get("entries", []), 1):
        vt, sec = e.get("vaccine_text"), e.get("section")
        m = match_vaccine(vt or "", sec)
        iso, prec = parse_date(e.get("date_text"), today)
        c_v = min(float(e.get("confidence_vaccine", 0) or 0), m["score"] if m["score"] else 0.2)
        c_d = min(float(e.get("confidence_date", 0) or 0), 1.0 if prec == "day" else 0.6 if prec else 0.1)
        conf = {"vaccine": round(c_v, 2), "date": round(c_d, 2),
                "dose": round(float(e.get("confidence_dose", 0.5) or 0), 2),
                "batch": round(float(e.get("confidence_batch", 0.5) or 0), 2)}
        flags = []
        if not m["antigens"]: flags.append("vaccine_not_recognised")
        if m.get("from_section"): flags.append("vaccine_from_page_heading")
        if not iso: flags.append("date_unreadable")
        elif prec != "day": flags.append(f"date_precision_{prec}")
        if min(conf["vaccine"], conf["date"]) < LOW_CONFIDENCE: flags.append("low_confidence")
        out.append({
            # shared format agreed with the rules-engine / plan thread
            "row": e.get("row") or i,
            "page_ref": sec,
            "raw_text": vt,
            "product_name": m["canonical"],
            "antigens": m["antigens"],
            "date": iso,
            "date_text": e.get("date_text"),
            "date_precision": prec,
            "dose": e.get("dose_text"),
            "batch": e.get("batch_text"),
            "confidence": round(min(conf["vaccine"], conf["date"]), 2),
            "field_confidence": conf,
            "flags": flags,
        })
    return out


def extract(raw_image: bytes, timeout: float = 120.0) -> dict:
    _check_local()
    payload = {
        "model": MODEL,
        "messages": [{"role": "user", "content": PROMPT, "images": [prepare_image(raw_image)]}],
        "format": SCHEMA,
        "stream": False,
        "options": {"temperature": 0, "num_ctx": 8192},
        "keep_alive": "30m",
    }
    r = httpx.post(f"{OLLAMA_HOST}/api/chat", json=payload, timeout=timeout)
    r.raise_for_status()
    content = r.json()["message"]["content"]
    content = re.sub(r"<think>.*?</think>", "", content, flags=re.S).strip()
    data = json.loads(content)
    return {"model": MODEL, "entries": postprocess(data), "unreadable_notes": data.get("unreadable_notes")}
