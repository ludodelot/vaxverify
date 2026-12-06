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
from .rules import (CORE, Dose, add_months, add_years, age_on, booster_date_window, dt_booster_date_window, doses_at_minimum_interval,
                    latest_possible_date, tbe_dose3_min_interval, tbe_primary_series)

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
    basic_dt_needed: bool | None = None         # said at intake: basic dT series missing
    covid_infection: bool | None = None         # any confirmed infection that matters (last 6 months)
    covid_infection_date: date | None = None
    record: str = "booklet"                     # booklet | will_bring | none
    prescription_for: str | None = None
    kidney_stage: str | None = None             # chronic kidney disease: "none" | "3" (GFR < 60) | "4" (GFR < 30 or worse)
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
    primary = tbe_primary_series(ds)
    if len(primary) == 1:
        confirm = ["minimum_interval"] if len(ds) > 1 else []
        return _due(add_months(latest_possible_date(primary[0]), 1), ref, "dose_2", "catch_up", confirm=confirm)
    if len(primary) == 2:
        interval, product_known = tbe_dose3_min_interval(primary[:2])
        confirm = [] if product_known else ["tbe_product_unclear"]
        if len(ds) > len(primary):
            confirm.append("minimum_interval")
        return _due(add_months(latest_possible_date(primary[1]), interval), ref, "dose_3", "catch_up", confirm=confirm)
    earliest_due, latest_due = booster_date_window(ds[-1], 10)
    confirm = ["tbe_booster_date_imprecise"] if earliest_due <= ref < latest_due else []
    return _due(latest_due, ref, "booster_10y", confirm=confirm)


def _zoster(ds, p: Facts, age: int, ref: date, live=()) -> Medical:
    if p.active_shingles:
        return Medical("not_now", "active_shingles")
    # HZ-05: immunodeficiency is an indication BELOW 65 (from 50; from 18 if severe): never "not indicated"
    if p.risk.get("zoster") == "immune" or (p.immunodeficiency and age >= 18):
        return _refer("immunodeficiency")
    if age < 65:
        return Medical("not_indicated", "under_65")
    spaced = doses_at_minimum_interval(ds, 2)
    if len(spaced) >= 2:
        return Medical("up_to_date", "complete")
    if spaced:
        next_due = add_months(spaced[-1].date, 2)
        if len(ds) > len(spaced):
            return _due(next_due, ref, "minimum_interval", "catch_up", confirm=["minimum_interval"])
        return _due(next_due, ref, "dose_2", "catch_up")
    if live:
        return _due(add_months(live[-1].date, 2), ref, "after_live_vaccine")
    return Medical("due_now", "dose_1", ref)


def _dt(ds, p: Facts, age: int, ref: date) -> Medical:
    if len(ds) < 3:
        return _refer("basic_series_not_documented")
    confirm = [] if all(d.documented for d in ds) else ["Q16_copied_or_patient_reported"]
    last = ds[-1]
    earliest_due, latest_due = dt_booster_date_window(p.birth_date, last)
    # Q1, team ruling 05.12.2026 (Alberto, with mentors): last dose at 25-54 -> +20 y; at 55+ -> +10 y.
    # When the recorded date spans a birthday boundary, retain all possible due dates
    # and ask the pharmacist to confirm the exact date during the ambiguous window.
    if last.date_precision != "day" and earliest_due <= ref < latest_due:
        confirm.append("dt_booster_date_imprecise")
        nd = latest_due
    else:
        nd = earliest_due if ref < earliest_due else latest_due
    m = _due(nd, ref, "booster_from_last_dose", confirm=confirm)
    if m.status != "due_now" and p.infant_contact_under_6m:
        pertussis = [d for d in ds if V.P in d.antigens]
        if not pertussis or add_years(pertussis[-1].date, 10) <= ref:
            earliest = last.date + timedelta(weeks=4)
            return _due(max(earliest, ref), ref, "pertussis_infant_contact", confirm=confirm, self_pay=True)
    return m


def _pneumococcal(ds, p: Facts, age: int, ref: date) -> Medical:
    risk = p.risk.get("pneumococcal")
    if risk == "immune":
        return _refer("immune_risk")
    kidney_confirm = []
    if age < 65:
        # Q11, team ruling 05.12.2026: chronic kidney disease stage 4+ (GFR < 30) is recommended and covered;
        # stage 3 (GFR < 60) is covered by D02 p.11 but D01 recommends from stage 4, so the pharmacist confirms.
        kidney = p.kidney_stage if age >= 18 else None
        if risk is None and kidney not in ("3", "4"):
            return _ask("risk.pneumococcal", *(["kidney_stage"] if age >= 18 and kidney is None else []))
        if not risk:
            if age >= 18 and kidney is None:
                return _ask("kidney_stage")
            if kidney not in ("3", "4"):
                return Medical("not_indicated", "under_65_no_risk")
            if kidney == "3":
                kidney_confirm = ["Q11_kidney_stage_3"]
        if age < 18:
            return _refer("age_16_17_with_risk")
    if any(V.PCV13 in d.antigens or V.PCV15 in d.antigens for d in ds) \
            and any(V.PPSV23 in d.antigens for d in ds):
        # The Swiss plan describes histories containing only PCV13/15 or only PPV23 for
        # 65+ people, and only PCV13/15 for adult risk groups, but does not specify how to
        # handle mixed PCV + PPV23 histories. Anchor the minimum interval to the latest
        # pneumococcal dose and require pharmacist confirmation.
        latest = ds[-1]
        return _due(add_months(latest.date, 12), ref, "mixed_pneumococcal_history", "catch_up",
                    confirm=["mixed_pneumococcal_history"])
    m = _pneumo_history(ds, p, age, ref)
    m.confirm = m.confirm + kidney_confirm
    return m


def _pneumo_history(ds, p: Facts, age: int, ref: date) -> Medical:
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
    spaced_menb = doses_at_minimum_interval(menb, 1)
    if acwy and len(spaced_menb) >= 2:
        return Medical("up_to_date", "complete")
    if any(V.MEN_ACWY not in d.antigens and V.MEN_B not in d.antigens for d in since11):
        return _ask("meningococcal_serogroup")
    if acwy and spaced_menb:
        next_due = add_months(spaced_menb[-1].date, 1)
        if len(menb) > len(spaced_menb):
            return _due(next_due, ref, "minimum_interval", "catch_up", confirm=["minimum_interval"])
        return _due(next_due, ref, "menb_dose_2", "catch_up")
    return Medical("catch_up", "adolescent_catch_up", ref)


def _rsv(ds, p: Facts, age: int, ref: date) -> Medical:
    # rules.json rsv step 1 (before "any RSV dose"), G2 "still name what is recommended": maternal RSV
    # vaccination in weeks 32+0-36+0 (birth Oct-Mar), given on a doctor's order (GEN-05); asking for RSV
    # risk factors would hide that indication
    if p.pregnant:
        return _refer("pregnancy_32_36")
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
    if v != "dt":  # dT is not a post-exposure vaccine for contact with a case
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
        # Team decision on NE meningococcal: follow pharmaSuisse, keep the disagreement visible.
        if row["pharmasuisse"] == "Allowed":
            reason = "pharmasuisse_followed"
        else:
            outcome, reason = CONFIRM, "sources_disagree"
    if outcome is None and p.canton == "NE" and v == "zoster" and age == 65:
        outcome, reason = CONFIRM, "Q4_NE_zoster_age_65"
    elif outcome is None and p.canton == "NE" and (p.risk.get(v) is True or (v in {"influenza", "covid19"} and age >= 65)):
        # The current NE order limits pharmacy vaccination to people without particular risks.
        # Keep unresolved risk-group scope out of an automatic GO while Q7 is open.
        outcome, reason = CONFIRM, "Q7_NE_health_scope"
    if outcome is None and row["source_basis"] == "pharmaSuisse only":
        outcome, reason = CONFIRM, "pharmasuisse_only"
    note = row["note"] or None
    if reason == "pharmasuisse_followed":
        note = "pharmaSuisse (11.11.2026): allowed. Team decision to follow it; the current cantonal order of 12.11.2025 does not list meningococcal vaccination."
    return {"status": status, "outcome": outcome, "reason": reason, "note": note,
            "products": ["dTpa"] if row["no_ipv"] == "yes" else None,
            "source": {"title": row["source"], "url": row["source_url"], "date": row["source_date"]}}


# ---------- layer 3: insurance (rules from 01.01.2027; never blocks) ----------
EXTRA_DOSE_WINDOW = (date(2023, 1, 1), date(2025, 12, 31))  # SC-06


def _insurance(v: str, p: Facts, age: int, medical: Medical, ds: list[Dose]) -> str | None:
    """okp | self_pay | doctor_order (OKP pays only with a doctor's order) | None (nothing to bill)."""
    if v == "meningococcal" and p.travel_or_occupational and age >= 20:
        return "self_pay"
    if p.pregnant or p.immunodeficiency or p.risk.get(v) == "immune":
        return "doctor_order"
    if v == "rsv" or medical.self_pay:
        return "self_pay"
    # doctor needed: unknown status, post-exposure (not the tetanus wound), basic dT catch-up, medical risk from 20
    if (p.record == "none" and v in HISTORY_BASED) or (p.case_contact and v != "dt"):
        return "doctor_order"
    if (v == "dt" and medical.reason == "basic_series_not_documented") or (v == "meningococcal" and medical.reason == "medical_risk" and age >= 20):
        return "doctor_order"
    if medical.status in ("not_indicated", "refer", "info_missing"):
        return None
    if v == "pneumococcal" and age >= 65:
        older = [d for d in ds if V.PCV13 in d.antigens or V.PCV15 in d.antigens]
        if older and not EXTRA_DOSE_WINDOW[0] <= older[-1].date <= EXTRA_DOSE_WINDOW[1]:
            return "self_pay"
    risk = p.risk.get(v)
    kidney = v == "pneumococcal" and 18 <= age < 65 and p.kidney_stage in ("3", "4")   # Q11: stage 3 covered (D02 p.11)
    covered = {
        "influenza": age >= 65 or bool(risk), "covid19": age >= 65 or bool(risk), "tbe": True,
        "zoster": age >= 65, "dt": True, "pneumococcal": age >= 65 or bool(risk) or kidney, "meningococcal": 16 <= age <= 19,
    }[v]
    return "okp" if covered else "self_pay"


# ---------- rule ids (rows of data/rule-sheet/GSK_rule_sheet_draft.xlsx; quote and page live there) ----------
RULES_BY_REASON = {
    "influenza": {"age_65": ["FLU-01"], "listed_condition": ["FLU-04"], "contact_or_staff": ["FLU-06"],
                  "no_group_on_request_self_pay": ["FLU-07"], "dose_this_season": ["FLU-08"]},
    "covid19": {"under_65_no_risk": ["COV-03", "COV-04"], "six_months": ["COV-02"], "one_dose": ["COV-02"],
                "dose_this_season": ["COV-01"]},
    "tbe": {"no_exposure": ["TBE-01", "TBE-02"], "start_series": ["TBE-02", "TBE-03"], "dose_2": ["TBE-03"],
            "dose_3": ["TBE-03"], "booster_10y": ["TBE-04"]},
    "zoster": {"active_shingles": ["HZ-03"], "immunodeficiency": ["HZ-05"], "under_65": ["HZ-01"], "complete": ["HZ-01"],
               "dose_1": ["HZ-01"], "dose_2": ["HZ-01"], "after_live_vaccine": ["HZ-02"]},
    "dt": {"basic_series_not_documented": ["GEN-08"], "booster_from_last_dose": ["DT-02", "DT-03", "DT-08"],
           "pertussis_infant_contact": ["DT-07"]},
    "pneumococcal": {"immune_risk": ["GEN-03", "PN-04"], "under_65_no_risk": ["PN-04"], "age_16_17_with_risk": ["PN-05"],
                     "pcv20_21_before_65": ["PN-01"], "pcv20_21_done": ["PN-01"], "no_previous_dose": ["PN-01"],
                     "after_pcv15": ["PN-02"], "after_pcv13": ["PN-02"], "after_ppv23": ["PN-03"],
                     "mixed_pneumococcal_history": ["PN-02", "PN-03"]},
    "meningococcal": {"medical_risk": ["MEN-03"], "travel_or_occupational": ["MEN-03"], "age_20_plus": ["MEN-02"],
                      "complete": ["MEN-01"], "menb_dose_2": ["MEN-04"], "adolescent_catch_up": ["MEN-01", "MEN-02"]},
    "rsv": {"single_dose_done": ["RSV-02"], "age_75": ["RSV-01"], "under_18": ["RSV-01"], "table_3_risk": ["RSV-01"],
            "no_risk": ["RSV-01"], "pregnancy_32_36": ["RSV-04"]},
}
GATE_RULES = {"G2": ["GEN-05"], "G3": ["GEN-03"], "G4": ["CAN-06"], "G6a": ["GEN-07"], "G6b": ["DT-12", "GEN-07"],
              "G7": ["GEN-04"]}
OKP_RULES = {"influenza": ["FLU-09", "FLU-10"], "covid19": ["COV-07"], "tbe": ["TBE-05"], "zoster": ["HZ-06"],
             "dt": ["DT-10", "DT-11"], "pneumococcal": ["PN-05", "PN-06"], "meningococcal": ["MEN-05"], "rsv": ["RSV-04"]}


def _rules(v: str, canton: str, gates, medical: Medical, row: dict) -> list[str]:
    ids = [i for g, _, ask in gates if not ask for i in GATE_RULES.get(g, [])]
    ids += RULES_BY_REASON[v].get(medical.reason, [])
    ids.append("GEN-02")
    if canton == "NE" and v == "zoster":
        ids.append("CAN-03")
    if row["status"] == "conflict":
        ids.append("GEN-14")  # says cantonal rules prevail: shown so the override is visible
    if row["products"]:
        ids.append("CAN-05")
    return list(dict.fromkeys(ids + OKP_RULES[v]))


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
    if v == "dt" and p.basic_dt_needed:
        medical = _refer("basic_series_not_documented")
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
    elif medical.status in ("not_indicated", "not_now"):
        outcome, reason = NOT_NOW, medical.reason
    elif medical.confirm:
        outcome, reason = CONFIRM, medical.confirm[0]
    elif medical.status == "due_soon":
        outcome, reason = NOT_NOW, medical.reason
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
        "rules": _rules(v, p.canton, gates, medical, canton),
        # a GO for an up-to-date patient is a tick, not a vaccination to give
        "action_due": outcome in (GO, CONFIRM) and (medical.status in ("due_now", "catch_up") or wound or p.prescription_for == v),
        "layers": {
            "gates": [{"id": g, "outcome": o, "ask": ask} for g, o, ask in gates],
            "medical": {"status": medical.status, "reason": medical.reason,
                        "next_due": medical.next_due.isoformat() if medical.next_due else None,
                        "confirm": medical.confirm},
            "canton": canton,
            "insurance": {"cover": _insurance(v, p, age, medical, ds)},
        },
        "doses_found": [{"date": d.date.isoformat(), "name": d.name, "precision": d.date_precision,
                         "documented": d.documented} for d in ds],
    }


def evaluate(doses: list[Dose], p: Facts, ref: date | None = None) -> dict:
    # the team plans for the 2027 rules: without a date, answer as of the configured reference date
    ref = ref or date.fromisoformat(CONFIG["reference_date"])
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
