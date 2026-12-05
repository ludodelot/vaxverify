"""Pre-ticket check for the patient kiosk: can each vaccine be discussed here today?

Pure function, no model, nothing stored. Three colours:
  red    only when it is certain: the person is under the pharmacy minimum age (Art. 12a KLV, rules.json
         pharmacy_min_age = 16), or the cantonal table (data/decision_tree/cantons.csv, same source as
         app/tree.py and POST /api/decision) does not allow the vaccine here for that age.
  amber  the pharmacist has to look: any "yes" or "not sure" to a safety question, no booklet for a vaccine
         that depends on earlier doses, or a cantonal "confirm / follow-up only" flag. Never a refusal.
  green  everything else.
The kiosk may provide an exact birth date or a legacy birth year. Exact dates use age on the reference
date; a legacy year is a range, so a threshold-crossing result stays amber.
"""
from __future__ import annotations

from datetime import date

from . import tree as T
from .rules import CORE, age_on

UNDER_16 = "under_16"
RED_REASONS = (UNDER_16, "not_listed", "below_cantonal_age")

# Safety questions the kiosk asks (static/vv/features/kiosk.js questions()), by vaccine. A missing answer to a
# required one counts as "not sure". active_shingles is only asked from 65, so it flags only when it was answered.
SAFETY_ALL = ("immuno", "pregnant", "postexp", "allergy", "acute", "autoimmune")
SAFETY_EXTRA = {"dt": ("basic_dt", "wound")}
SAFETY_IF_ASKED = {"zoster": ("active_shingles",)}


def reference_date() -> date:
    return date.fromisoformat(T.CONFIG["reference_date"])


def _safety_keys(vaccine: str) -> tuple[str, ...]:
    common = tuple(key for key in SAFETY_ALL if not (vaccine == "dt" and key == "postexp"))
    return common + SAFETY_EXTRA.get(vaccine, ())


def check_vaccine(vaccine: str, *, canton: str, birth_year: int | None = None, birth_date: date | None = None,
                  answers: dict, has_booklet: bool | None, ref: date | None = None) -> dict:
    ref = ref or reference_date()
    notes: list[str] = []
    min_age = int(T.CONFIG["pharmacy_min_age"])
    if birth_date is not None:
        oldest = youngest = age_on(birth_date, ref)
    elif birth_year is not None:
        oldest = ref.year - birth_year
        youngest = oldest - 1
    else:
        oldest = youngest = None

    # ---- red: certain only ----
    if oldest is not None and oldest < min_age:
        return {"vaccine": vaccine, "color": "red", "reasons": [UNDER_16]}
    facts = T.Facts(birth_date=date(1900, 1, 1), canton=canton)
    row = T._canton(vaccine, facts, oldest if oldest is not None else 120, [])
    if row["outcome"] == T.DOCTOR and row["reason"] in ("not_listed", "below_cantonal_age"):
        return {"vaccine": vaccine, "color": "red", "reasons": [row["reason"]]}

    # ---- amber: the pharmacist decides ----
    reasons: list[str] = []
    for key in _safety_keys(vaccine):
        value = answers.get(key)
        if value is True:
            reasons.append(key)
        elif value is None:
            reasons.append(f"{key}_unknown")
    for key in SAFETY_IF_ASKED.get(vaccine, ()):
        if key in answers and answers[key] is not False:
            reasons.append(key if answers[key] else f"{key}_unknown")
    if vaccine in T.HISTORY_BASED and has_booklet is not True:
        reasons.append("no_booklet" if has_booklet is False else "booklet_unknown")
    if row["reason"] == "follow_up_only":
        reasons.append("follow_up_only")
    elif row["outcome"] == T.CONFIRM:
        reasons.append("canton_confirm")
    row_min = int(T.CANTON[(canton, vaccine)]["min_age"] or min_age)
    if oldest is not None and youngest < max(row_min, min_age) <= oldest:
        reasons.append("age_check")
    if reasons:
        return {"vaccine": vaccine, "color": "amber", "reasons": reasons}

    if oldest is None:
        notes.append("age_unknown")
    return {"vaccine": vaccine, "color": "green", "reasons": [], "notes": notes}


def check(vaccines: list[str], *, canton: str | None, birth_year: int | None = None, birth_date: date | None = None,
          answers: dict, has_booklet: bool | None, ref: date | None = None) -> dict:
    canton = (canton or "ZH").upper()
    if canton not in T.CONDITIONS:
        canton = "ZH"
    order = {v: i for i, v in enumerate(CORE)}
    results = [check_vaccine(v, canton=canton, birth_year=birth_year, birth_date=birth_date, answers=answers,
                             has_booklet=has_booklet, ref=ref)
               for v in sorted(dict.fromkeys(vaccines), key=lambda v: order[v])]
    return {"canton": canton, "ref_date": (ref or reference_date()).isoformat(), "results": results}
