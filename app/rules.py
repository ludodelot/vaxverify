"""Explicit, deterministic rules for the 8 mandatory vaccines of the GSK case
(data/gsk-pack/00_README.pdf section 1; GSK presentation slide 12).

No language model is involved here. Every rule:
  * returns one status: up_to_date | booster_due | catch_up | info_missing | not_indicated
  * lists its calculation as steps (codes + numbers, rendered in DE/FR/IT/EN by the UI)
  * cites one or more passages from sources.json
  * asks for missing facts (follow_up) instead of guessing

The output is language-neutral, so German and French users get identical results.
Plug-in point for the shared rules engine: `evaluate(doses, person, ref)`.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

from . import vaccines as V

UP_TO_DATE, BOOSTER_DUE, CATCH_UP, INFO_MISSING, NOT_INDICATED = (
    "up_to_date", "booster_due", "catch_up", "info_missing", "not_indicated")

CORE = ["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]


@dataclass
class Dose:
    """One confirmed booklet entry (after the pharmacist's review)."""
    date: date
    antigens: list[str]
    name: str = ""
    date_precision: str = "day"  # day | month | year
    documented: bool = True      # False: copied or patient-reported


def tbe_dose3_min_interval(doses: list[Dose]) -> tuple[int, bool]:
    """Return the minimum month interval after dose 2 and whether both products agree.

    BAG/EKIF schedules: Encepur = 9 months; FSME-Immun = 5 months. Unknown or
    mixed product histories use the conservative Encepur minimum until reviewed.
    """
    products = []
    for dose in doses[:2]:
        name = "".join(char for char in (dose.name or "").casefold() if char.isalnum())
        if "encepur" in name:
            products.append("encepur")
        elif "fsmeimmun" in name:
            products.append("fsme_immun")
        else:
            products.append(None)
    if len(products) == 2 and products[0] is not None and products[0] == products[1]:
        return (9 if products[0] == "encepur" else 5), True
    return 9, False


def latest_possible_date(dose: Dose) -> date:
    """Latest day a recorded day, month, or year precision date could mean."""
    if dose.date_precision == "day":
        return dose.date
    if dose.date_precision == "month":
        return add_months(dose.date, 1) - timedelta(days=1)
    return date(dose.date.year, 12, 31)


def meets_minimum_interval(previous: Dose, current: Dose, months: int) -> bool:
    """Only count an interval when the least precise plausible dates still satisfy it."""
    return current.date >= add_months(latest_possible_date(previous), months)


def meets_minimum_days(previous: Dose, current: Dose, days: int) -> bool:
    """Check a day-based schedule against the latest possible previous dose date."""
    return current.date >= latest_possible_date(previous) + timedelta(days=days)


def tbe_primary_series(doses: list[Dose]) -> list[Dose]:
    """Pick the first three TBE doses that satisfy their required minimum intervals."""
    ordered = sorted(doses, key=lambda item: item.date)
    if not ordered:
        return []
    first = ordered[0]
    second_index = next((i for i, dose in enumerate(ordered[1:], 1)
                         if meets_minimum_days(first, dose, 14)), None)
    if second_index is None:
        return [first]
    second = ordered[second_index]
    interval, _ = tbe_dose3_min_interval([first, second])
    third = next((dose for dose in ordered[second_index + 1:]
                  if meets_minimum_interval(second, dose, interval)), None)
    return [first, second, third] if third else [first, second]


@dataclass
class Person:
    birth_date: date
    # tri-state facts: True / False / None (= unknown -> rule asks)
    pregnant: bool | None = None
    chronic_condition: bool | None = None      # chronic disease or immunosuppression
    close_contact_risk: bool | None = None     # lives/works with people at risk
    tick_exposure: bool | None = None          # outdoors in a risk area (all CH except TI)
    covid_infection_6m: bool | None = None     # confirmed infection in the last 6 months
    canton: str | None = None


@dataclass
class Result:
    vaccine: str
    status: str
    next_due: date | None = None
    steps: list[dict] = field(default_factory=list)
    citations: list[str] = field(default_factory=list)
    follow_up: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    doses_found: list[dict] = field(default_factory=list)

    def step(self, code: str, **params):
        self.steps.append({"code": code, **{k: (v.isoformat() if isinstance(v, date) else v) for k, v in params.items()}})

    def to_dict(self):
        return {
            "vaccine": self.vaccine, "status": self.status,
            "next_due": self.next_due.isoformat() if self.next_due else None,
            "steps": self.steps, "citations": self.citations, "follow_up": self.follow_up,
            "notes": self.notes, "doses_found": self.doses_found,
        }


# ---------- date helpers (no external deps) ----------
def add_years(d: date, years: int) -> date:
    try:
        return d.replace(year=d.year + years)
    except ValueError:  # 29 Feb
        return d.replace(year=d.year + years, day=28)


def add_months(d: date, months: int) -> date:
    m = d.month - 1 + months
    y, m = d.year + m // 12, m % 12 + 1
    for day in (d.day, 30, 29, 28):
        try:
            return date(y, m, day)
        except ValueError:
            continue
    raise ValueError(d)


def booster_date_window(dose: Dose, years: int) -> tuple[date, date]:
    """Earliest and latest possible due dates when the recorded dose date is imprecise."""
    return add_years(dose.date, years), add_years(latest_possible_date(dose), years)


def dt_booster_date_window(birth: date, dose: Dose, *, under_16_due_at_25: bool = True) -> tuple[date, date]:
    """Return the possible dT due-date range for an imprecisely dated last dose.

    The interval changes at ages 25 and 55 (and the legacy primary-series rule
    changes at 16). Evaluate both sides of every birthday boundary in the
    recorded date range so the result remains conservative across those changes.
    """
    first, last = dose.date, latest_possible_date(dose)
    possible_dose_dates = {first, last}
    for threshold in (16, 25, 55):
        try:
            birthday = birth.replace(year=birth.year + threshold)
        except ValueError:  # A Feb 29 birthday ages on Mar 1 in non-leap years (age_on semantics).
            birthday = date(birth.year + threshold, 3, 1)
        if first < birthday <= last:
            possible_dose_dates.add(birthday - timedelta(days=1))
            possible_dose_dates.add(birthday)

    possible_due_dates = []
    for dose_date in possible_dose_dates:
        age_at_dose = age_on(birth, dose_date)
        if under_16_due_at_25 and age_at_dose < 16:
            due = add_years(birth, 25)
        else:
            years = 10 if age_at_dose < 25 or age_at_dose >= 55 else 20
            due = add_years(dose_date, years)
        possible_due_dates.append(due)
    return min(possible_due_dates), max(possible_due_dates)


def doses_at_minimum_interval(doses: list[Dose], months: int) -> list[Dose]:
    """Return the chronological dose sequence that meets its minimum spacing."""
    valid: list[Dose] = []
    for dose in sorted(doses, key=lambda item: item.date):
        if not valid or meets_minimum_interval(valid[-1], dose, months):
            valid.append(dose)
    return valid


def age_on(birth: date, ref: date) -> int:
    return ref.year - birth.year - ((ref.month, ref.day) < (birth.month, birth.day))


def season_start(ref: date) -> date:
    """Project rule-sheet default: flu/COVID season = 1 Sep .. 31 Aug."""
    return date(ref.year if ref.month >= 9 else ref.year - 1, 9, 1)


def _doses(doses: list[Dose], *antigens: str) -> list[Dose]:
    return sorted([d for d in doses if any(a in d.antigens for a in antigens)], key=lambda d: d.date)


def _found(r: Result, ds: list[Dose]):
    r.doses_found = [{"date": d.date.isoformat(), "name": d.name, "precision": d.date_precision} for d in ds]
    for d in ds:
        if d.date_precision != "day":
            r.step("date_imprecise", name=d.name, date=d.date, precision=d.date_precision)


# ---------- rules ----------
def rule_influenza(doses, p: Person, ref: date) -> Result:
    r = Result("influenza", INFO_MISSING, citations=["flu_groups", "flu_timing"])
    ds = _doses(doses, V.FLU); _found(r, ds)
    age = age_on(p.birth_date, ref)
    s0 = season_start(ref)
    r.step("age", age=age)
    groups, unknown = [], []
    if age >= 65: groups.append("age_65")
    for key, val in (("pregnant", p.pregnant), ("chronic_condition", p.chronic_condition),
                     ("close_contact_risk", p.close_contact_risk)):
        if val: groups.append(key)
        elif val is None: unknown.append(key)
    if "close_contact_risk" in groups: r.citations.append("flu_contacts")
    r.step("flu_groups", groups=groups or ["none"])
    this_season = [d for d in ds if d.date >= s0]
    r.step("season", season_start=s0, last=ds[-1].date if ds else None)
    window_open = date(s0.year, 10, 15)
    if this_season:
        r.status, r.next_due = UP_TO_DATE, date(s0.year + 1, 10, 15)
        r.step("flu_done_this_season", date=this_season[-1].date, next=r.next_due)
    elif groups:
        r.status = BOOSTER_DUE
        r.next_due = max(ref, window_open)
        r.step("flu_due", window_start=window_open)
    elif unknown and age < 65:
        r.status = INFO_MISSING
        r.follow_up = unknown
        r.step("flu_need_facts")
    else:
        r.status = NOT_INDICATED
        r.step("flu_no_group")
    if age >= 75 or (age >= 65 and p.chronic_condition):
        r.notes.append("flu_high_dose"); r.citations.append("flu_high_dose")
    return r


def rule_covid(doses, p: Person, ref: date) -> Result:
    r = Result("covid19", INFO_MISSING, citations=["covid_65"])
    ds = _doses(doses, V.COVID); _found(r, ds)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    if age < 65:
        if p.chronic_condition is False:
            r.status = NOT_INDICATED; r.step("covid_under65_no_risk")
        else:
            r.status = INFO_MISSING; r.citations = ["covid_risk"]; r.step("covid_under65_risk_check")
            if p.chronic_condition is None: r.follow_up.append("chronic_condition")
        return r
    s0 = season_start(ref)
    window_open = date(s0.year, 10, 15)
    earliest = window_open
    if ds:
        six = add_months(ds[-1].date, 6)
        r.step("covid_six_months", last=ds[-1].date, earliest=six)
        earliest = max(earliest, six)
    else:
        r.step("covid_no_dose_found")
    if p.covid_infection_6m is None:
        r.follow_up.append("covid_infection_6m")
    elif p.covid_infection_6m:
        r.notes.append("covid_recent_infection")
    if ds and ds[-1].date >= s0:
        r.status, r.next_due = UP_TO_DATE, max(date(s0.year + 1, 10, 15), add_months(ds[-1].date, 6))
        r.step("covid_done_this_season", date=ds[-1].date, next=r.next_due)
    else:
        r.status, r.next_due = BOOSTER_DUE, max(earliest, ref) if ref >= earliest else earliest
        r.step("covid_due", earliest=earliest)
    return r


def rule_tbe(doses, p: Person, ref: date) -> Result:
    r = Result("tbe", INFO_MISSING, citations=["tbe"])
    ds = _doses(doses, V.TBE); _found(r, ds)
    r.step("tbe_doses", n=len(ds))
    if p.canton and p.canton.upper() == "TI":
        r.notes.append("tbe_ticino")
    if p.tick_exposure is None:
        r.follow_up.append("tick_exposure"); r.step("tbe_need_exposure")
        r.status = INFO_MISSING
        return r
    if p.tick_exposure is False:
        r.status = NOT_INDICATED; r.step("tbe_no_exposure"); return r
    primary = tbe_primary_series(ds)
    if len(primary) == 0:
        r.status, r.next_due = CATCH_UP, ref
        r.step("tbe_start_series"); r.citations.append("tbe_series")
    elif len(primary) == 1:
        r.status, r.next_due = CATCH_UP, max(ref, add_months(latest_possible_date(primary[0]), 1))
        r.step("tbe_dose2", prev=primary[0].date, due=r.next_due); r.citations.append("tbe_series")
        if len(ds) > len(primary): r.step("minimum_interval")
    elif len(primary) == 2:
        interval, product_known = tbe_dose3_min_interval(primary[:2])
        r.status, r.next_due = CATCH_UP, max(ref, add_months(latest_possible_date(primary[1]), interval))
        r.step("tbe_dose3", prev=primary[1].date, due=r.next_due, interval_months=interval)
        if len(ds) > len(primary): r.step("minimum_interval")
        if not product_known: r.notes.append("tbe_dose3_product")
        r.citations.append("tbe_series")
    else:
        earliest_due, nd = booster_date_window(ds[-1], 10)
        r.next_due = nd
        ambiguous = earliest_due <= ref < nd
        r.status = INFO_MISSING if ambiguous else BOOSTER_DUE if ref >= nd else UP_TO_DATE
        if ambiguous:
            r.follow_up.append("tbe_booster_date")
        r.step("tbe_booster", last=ds[-1].date, due=nd, date_ambiguous=ambiguous)
    return r


def rule_zoster(doses, p: Person, ref: date) -> Result:
    r = Result("zoster", INFO_MISSING, citations=["zoster_65"])
    ds = _doses(doses, V.ZOSTER_RZV); _found(r, ds)
    live = _doses(doses, V.ZOSTER_LIVE)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    if age < 65:
        if p.chronic_condition is False:
            r.status = NOT_INDICATED; r.step("zoster_under65")
        else:
            r.status = INFO_MISSING; r.citations = ["zoster_risk"]; r.step("zoster_under65_risk_check")
            if p.chronic_condition is None: r.follow_up.append("chronic_condition")
        return r
    if live:
        r.step("zoster_live_not_counted", date=live[-1].date); r.citations.append("zoster_after_live")
    if p.chronic_condition:
        r.notes.append("zoster_immunosuppression_doctor")
    spaced = doses_at_minimum_interval(ds, 2)
    if len(spaced) >= 2:
        r.status = UP_TO_DATE; r.step("zoster_complete", n=len(spaced))
    elif spaced:
        r.status, r.next_due = CATCH_UP, max(ref, add_months(spaced[-1].date, 2))
        if len(ds) > len(spaced):
            r.step("zoster_early_dose_not_counted", n=len(ds) - len(spaced), due=r.next_due)
        r.step("zoster_dose2", prev=spaced[-1].date, due=r.next_due)
    else:
        earliest = add_months(live[-1].date, 2) if live else ref
        r.status, r.next_due = CATCH_UP, max(ref, earliest)
        r.step("zoster_start")
    return r


def rule_dt(doses, p: Person, ref: date) -> Result:
    """Use the confirmed interval ruling: 16-24 -> 10y, 25-54 -> 20y, 55+ -> 10y."""
    r = Result("dt", INFO_MISSING, citations=["dt_booster"])
    ds = _doses(doses, V.T, V.D); _found(r, ds)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    if not ds:
        r.status = INFO_MISSING; r.step("dt_none_found"); return r
    last = ds[-1]
    age_last = age_on(p.birth_date, last.date)
    earliest_due, latest_due = dt_booster_date_window(p.birth_date, last, under_16_due_at_25=False)
    if last.date_precision != "day":
        r.next_due = latest_due
        r.step("dt_interval_imprecise", earliest=earliest_due, latest=latest_due)
        if earliest_due <= ref < latest_due:
            r.status = INFO_MISSING
            r.follow_up.append("dt_booster_date")
        else:
            nd = earliest_due if ref < earliest_due else latest_due
            r.next_due = nd
            r.status = BOOSTER_DUE if ref >= nd else UP_TO_DATE
            r.step("dt_result", due=nd)
    else:
        nd = earliest_due if ref < earliest_due else latest_due
        r.next_due = nd
        r.status = BOOSTER_DUE if ref >= nd else UP_TO_DATE
        r.step("dt_interval", last=last.date, age_at_last=age_last,
               years=(nd.year - last.date.year), due=nd)
        r.step("dt_result", due=nd)
    if r.status == BOOSTER_DUE and 25 <= age_on(p.birth_date, nd) <= 29:
        r.notes.append("dt_pertussis_25")
    return r


def rule_pneumo(doses, p: Person, ref: date) -> Result:
    r = Result("pneumococcal", INFO_MISSING, citations=["pneumo_65"])
    ds = _doses(doses, V.PCV13, V.PCV15, V.PCV20, V.PCV21, V.PPSV23); _found(r, ds)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    if age < 65:
        if p.chronic_condition is False:
            r.status = NOT_INDICATED; r.step("pneumo_under65")
        else:
            r.status = INFO_MISSING; r.citations = ["pneumo_risk"]; r.step("pneumo_under65_risk_check")
            if p.chronic_condition is None: r.follow_up.append("chronic_condition")
        return r
    high = [d for d in ds if V.PCV20 in d.antigens or V.PCV21 in d.antigens]
    if high:
        r.status = UP_TO_DATE; r.step("pneumo_high_valency", date=high[-1].date); return r
    generic = [d for d in ds if d.name in ("Pneumokokken", "Pneumocoques")]
    if generic:
        r.status = INFO_MISSING; r.step("pneumo_type_unknown"); r.citations.append("pneumo_prior"); return r
    if not ds:
        r.status, r.next_due = CATCH_UP, ref; r.step("pneumo_none"); return r
    last = ds[-1]
    wait = add_months(last.date, 12)
    r.citations.append("pneumo_prior")
    kind = "pcv15" if V.PCV15 in last.antigens else "pcv13" if V.PCV13 in last.antigens else "ppsv23"
    r.status, r.next_due = CATCH_UP, max(ref, wait)
    r.step("pneumo_after_older", kind=kind, last=last.date, earliest=wait,
           options="PCV21" if kind == "pcv15" else "PCV20/PCV21")
    return r


def rule_meningococcal(doses, p: Person, ref: date) -> Result:
    """Adults in pharmacy scope (>= 16): ACWY (1 dose) + B (2 doses, >= 1 month apart) are a
    catch-up until the 20th birthday. Only doses given from age 11 count: the adolescent
    vaccination is independent of doses given as a small child. From 20: risk groups only."""
    r = Result("meningococcal", INFO_MISSING, citations=["men_teen", "men_catchup"])
    ds = _doses(doses, V.MEN); _found(r, ds)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    if age >= 20:
        if p.chronic_condition is False:
            r.status = NOT_INDICATED; r.citations = ["men_catchup"]; r.step("men_20_no_risk")
        else:
            r.status = INFO_MISSING; r.citations = ["men_catchup", "men_risk"]; r.step("men_20_risk_check")
            if p.chronic_condition is None: r.follow_up.append("chronic_condition")
        r.notes.append("men_risk_situations")
        return r
    deadline = add_years(p.birth_date, 20)
    since11 = [d for d in ds if d.date >= add_years(p.birth_date, 11)]
    acwy = [d for d in since11 if V.MEN_ACWY in d.antigens]
    menb = [d for d in since11 if V.MEN_B in d.antigens]
    spaced_menb = doses_at_minimum_interval(menb, 1)
    unknown = [d for d in since11 if V.MEN_ACWY not in d.antigens and V.MEN_B not in d.antigens]
    r.step("men_catchup_until", deadline=deadline, counted=len(since11), ignored_before_11=len(ds) - len(since11))
    if unknown:
        r.status = INFO_MISSING; r.step("men_serogroup_unknown", date=unknown[-1].date); return r
    todo, due = [], ref
    r.step("men_acwy", n=len(acwy), needed=1)
    if not acwy:
        todo.append("acwy")
    r.step("men_b", n=len(spaced_menb), needed=2)
    if len(spaced_menb) == 0:
        todo.append("b_dose1")
    elif len(spaced_menb) == 1:
        todo.append("b_dose2")
        due = max(ref, add_months(spaced_menb[0].date, 1))
        if len(menb) > len(spaced_menb):
            r.step("men_b_early_dose_not_counted", n=len(menb) - len(spaced_menb), due=due)
        r.step("men_b_dose2", prev=spaced_menb[0].date, due=due)
    if todo:
        r.status, r.next_due = CATCH_UP, due
        r.step("men_todo", todo=todo, deadline=deadline)
    else:
        r.status = UP_TO_DATE; r.step("men_complete")
    return r


def rule_rsv(doses, p: Person, ref: date) -> Result:
    """One single dose (no booster defined yet): all >= 75; 65-74 with high risk and 18-64 with
    very high risk (BAG Table 3 - the condition list differs per age, so a generic 'chronic
    condition' never decides alone). Pregnancy is a separate (maternal) recommendation."""
    r = Result("rsv", INFO_MISSING, citations=["rsv_adults", "rsv_okp"])
    ds = _doses(doses, V.RSV); _found(r, ds)
    age = age_on(p.birth_date, ref)
    r.step("age", age=age)
    r.notes.append("rsv_no_okp")
    if p.pregnant:
        r.notes.append("rsv_pregnancy"); r.citations.append("rsv_pregnancy")
    if ds:
        r.status = UP_TO_DATE; r.citations.append("rsv_timing")
        r.step("rsv_single_dose_done", date=ds[-1].date)
        r.notes.append("rsv_booster_not_defined")
        return r
    # preferably before / at the start of the RSV wave: from mid-October (season Oct-Mar)
    in_season = ref.month >= 10 or ref.month <= 3
    best = ref if in_season else date(ref.year, 10, 15)
    if age >= 75:
        r.status, r.next_due = CATCH_UP, best; r.citations.append("rsv_timing")
        r.step("rsv_75_plus", due=best)
    elif age < 18:
        r.status = NOT_INDICATED; r.step("rsv_under_18")
    elif p.chronic_condition is False:
        r.status = NOT_INDICATED; r.step("rsv_no_risk", group="65_74_high" if age >= 65 else "18_64_very_high")
    else:
        r.status = INFO_MISSING; r.citations.append("rsv_risk_table")
        r.step("rsv_risk_check", group="65_74_high" if age >= 65 else "18_64_very_high")
        if p.chronic_condition is None:
            r.follow_up.append("chronic_condition")
        else:
            r.notes.append("rsv_check_table3")
    return r


RULES = {"influenza": rule_influenza, "covid19": rule_covid, "tbe": rule_tbe,
         "zoster": rule_zoster, "dt": rule_dt, "pneumococcal": rule_pneumo,
         "meningococcal": rule_meningococcal, "rsv": rule_rsv}


def evaluate(doses: list[Dose], person: Person, ref: date | None = None) -> dict:
    ref = ref or date.today()
    age = age_on(person.birth_date, ref)
    if age < 16:
        return {"ref_date": ref.isoformat(), "age": age, "out_of_scope": "under_16",
                "results": [], "citations_used": ["scope_adults"]}
    results = [RULES[k](doses, person, ref).to_dict() for k in CORE]
    return {"ref_date": ref.isoformat(), "age": age, "out_of_scope": None, "results": results}
