"""Append only allow-listed, non-identifying completed-check summaries."""
from __future__ import annotations

import csv
import ast
import re
from collections import Counter
from datetime import date
from pathlib import Path
from threading import Lock
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()
DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "analytics.csv"
_lock = Lock()
Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]
Outcome = Literal["GO", "CONFIRM", "DOCTOR", "ASK", "NOT_NOW", "green", "amber", "red"]
FIELDS = ("date", "canton", "mode", "vaccine", "outcome", "reason")
_reason_literals: set[str] = set()
for _source in (Path(__file__).with_name("tree.py"), Path(__file__).with_name("kiosk_check.py")):
    _tree = ast.parse(_source.read_text(encoding="utf-8"))
    _reason_literals.update(n.value for n in ast.walk(_tree)
                           if isinstance(n, ast.Constant) and isinstance(n.value, str)
                           and re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,63}", n.value))
_reason_literals = {value.lower() for value in _reason_literals}
ALLOWED_REASONS = _reason_literals | {"no_secure"}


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


@router.post("/api/analytics", status_code=201)
def record_check(check: Check):
    if any(result.reason and result.reason not in ALLOWED_REASONS for result in check.results):
        from fastapi import HTTPException
        raise HTTPException(422, "Reason must be a known code.")
    rows = [{"date": date.today().isoformat(), "canton": check.canton, "mode": check.mode,
             "vaccine": result.vaccine, "outcome": result.outcome, "reason": result.reason}
            for result in check.results]
    with _lock:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        new_file = not DATA_FILE.exists() or DATA_FILE.stat().st_size == 0
        with DATA_FILE.open("a", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS)
            if new_file:
                writer.writeheader()
            writer.writerows(rows)
    return {"recorded": len(rows)}


@router.get("/api/analytics")
def analytics_totals():
    total = 0
    vaccines: Counter[str] = Counter()
    outcomes: Counter[str] = Counter()
    with _lock:
        if DATA_FILE.exists():
            with DATA_FILE.open(encoding="utf-8", newline="") as stream:
                for row in csv.DictReader(stream):
                    if row.get("vaccine") not in ("influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"):
                        continue
                    total += 1
                    vaccines[row["vaccine"]] += 1
                    outcomes[row.get("outcome", "")] += 1
    return {"total": total, "by_vaccine": dict(vaccines), "by_outcome": dict(outcomes)}
