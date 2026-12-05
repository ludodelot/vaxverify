"""VaxVerify decision tree: gates -> medical -> canton -> insurance -> one outcome per vaccine.

Follows docs/decision-tree.md. Canton data comes from data/decision_tree/*.csv; the medical
conditions in rules.json are prose, so they are coded here. No language model involved.
Unknown facts are asked, never guessed. Open questions use the document's safe default.
"""
from __future__ import annotations

import csv
import json
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path

from . import vaccines as V
from .rules import CORE, Dose, add_months, add_years, age_on

DATA = Path(__file__).resolve().parent.parent / "data" / "decision_tree"
CONFIG = json.loads((DATA / "rules.json").read_text(encoding="utf-8"))


def _csv(name: str) -> list[dict]:
    with open(DATA / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


CANTON = {(r["canton"], r["vaccine"]): r for r in _csv("cantons.csv")}
CONDITIONS = {r["canton"]: r for r in _csv("canton_conditions.csv")}

GO, CONFIRM, DOCTOR, ASK, NOT_NOW = "GO", "CONFIRM", "DOCTOR", "ASK", "NOT_NOW"

ANTIGENS = {
    "influenza": (V.FLU,), "covid19": (V.COVID,), "tbe": (V.TBE,), "zoster": (V.ZOSTER_RZV,),
    "dt": (V.T, V.D), "pneumococcal": (V.PCV13, V.PCV15, V.PCV20, V.PCV21, V.PPSV23),
    "meningococcal": (V.MEN,), "rsv": (V.RSV,),
}
HISTORY_BASED = ("tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv")


@dataclass
class Facts:
    """Tri-state: True / False / None (unknown)."""
    birth_date: date
    canton: str
    pregnant: bool | None = None
    immunodeficiency: bool | None = None
    autoimmune: bool | None = None
    fever_today: bool | None = None
    severe_vaccine_allergy: bool | None = None
    case_contact: bool | None = None
    wound_today: bool | None = None
    tick_exposure: bool | None = None
    care_contact: bool | None = None            # risk persons, babies < 6 m, health/care staff, poultry
    infant_contact_under_6m: bool | None = None
    travel_or_occupational: bool | None = None
    active_shingles: bool | None = None
    covid_infection: bool | None = None         # any confirmed infection that matters (last 6 months)
    covid_infection_date: date | None = None
    record: str = "booklet"                     # booklet | will_bring | none
    prescription_for: str | None = None
    # per vaccine "has a listed condition": True / False / "immune" / missing = unknown
    risk: dict = field(default_factory=dict)


@dataclass
class Medical:
    status: str            # see rules.json medical_statuses, plus not_now
    reason: str
    next_due: date | None = None
    ask: list[str] = field(default_factory=list)
    confirm: list[str] = field(default_factory=list)
    refer: bool = False
    self_pay: bool = False


def _due(next_due: date, ref: date, reason: str, status: str = "due_now", **kw) -> Medical:
    """A dose with a date: due today or earlier, soon, or later."""
    if next_due <= ref:
        return Medical(status, reason, next_due, **kw)
    soon = ref + timedelta(days=CONFIG["due_soon_days"]["value"])
    return Medical("due_soon" if next_due <= soon else "up_to_date", reason, next_due, **kw)


def _season_start(ref: date) -> date:
    return date(ref.year if ref.month >= 9 else ref.year - 1, 9, 1)


def _ask(*keys: str) -> Medical:
    return Medical("info_missing", "need_facts", ask=list(keys))


def _refer(reason: str) -> Medical:
    return Medical("refer", reason, refer=True)


# ---------- layer 1: medical ----------
def _influenza(ds, p: Facts, age: int, ref: date) -> Medical:
    s0 = _season_start(ref)
    if any(d.date >= s0 for d in ds):
        return Medical("up_to_date", "dose_this_season", date(s0.year + 1, 10, 15))
    risk = p.risk.get("influenza")
    if age >= 65:
        return Medical("due_now", "age_65", ref)
    if risk:
        return Medical("due_now", "listed_condition", ref)
    if p.care_contact:
        return Medical("due_now", "contact_or_staff", ref, self_pay=True)
    unknown = (["risk.influenza"] if risk is None else []) + (["care_contact"] if p.care_contact is None else [])
    return _ask(*unknown) if unknown else Medical("not_indicated", "no_group_on_request_self_pay", self_pay=True)


def _covid19(ds, p: Facts, age: int, ref: date) -> Medical:
    if age < 65:
        risk = p.risk.get("covid19")
        if risk is None:
            return _ask("risk.covid19")
        if not risk:
            return Medical("not_indicated", "under_65_no_risk")
    events = [d.date for d in ds] + ([p.covid_infection_date] if p.covid_infection_date else [])
    if events and add_months(max(events), 6) > ref:
        return Medical("not_now", "six_months", add_months(max(events), 6))
    if any(d.date >= _season_start(ref) for d in ds):
        return Medical("up_to_date", "dose_this_season")
    if p.covid_infection is None or (p.covid_infection and not p.covid_infection_date):
        return _ask("covid_infection")
    return Medical("due_now", "one_dose", ref)


def _tbe(ds, p: Facts, age: int, ref: date) -> Medical:
    if not ds:
        if p.tick_exposure is None:
            return _ask("tick_exposure")
        if not p.tick_exposure:
            return Medical("not_indicated", "no_exposure")
        return Medical("due_now", "start_series", ref)
    if len(ds) == 1:
        return _due(add_months(ds[0].date, 1), ref, "dose_2", "catch_up")
    if len(ds) == 2:
        return _due(add_months(ds[0].date, 6), ref, "dose_3", "catch_up", confirm=["Q10_tbe_product_interval"])
    return _due(add_years(ds[-1].date, 10), ref, "booster_10y")


def _zoster(ds, p: Facts, age: int, ref: date, live=()) -> Medical:
    if p.active_shingles:
        return Medical("not_now", "active_shingles")
    if p.risk.get("zoster") == "immune":
        return _refer("immunodeficiency")
    if age < 65:
        return Medical("not_indicated", "under_65")
    if len(ds) >= 2:
        return Medical("up_to_date", "complete")
    if ds:
        return _due(add_months(ds[0].date, 2), ref, "dose_2", "catch_up")
    if live:
        return _due(add_months(live[-1].date, 2), ref, "after_live_vaccine")
    return Medical("due_now", "dose_1", ref)


def _dt(ds, p: Facts, age: int, ref: date) -> Medical:
    if len(ds) < 3:
        return _refer("basic_series_not_documented")
    confirm = [] if all(d.documented for d in ds) else ["Q16_copied_or_patient_reported"]
    last = ds[-1].date
    age_last = age_on(p.birth_date, last)
    if age_last < 16:
        nd = add_years(p.birth_date, 25)
    else:
        nd = add_years(last, 20 if 25 <= age_last < 65 else 10)   # Q1 default: +20 y before 65
    m = _due(nd, ref, "booster_from_last_dose", confirm=confirm)
    if m.status != "due_now" and p.infant_contact_under_6m:
        pertussis = [d for d in ds if V.P in d.antigens]
        if not pertussis or add_years(pertussis[-1].date, 10) <= ref:
            earliest = last + timedelta(weeks=4)
            return _due(max(earliest, ref), ref, "pertussis_infant_contact", confirm=confirm, self_pay=True)
    return m


def _pneumococcal(ds, p: Facts, age: int, ref: date) -> Medical:
    risk = p.risk.get("pneumococcal")
    if risk == "immune":
        return _refer("immune_risk")
    if age < 65:
        if risk is None:
            return _ask("risk.pneumococcal")
        if not risk:
            return Medical("not_indicated", "under_65_no_risk")
        if age < 18:
            return _refer("age_16_17_with_risk")
    high = [d for d in ds if V.PCV20 in d.antigens or V.PCV21 in d.antigens]
    if high:
        if age >= 65 and age_on(p.birth_date, high[-1].date) < 65:
            return Medical("up_to_date", "pcv20_21_before_65", confirm=["pcv20_21_given_before_65"])
        return Medical("up_to_date", "pcv20_21_done")
    if any(d.name in ("Pneumokokken", "Pneumocoques") for d in ds):
        return _ask("pneumococcal_type")
    if not ds:
        return Medical("due_now", "no_previous_dose", ref)
    pcv = [d for d in ds if V.PCV13 in d.antigens or V.PCV15 in d.antigens]
    last = (pcv or ds)[-1]
    reason = "after_pcv15" if V.PCV15 in last.antigens else "after_pcv13" if pcv else "after_ppv23"
    return _due(add_months(last.date, 12), ref, reason, "catch_up")


def _meningococcal(ds, p: Facts, age: int, ref: date) -> Medical:
    if p.risk.get("meningococcal"):
        return _refer("medical_risk")
    if age >= 20:
        if p.travel_or_occupational:
            return Medical("due_now", "travel_or_occupational", ref, confirm=["travel_or_occupational"], self_pay=True)
        return Medical("not_indicated", "age_20_plus")
    since11 = [d for d in ds if d.date >= add_years(p.birth_date, 11)]
    acwy = [d for d in since11 if V.MEN_ACWY in d.antigens]
    menb = [d for d in since11 if V.MEN_B in d.antigens]
    if acwy and len(menb) >= 2:
        return Medical("up_to_date", "complete")
    if any(V.MEN_ACWY not in d.antigens and V.MEN_B not in d.antigens for d in since11):
        return _ask("meningococcal_serogroup")
    if acwy and menb:
        return _due(add_months(menb[0].date, 1), ref, "menb_dose_2", "catch_up")
    return Medical("catch_up", "adolescent_catch_up", ref)


def _rsv(ds, p: Facts, age: int, ref: date) -> Medical:
    if ds:
        return Medical("up_to_date", "single_dose_done")
    if age >= 75:
        return Medical("due_now", "age_75", ref)
    if age < 18:
        return Medical("not_indicated", "under_18")
    risk = p.risk.get("rsv")
    if risk == "immune":
        return _refer("immune_risk")
    if risk is None:
        return _ask("risk.rsv")
    if risk:
        return Medical("due_now", "table_3_risk", ref, confirm=["Q12_rsv_table_3"])
    return Medical("not_indicated", "no_risk")


MEDICAL = {"influenza": _influenza, "covid19": _covid19, "tbe": _tbe, "zoster": _zoster, "dt": _dt,
           "pneumococcal": _pneumococcal, "meningococcal": _meningococcal, "rsv": _rsv}


# ---------- layer 0: gates ----------
def _gates(v: str, p: Facts) -> list[tuple[str, str, str | None]]:
    """[(gate id, outcome, fact to ask)] for the gates that apply to this vaccine."""
    out = []

    def tri(gate, key, outcome):
        value = getattr(p, key)
        if value:
            out.append((gate, outcome, None))
        elif value is None:
            out.append((gate, ASK, key))

    tri("G2", "pregnant", DOCTOR)
    tri("G3", "immunodeficiency", DOCTOR)
    tri("G4", "autoimmune", DOCTOR if CONDITIONS[p.canton]["excludes_autoimmune"] == "yes" else CONFIRM)
    tri("G5a", "fever_today", NOT_NOW)
    tri("G5b", "severe_vaccine_allergy", DOCTOR)
    tri("G6a", "case_contact", DOCTOR)
    if v == "dt":
        tri("G6b", "wound_today", CONFIRM)
    if v in HISTORY_BASED and p.record == "none":
        out.append(("G7", DOCTOR, None))
    if v in HISTORY_BASED and p.record == "will_bring":
        out.append(("G7b", ASK, "record"))
    return out


# ---------- layer 2: canton ----------
def _canton(v: str, p: Facts, age: int, ds: list[Dose]) -> dict:
    row = CANTON[(p.canton, v)]
    status, reason, outcome = row["status"], None, None
    if status == "not_listed":
        outcome, reason = DOCTOR, "not_listed"
    elif row["min_age"] and age < int(row["min_age"]):
        outcome, reason = DOCTOR, "below_cantonal_age"
    elif status == "follow_up_only":
        menb = [d for d in ds if V.MEN_B in d.antigens]
        follow_up = len(menb) == 1 if v == "meningococcal" else v != "pneumococcal" and bool(ds)
        if not follow_up:
            outcome, reason = DOCTOR, "follow_up_only"
    elif status == "conflict":
        outcome, reason = CONFIRM, "sources_disagree"
    if outcome is None and row["source_basis"] == "pharmaSuisse only":
        outcome, reason = CONFIRM, "pharmasuisse_only"
    return {"status": status, "outcome": outcome, "reason": reason, "note": row["note"] or None,
            "products": ["dTpa"] if row["no_ipv"] == "yes" else None,
            "source": {"title": row["source"], "url": row["source_url"], "date": row["source_date"]}}


# ---------- layer 3: insurance (2027 rules; never blocks) ----------
def _insurance(v: str, p: Facts, age: int, medical: Medical) -> str | None:
    if p.pregnant or p.immunodeficiency:
        return "doctor_order"
    if v == "rsv" or medical.self_pay:
        return "self_pay"
    if medical.status in ("not_indicated", "refer", "info_missing"):
        return None
    risk = p.risk.get(v)
    covered = {
        "influenza": age >= 65 or bool(risk), "covid19": age >= 65 or bool(risk), "tbe": True,
        "zoster": age >= 65, "dt": True, "pneumococcal": age >= 65 or bool(risk), "meningococcal": 16 <= age <= 19,
    }[v]
    return "okp" if covered else "self_pay"


# ---------- combine ----------
def _prescribed(p: Facts, canton: dict, medical: Medical, gates) -> tuple[str, str]:
    if canton["reason"] in ("not_listed", "follow_up_only"):
        return DOCTOR, canton["reason"]
    fired = {g: o for g, o, ask in gates if not ask}
    if "G5b" in fired:
        return DOCTOR, "G5b"
    if "G5a" in fired:
        return NOT_NOW, "G5a"
    asks = [g for g, o, ask in gates if ask and g in ("G2", "G3", "G4", "G5a", "G5b")]
    if asks:
        return ASK, asks[0]
    if "G2" in fired and CONDITIONS[p.canton]["pregnancy_ok_with_prescription"] != "yes":
        return CONFIRM, "Q13_G2"
    for g in ("G3", "G4"):
        if g in fired:
            return CONFIRM, "Q13_" + g
    if medical.next_due and medical.status in ("due_soon", "up_to_date", "not_now"):
        return NOT_NOW, "minimum_interval"
    return GO, "prescription"


def _vaccine(v: str, doses: list[Dose], p: Facts, age: int, ref: date) -> dict:
    ds = sorted((d for d in doses if any(a in d.antigens for a in ANTIGENS[v])), key=lambda d: d.date)
    if v == "zoster":
        live = sorted((d for d in doses if V.ZOSTER_LIVE in d.antigens), key=lambda d: d.date)
        medical = _zoster(ds, p, age, ref, live)
    else:
        medical = MEDICAL[v](ds, p, age, ref)
    canton = _canton(v, p, age, ds)
    gates = _gates(v, p)
    wound = any(g == "G6b" and not ask for g, _, ask in gates)

    def first(outcome):
        return next((g for g, o, _ in gates if o == outcome), None)

    asks = [ask for _, _, ask in gates if ask] + medical.ask
    if p.prescription_for == v:
        outcome, reason = _prescribed(p, canton, medical, gates)
        if outcome != ASK:
            asks = []
    elif first(DOCTOR):
        outcome, reason, asks = DOCTOR, first(DOCTOR), []
    elif canton["outcome"] == DOCTOR:
        outcome, reason, asks = DOCTOR, canton["reason"], []
    elif medical.refer:
        outcome, reason, asks = DOCTOR, medical.reason, []
    elif first(NOT_NOW):
        outcome, reason, asks = NOT_NOW, first(NOT_NOW), []
    elif asks:
        outcome, reason = ASK, asks[0]
    elif wound:
        outcome, reason = CONFIRM, "G6b"
    elif medical.status in ("not_indicated", "not_now", "due_soon"):
        outcome, reason = NOT_NOW, medical.reason
    elif medical.confirm:
        outcome, reason = CONFIRM, medical.confirm[0]
    elif medical.status == "up_to_date":
        outcome, reason = GO, medical.reason
    elif first(CONFIRM):
        outcome, reason = CONFIRM, first(CONFIRM)
    elif canton["outcome"] == CONFIRM:
        outcome, reason = CONFIRM, canton["reason"]
    else:
        outcome, reason = GO, medical.reason

    return {
        "vaccine": v, "outcome": outcome, "reason": reason, "ask": asks,
        # a GO for an up-to-date patient is a tick, not a vaccination to give
        "action_due": outcome in (GO, CONFIRM) and (medical.status in ("due_now", "catch_up") or wound or p.prescription_for == v),
        "layers": {
            "gates": [{"id": g, "outcome": o, "ask": ask} for g, o, ask in gates],
            "medical": {"status": medical.status, "reason": medical.reason,
                        "next_due": medical.next_due.isoformat() if medical.next_due else None,
                        "confirm": medical.confirm},
            "canton": canton,
            "insurance": {"cover": _insurance(v, p, age, medical)},
        },
        "doses_found": [{"date": d.date.isoformat(), "name": d.name, "precision": d.date_precision,
                         "documented": d.documented} for d in ds],
    }


def evaluate(doses: list[Dose], p: Facts, ref: date | None = None) -> dict:
    ref = ref or date.today()
    age = age_on(p.birth_date, ref)
    switch = date.fromisoformat(CONFIG["insurance"]["switch_date"])
    out = {"ref_date": ref.isoformat(), "age": age, "canton": p.canton, "out_of_scope": None,
           "insurance_banner": CONFIG["insurance"]["before_switch_banner"] if ref < switch else None,
           "results": []}
    if age < CONFIG["pharmacy_min_age"]:
        out["out_of_scope"] = "under_16"
    else:
        out["results"] = [_vaccine(v, doses, p, age, ref) for v in CORE]
    return out
