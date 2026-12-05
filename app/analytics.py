"""Persist bounded, non-identifying completed-check totals."""
from __future__ import annotations

import ast
import csv
import json
import os
import re
from collections import Counter, OrderedDict
from pathlib import Path
from threading import Lock
from time import monotonic
from typing import Literal, get_args

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()
DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "analytics.csv"
MAX_ANALYTICS_BODY_BYTES = 8 * 1024
RATE_WINDOW_SECONDS = 60.0
MAX_POSTS_PER_WINDOW = 60
MAX_RATE_BUCKETS = 1024
MAX_AGGREGATE_COUNT = 999_999_999_999_999_999
_lock = Lock()
_rate_lock = Lock()
_rate_buckets: OrderedDict[str, tuple[float, int]] = OrderedDict()
Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]
Outcome = Literal["GO", "CONFIRM", "DOCTOR", "ASK", "NOT_NOW", "green", "amber", "red"]
VACCINES = get_args(Vaccine)
OUTCOMES = get_args(Outcome)
FIELDS = ("date", "canton", "mode", "vaccine", "outcome", "reason")
_reason_literals: set[str] = set()
for _source in (Path(__file__).with_name("tree.py"), Path(__file__).with_name("kiosk_check.py")):
    _tree = ast.parse(_source.read_text(encoding="utf-8"))
    _reason_literals.update(n.value for n in ast.walk(_tree)
                           if isinstance(n, ast.Constant) and isinstance(n.value, str)
                           and re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,63}", n.value))
_reason_literals = {value.lower() for value in _reason_literals}
ALLOWED_REASONS = _reason_literals | {"no_secure"}


def _summary_file() -> Path:
    return DATA_FILE.with_name("analytics-summary.json")


class Result(BaseModel):
    model_config = ConfigDict(extra="forbid")
    vaccine: Vaccine
    outcome: Outcome
    reason: str = Field(default="", max_length=64, pattern=r"^[a-z][a-z0-9_]{0,63}$|^$")


class Check(BaseModel):
    model_config = ConfigDict(extra="forbid")
    canton: str = Field(pattern=r"^[A-Z]{2}$")
    mode: Literal["counter", "kiosk"]
    results: list[Result] = Field(min_length=1, max_length=8)


def _read_summary(path: Path) -> Counter[tuple[str, str]]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("pairs"), list):
            raise ValueError("Unsupported analytics summary")
        counts: Counter[tuple[str, str]] = Counter()
        for pair in data["pairs"]:
            vaccine, outcome, count = pair["vaccine"], pair["outcome"], pair["count"]
            if (vaccine not in VACCINES or outcome not in OUTCOMES or type(count) is not int or not 0 <= count <= MAX_AGGREGATE_COUNT):
                raise ValueError("Invalid analytics summary")
            counts[(vaccine, outcome)] += count
        if len(counts) > len(VACCINES) * len(OUTCOMES):
            raise ValueError("Analytics summary exceeds its fixed size")
        return counts
    except (OSError, ValueError, TypeError, KeyError) as exc:
        raise HTTPException(503, "Analytics totals are unavailable.") from exc


def _read_legacy_csv() -> Counter[tuple[str, str]]:
    counts: Counter[tuple[str, str]] = Counter()
    if not DATA_FILE.exists():
        return counts
    try:
        with DATA_FILE.open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream):
                vaccine, outcome = row.get("vaccine"), row.get("outcome")
                if vaccine in VACCINES and outcome in OUTCOMES:
                    key = (vaccine, outcome)
                    counts[key] = min(MAX_AGGREGATE_COUNT, counts[key] + 1)
    except (OSError, csv.Error, UnicodeError) as exc:
        raise HTTPException(503, "Analytics totals are unavailable.") from exc
    return counts


def _write_summary(counts: Counter[tuple[str, str]]) -> None:
    path = _summary_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {"version": 1, "pairs": [
        {"vaccine": vaccine, "outcome": outcome, "count": count}
        for (vaccine, outcome), count in sorted(counts.items()) if count > 0
    ]}
    temporary = path.with_suffix(".tmp")
    try:
        temporary.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def _load_counts() -> Counter[tuple[str, str]]:
    path = _summary_file()
    if path.exists():
        return _read_summary(path)
    counts = _read_legacy_csv()
    if counts:
        # Keep the legacy CSV untouched; it is read only once and remains available as an archive.
        _write_summary(counts)
    return counts


def _limit_source(source: str) -> None:
    now = monotonic()
    with _rate_lock:
        for key, (started, _) in list(_rate_buckets.items()):
            if now - started >= RATE_WINDOW_SECONDS:
                del _rate_buckets[key]
        started, count = _rate_buckets.get(source, (now, 0))
        if now - started >= RATE_WINDOW_SECONDS:
            started, count = now, 0
        if count >= MAX_POSTS_PER_WINDOW:
            raise HTTPException(429, "Analytics write limit reached. Try again shortly.")
        _rate_buckets[source] = (started, count + 1)
        _rate_buckets.move_to_end(source)
        while len(_rate_buckets) > MAX_RATE_BUCKETS:
            _rate_buckets.popitem(last=False)


@router.post("/api/analytics", status_code=201)
def record_check(check: Check, request: Request):
    if any(result.reason and result.reason not in ALLOWED_REASONS for result in check.results):
        raise HTTPException(422, "Reason must be a known code.")
    _limit_source(request.client.host if request.client else "unknown")
    with _lock:
        counts = _load_counts()
        for result in check.results:
            key = (result.vaccine, result.outcome)
            counts[key] = min(MAX_AGGREGATE_COUNT, counts[key] + 1)
        _write_summary(counts)
    return {"recorded": len(check.results)}


@router.get("/api/analytics")
def analytics_totals():
    with _lock:
        counts = _load_counts()
    vaccines: Counter[str] = Counter()
    outcomes: Counter[str] = Counter()
    for (vaccine, outcome), count in counts.items():
        vaccines[vaccine] += count
        outcomes[outcome] += count
    return {"total": sum(counts.values()), "by_vaccine": dict(vaccines), "by_outcome": dict(outcomes)}
