"""Shared booklet-entry format: Swiss date parsing and post-processing of a reader's JSON.

The booklet photos are read only by the Java service (backend/, gemma4:12b via local Ollama);
app/main.py forwards uploads there. This module has no model of its own: it turns raw rows
(from the Java service or the demo samples) into the shared entry format and can only LOWER confidence.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date

from .vaccines import match_vaccine

LOW_CONFIDENCE = 0.75


# ---------- date parsing (Swiss formats) ----------
# Month names as stamped/written in DE/FR/IT (and EN) booklets, accents folded, lowercase.
# An abbreviation is any prefix of >= 3 letters that points to ONE month ("Juni", "JUN.", "Juil",
# "Lug"); "Jui" (juin/juillet) stays unreadable. Same table in SwissDateParser.java and app.js.
MONTH_NAMES = {
    1: ["januar", "janvier", "gennaio", "january", "janv"],
    2: ["februar", "fevrier", "febbraio", "february", "fevr"],
    3: ["marz", "maerz", "mars", "marzo", "march"],
    4: ["april", "avril", "aprile"],
    5: ["mai", "maggio", "may"],
    6: ["juni", "juin", "giugno", "june"],
    7: ["juli", "juillet", "luglio", "july"],
    8: ["august", "aout", "agosto"],
    9: ["september", "septembre", "settembre", "sept"],
    10: ["oktober", "octobre", "ottobre", "october"],
    11: ["november", "novembre"],
    12: ["dezember", "decembre", "dicembre", "december"],
}


def _fold(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def month_number(word: str) -> int | None:
    w = _fold(word).strip(". ")
    if len(w) < 3 or not w.isalpha():
        return None
    hits = {n for n, names in MONTH_NAMES.items() for name in names if name.startswith(w)}
    return hits.pop() if len(hits) == 1 else None


_NAMED = re.compile(r"(?:(\d{1,2})\s*[./-]?\s*)?([^\W\d_]+)\.?\s*[./-]?\s*(\d{4}|\d{2})")


def normalize_month_names(text: str | None) -> str | None:
    """'02. JUNI 1996' -> '02.06.1996', 'Juli 98' -> '07.98'; anything else is returned unchanged."""
    if not text:
        return text
    m = _NAMED.fullmatch(text.strip())
    if not m:
        return text
    mo = month_number(m[2])
    if not mo:
        return text
    return f"{int(m[1]):02d}.{mo:02d}.{m[3]}" if m[1] else f"{mo:02d}.{m[3]}"


def parse_date(text: str | None, today: date | None = None) -> tuple[str | None, str | None]:
    """'12.03.19' -> ('2019-03-12','day'); '3/2021' -> ('2021-03-01','month'); '2015' -> ('2015-01-01','year').
    Year-only/month-only dates are set to the EARLIEST possible day (conservative: a booster
    then shows as due sooner rather than later) and flagged with their precision."""
    if not text:
        return None, None
    today = today or date.today()
    t = normalize_month_names(text).strip().replace(" ", "")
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


FUZZY_SCORE = 0.9          # match_vaccine scores below this are spelling guesses, not dictionary hits
FUZZY_CONFIDENCE_CAP = 0.7  # below LOW_CONFIDENCE, so the row is flagged for staff


def _looks_like_heading(text: str | None) -> bool:
    """Printed column/page headings ("Diphtherie, Keuchhusten, Starrkrampf, Typhus usw.") are not a product."""
    t = (text or "").lower()
    return t.count(",") >= 2 or t.count("/") >= 2 or " usw" in t or " etc" in t or "impfungen" in t or "vaccinations" in t or len(t) > 60


def classify_vaccine_text(text: str | None, section: str | None = None) -> tuple[dict, bool, bool]:
    """Single place that decides what a vaccine text means, for both reading paths
    (pre-recorded demo and the Java reader). Returns (match, is_printed_heading, is_spelling_guess)."""
    heading = _looks_like_heading(text)
    m = {"canonical": None, "antigens": [], "score": 0.0} if heading else match_vaccine(text or "", section)
    guessed = 0 < m["score"] < FUZZY_SCORE and not m.get("from_section")
    return m, heading, guessed


def is_empty_row(date_iso: str | None, antigens: list, batch: str | None) -> bool:
    """Nothing to review: no date, no vaccine, no batch (typically a printed header read as a row)."""
    return not date_iso and not antigens and not batch


def postprocess(model_json: dict, today: date | None = None) -> list[dict]:
    """Model output -> entries for the review screen / rules engine.

    Confidence = min(model's own confidence, our checks). Our checks: the date must parse
    as a real past date, the name must match the vaccine dictionary."""
    out = []
    for i, e in enumerate(model_json.get("entries", []), 1):
        vt, sec = e.get("vaccine_text"), e.get("section")
        m, heading, guessed = classify_vaccine_text(vt, sec)
        iso, prec = parse_date(e.get("date_text"), today)
        c_v = min(float(e.get("confidence_vaccine", 0) or 0), m["score"] if m["score"] else 0.2)
        if guessed:
            c_v = min(c_v, FUZZY_CONFIDENCE_CAP)  # a spelling guess ("Infantrix" -> Infanrix) is never trusted silently
        c_d = min(float(e.get("confidence_date", 0) or 0), 1.0 if prec == "day" else 0.6 if prec else 0.1)
        conf = {"vaccine": round(c_v, 2), "date": round(c_d, 2),
                "dose": round(float(e.get("confidence_dose", 0.5) or 0), 2),
                "batch": round(float(e.get("confidence_batch", 0.5) or 0), 2)}
        flags = []
        if not m["antigens"]: flags.append("vaccine_not_recognised")
        if m.get("from_section"): flags.append("vaccine_from_page_heading")
        if heading: flags.append("vaccine_is_printed_heading")
        if guessed: flags.append("vaccine_name_guessed")
        if not iso: flags.append("date_unreadable")
        elif prec != "day": flags.append(f"date_precision_{prec}")
        if min(conf["vaccine"], conf["date"]) < LOW_CONFIDENCE: flags.append("low_confidence")
        if is_empty_row(iso, m["antigens"], e.get("batch_text")):
            continue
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
