"""Decision tree: the show-calculation cases and the layer order from docs/decision-tree.md."""
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app import tree as T
from app import vaccines as V
from app.main import app
from app.rules import Dose

REF = date(2026, 12, 5)
d = date.fromisoformat


def facts(birth="1960-01-01", canton="ZH", **kw):
    """Everything answered 'no' unless the test says otherwise."""
    base = dict.fromkeys(["pregnant", "immunodeficiency", "autoimmune", "fever_today", "severe_vaccine_allergy",
                          "case_contact", "wound_today", "tick_exposure", "care_contact",
                          "infant_contact_under_6m", "travel_or_occupational", "active_shingles", "covid_infection"], False)
    base["risk"] = dict.fromkeys(T.CORE, False)
    return T.Facts(birth_date=d(birth), canton=canton, **{**base, **kw})


def dose(when, *antigens, **kw):
    return Dose(d(when), list(antigens), **kw)


def run(doses=(), p=None, ref=REF):
    return {r["vaccine"]: r for r in T.evaluate(list(doses), p or facts(), ref)["results"]}


def dt3(last, **kw):
    return [dose("1977-01-01", V.D, V.T), dose("1978-01-01", V.D, V.T), dose(last, V.D, V.T, **kw)]


def test_b1_tbe_booster_due():
    ds = [dose("2015-04-01", V.TBE), dose("2015-05-01", V.TBE), dose("2016-02-01", V.TBE)]
    r = run(ds, facts("1992-01-01"))["tbe"]
    assert r["outcome"] == "GO" and r["layers"]["medical"]["next_due"] == "2026-02-01"


def test_tbe_dose_three_too_early_does_not_complete_primary_series():
    ds = [
        dose("2026-01-01", V.TBE, name="Encepur N"),
        dose("2026-02-01", V.TBE, name="Encepur N"),
        dose("2026-02-02", V.TBE, name="Encepur N"),
    ]
    result = run(ds, facts("1992-01-01", tick_exposure=True))["tbe"]
    assert result["layers"]["medical"]["status"] == "catch_up"
    assert result["layers"]["medical"]["reason"] == "dose_3"
    assert result["layers"]["medical"]["next_due"] == "2026-11-01"


def test_tbe_accelerated_fourteen_day_first_interval_is_valid():
    ds = [
        dose("2026-01-01", V.TBE, name="Encepur N"),
        dose("2026-01-15", V.TBE, name="Encepur N"),
        dose("2026-10-15", V.TBE, name="Encepur N"),
    ]
    result = run(ds, facts("1992-01-01", tick_exposure=True))["tbe"]
    assert result["layers"]["medical"]["status"] == "up_to_date"
    assert result["layers"]["medical"]["reason"] == "booster_10y"
    assert result["layers"]["medical"]["next_due"] == "2036-10-15"


def test_year_only_tbe_booster_date_requires_confirmation_during_ambiguous_window():
    ds = [
        dose("2015-01-01", V.TBE, name="Encepur N"),
        dose("2015-02-01", V.TBE, name="Encepur N"),
        dose("2016-01-01", V.TBE, name="Encepur N", date_precision="year"),
    ]
    uncertain = run(ds, facts("1992-01-01", tick_exposure=True), d("2026-06-01"))["tbe"]
    assert uncertain["outcome"] == "CONFIRM"
    assert uncertain["reason"] == "tbe_booster_date_imprecise"
    assert uncertain["layers"]["medical"]["status"] == "up_to_date"
    assert uncertain["layers"]["medical"]["next_due"] == "2026-12-31"
    due = run(ds, facts("1992-01-01", tick_exposure=True), d("2027-01-01"))["tbe"]
    assert due["outcome"] == "GO" and due["layers"]["medical"]["status"] == "due_now"


def test_b2_copied_dt_entry_needs_confirmation():
    ds = dt3("2004-09-07")
    ds[0].documented = False
    r = run(ds, facts("1959-01-01", "NE"))["dt"]
    assert r["outcome"] == "CONFIRM" and r["layers"]["medical"]["next_due"] == "2024-09-07"


def test_b2_shingles_due_soon_and_covid_due():
    r = run([dose("2026-10-15", V.ZOSTER_RZV), dose("2025-11-03", V.COVID)], facts("1959-01-01", "NE"))
    assert r["zoster"]["outcome"] == "NOT_NOW" and r["zoster"]["layers"]["medical"]["next_due"] == "2026-12-15"
    assert r["covid19"]["outcome"] == "CONFIRM" and r["covid19"]["reason"] == "Q7_NE_health_scope"


def test_zoster_doses_below_minimum_spacing_do_not_clear_series():
    too_close = run([dose("2026-01-01", V.ZOSTER_RZV), dose("2026-01-02", V.ZOSTER_RZV)])
    assert too_close["zoster"]["outcome"] == "CONFIRM"
    assert too_close["zoster"]["reason"] == "minimum_interval"
    assert too_close["zoster"]["layers"]["medical"]["confirm"] == ["minimum_interval"]

    spaced = run([dose("2026-01-01", V.ZOSTER_RZV), dose("2026-03-01", V.ZOSTER_RZV)])
    assert spaced["zoster"]["outcome"] == "GO"
    assert spaced["zoster"]["layers"]["medical"]["status"] == "up_to_date"

    immune = run([dose("2026-01-01", V.ZOSTER_RZV), dose("2026-02-01", V.ZOSTER_RZV)],
                 facts(immunodeficiency=True))
    assert immune["zoster"]["outcome"] == "DOCTOR"


def test_month_only_dates_do_not_prove_shingrix_or_menb_minimum_spacing():
    zoster = run([
        dose("2026-01-01", V.ZOSTER_RZV, date_precision="month"),
        dose("2026-03-01", V.ZOSTER_RZV, date_precision="month"),
    ])["zoster"]
    assert zoster["layers"]["medical"]["status"] == "catch_up"
    assert zoster["layers"]["medical"]["reason"] == "minimum_interval"
    assert "minimum_interval" in zoster["layers"]["medical"]["confirm"]

    menb = run([
        dose("2024-05-01", V.MEN, V.MEN_ACWY),
        dose("2026-01-01", V.MEN, V.MEN_B, date_precision="month"),
        dose("2026-02-01", V.MEN, V.MEN_B, date_precision="month"),
    ], facts("2008-02-01"))["meningococcal"]
    assert menb["layers"]["medical"]["status"] == "catch_up"
    assert menb["layers"]["medical"]["reason"] == "minimum_interval"
    assert "minimum_interval" in menb["layers"]["medical"]["confirm"]


def test_menb_doses_below_one_month_do_not_clear_adolescent_series():
    acwy = dose("2024-05-01", V.MEN, V.MEN_ACWY)
    early = run([acwy, dose("2026-01-01", V.MEN, V.MEN_B), dose("2026-01-02", V.MEN, V.MEN_B)], facts("2008-02-01"))
    assert early["meningococcal"]["outcome"] == "CONFIRM"
    assert early["meningococcal"]["reason"] == "minimum_interval"

    spaced = run([acwy, dose("2026-11-01", V.MEN, V.MEN_B), dose("2026-12-01", V.MEN, V.MEN_B)], facts("2008-02-01"))
    assert spaced["meningococcal"]["outcome"] == "GO"
    assert spaced["meningococcal"]["layers"]["medical"]["status"] == "up_to_date"


def test_b3_pneumo_after_ppv23():
    r = run([dose("2013-10-09", V.PPSV23)], facts("1948-01-01", "BE"))["pneumococcal"]
    assert r["outcome"] == "GO" and r["layers"]["medical"]["reason"] == "after_ppv23"


def test_mixed_pneumococcal_history_uses_latest_dose_and_requires_confirmation():
    ds = [dose("2024-06-01", V.PCV13), dose("2025-07-01", V.PPSV23)]
    senior = run(ds, facts("1950-01-01", "BE"), d("2026-06-15"))["pneumococcal"]
    assert senior["outcome"] == "CONFIRM"
    assert senior["reason"] == "mixed_pneumococcal_history"
    assert senior["layers"]["medical"]["next_due"] == "2026-07-01"
    assert senior["action_due"] is False

    risk = run(ds, facts("1980-01-01", "BE", risk={**dict.fromkeys(T.CORE, False), "pneumococcal": True}),
               d("2026-06-15"))["pneumococcal"]
    assert risk["outcome"] == "CONFIRM"
    assert risk["reason"] == "mixed_pneumococcal_history"
    assert risk["layers"]["medical"]["next_due"] == "2026-07-01"
    assert risk["action_due"] is False

    body = {
        "entries": [
            {"date": "2024-06-01", "antigens": [V.PCV13]},
            {"date": "2025-07-01", "antigens": [V.PPSV23]},
        ],
        "person": {"birth_date": "1950-01-01", "canton": "BE", "pregnant": False,
                   "immunodeficiency": False, "autoimmune": False, "fever_today": False,
                   "severe_vaccine_allergy": False, "case_contact": False, "risk": {"pneumococcal": False}},
        "ref_date": "2026-06-15",
    }
    response = TestClient(app).post("/api/decision", json=body)
    assert response.status_code == 200
    api_result = next(item for item in response.json()["results"] if item["vaccine"] == "pneumococcal")
    assert api_result["outcome"] == senior["outcome"]
    assert api_result["layers"]["medical"]["next_due"] == senior["layers"]["medical"]["next_due"]


def test_q1_default_is_20_years():
    assert run(dt3("2010-06-01"))["dt"]["layers"]["medical"]["next_due"] == "2030-06-01"


def test_q1_ruling_dt_booster_by_age_at_last_dose():
    # team ruling 05.12.2026: last dose at 25-54 -> +20 y, at 55-64 -> +10 y, 65+ -> +10 y
    born = "1960-01-01"
    assert run(dt3("2010-06-01"), facts(born))["dt"]["layers"]["medical"]["next_due"] == "2030-06-01"  # 50 -> 70
    assert run(dt3("2016-06-01"), facts(born))["dt"]["layers"]["medical"]["next_due"] == "2026-06-01"  # 56 -> 66
    assert run(dt3("2014-12-31"), facts(born))["dt"]["layers"]["medical"]["next_due"] == "2034-12-31"  # 54 -> +20
    assert run(dt3("2026-01-02"), facts(born))["dt"]["layers"]["medical"]["next_due"] == "2036-01-02"  # 66 -> +10


def test_year_only_dt_dose_spanning_age_55_requires_confirmation():
    doses = dt3("2015-01-01", date_precision="year")
    patient = facts("1960-06-01")

    before_earliest_due = run(doses, patient, d("2025-05-31"))["dt"]
    assert before_earliest_due["outcome"] == "NOT_NOW"
    assert before_earliest_due["reason"] == "booster_from_last_dose"
    assert before_earliest_due["layers"]["medical"]["next_due"] == "2025-06-01"

    ambiguous = run(doses, patient, d("2026-12-06"))["dt"]
    assert ambiguous["outcome"] == "CONFIRM"
    assert ambiguous["reason"] == "dt_booster_date_imprecise"
    assert ambiguous["action_due"] is False
    assert ambiguous["layers"]["medical"]["next_due"] == "2035-05-31"

    after_latest_due = run(doses, patient, d("2035-05-31"))["dt"]
    assert after_latest_due["outcome"] == "GO"
    assert after_latest_due["action_due"] is True


def test_resolved_q1_is_not_left_in_the_open_question_list():
    assert "Q1" not in T.CONFIG["open_questions"]


def test_q11_ruling_pneumococcal_kidney_stage():
    adult = dict(risk={**dict.fromkeys(T.CORE, False), "pneumococcal": None})
    asked = run([], facts("1980-01-01", **adult))["pneumococcal"]
    assert asked["outcome"] == "ASK" and asked["ask"] == ["risk.pneumococcal", "kidney_stage"]
    no_risk = dict(risk=dict.fromkeys(T.CORE, False))
    assert run([], facts("1980-01-01", **no_risk))["pneumococcal"]["ask"] == ["kidney_stage"]
    assert run([], facts("1980-01-01", kidney_stage="none", **no_risk))["pneumococcal"]["outcome"] == "NOT_NOW"
    s3 = run([], facts("1980-01-01", kidney_stage="3", **no_risk))["pneumococcal"]
    assert s3["outcome"] == "CONFIRM" and s3["reason"] == "Q11_kidney_stage_3" and s3["layers"]["insurance"]["cover"] == "okp"
    s4 = run([], facts("1980-01-01", kidney_stage="4", **no_risk))["pneumococcal"]
    assert s4["outcome"] == "GO" and s4["action_due"] and s4["layers"]["insurance"]["cover"] == "okp"
    # not asked from 65: age alone is the indication
    assert run([], facts("1950-01-01", **no_risk))["pneumococcal"]["outcome"] == "GO"


def test_pneumococcal_extra_dose_65_paid_only_for_2023_2025_dose():
    old = run([dose("2020-03-01", V.PCV13)], facts("1950-01-01"))["pneumococcal"]
    assert old["outcome"] == "GO" and old["layers"]["insurance"]["cover"] == "self_pay"
    recent = run([dose("2024-03-01", V.PCV13)], facts("1950-01-01"))["pneumococcal"]
    assert recent["outcome"] == "GO" and recent["layers"]["insurance"]["cover"] == "okp"


def test_wound_and_case_contact_are_separate():
    wound = run(dt3("2020-01-01"), facts(wound_today=True))
    assert wound["dt"]["outcome"] == "CONFIRM" and wound["dt"]["reason"] == "G6b" and wound["influenza"]["outcome"] != "DOCTOR"
    contact = run(dt3("2020-01-01"), facts(case_contact=True))
    assert all(r["outcome"] == "DOCTOR" for vaccine, r in contact.items() if vaccine != "dt")
    assert contact["dt"]["outcome"] != "DOCTOR"
    both = run(dt3("2020-01-01"), facts(case_contact=True, wound_today=True))["dt"]
    assert both["outcome"] == "CONFIRM" and both["reason"] == "G6b"


@pytest.mark.parametrize("gate", ["pregnant", "immunodeficiency", "severe_vaccine_allergy", "case_contact"])
def test_doctor_gates_cover_all_vaccines(gate):
    results = run(p=facts(**{gate: True}))
    if gate == "case_contact":
        assert all(r["outcome"] == "DOCTOR" for vaccine, r in results.items() if vaccine != "dt")
        assert results["dt"]["reason"] != "G6a"
    else:
        assert {r["outcome"] for r in results.values()} == {"DOCTOR"}


def test_gate_doctor_beats_wound():
    assert run(dt3("2000-01-01"), facts(pregnant=True, wound_today=True))["dt"]["outcome"] == "DOCTOR"


def test_issue_19_wound_ruling_is_recorded_as_resolved():
    gates = {gate["id"]: gate for gate in T.CONFIG["gates"]}
    assert "dt" not in gates["G6a"]["applies"]
    assert gates["G6b"]["then"] == "CONFIRM"
    assert "minor wound" in gates["G6b"]["ruling"]
    assert "Q5" not in T.CONFIG["open_questions"]


def test_wound_asks_for_confirmation_even_if_up_to_date():
    r = run(dt3("2020-01-01"), facts(wound_today=True))["dt"]
    assert r["outcome"] == "CONFIRM" and r["action_due"]


def test_autoimmune_depends_on_canton():
    assert run(p=facts(autoimmune=True, canton="SG"))["influenza"]["outcome"] == "DOCTOR"
    assert run(p=facts(autoimmune=True, canton="BE"))["influenza"]["outcome"] == "CONFIRM"


def test_fever_postpones_and_no_record_refers_history_vaccines():
    assert run(p=facts(fever_today=True))["influenza"]["outcome"] == "NOT_NOW"
    r = run(p=facts(record="none"))
    assert r["dt"]["outcome"] == "DOCTOR" and r["influenza"]["outcome"] == "GO"


def test_unanswered_facts_never_give_go():
    r = run(p=T.Facts(birth_date=d("1950-01-01"), canton="ZH"))
    assert "GO" not in {x["outcome"] for x in r.values()}


def test_canton_layer():
    assert "Q3" not in T.CONFIG["open_questions"]
    assert "Q11" not in T.CONFIG["open_questions"]
    assert run(p=facts(canton="AG"))["pneumococcal"]["reason"] == "not_listed"
    ne = run(p=facts(canton="NE"))
    assert ne["pneumococcal"]["layers"]["canton"]["status"] == "allowed"
    assert ne["pneumococcal"]["layers"]["canton"]["reason"] is None
    assert ne["meningococcal"]["layers"]["canton"]["reason"] == "pharmasuisse_followed"
    assert "Team decision to follow it" in ne["meningococcal"]["layers"]["canton"]["note"]
    assert ne["pneumococcal"]["outcome"] == "GO"
    assert run(p=facts("1962-01-01", "NE"))["zoster"]["reason"] == "below_cantonal_age"
    assert run(p=facts(canton="VD"))["zoster"]["reason"] == "follow_up_only"
    assert run([dose("2026-01-01", V.ZOSTER_RZV)], facts(canton="VD"))["zoster"]["layers"]["canton"]["outcome"] != "DOCTOR"


def test_ne_age_65_zoster_waits_for_threshold_confirmation():
    age_65 = run(p=facts("1961-12-05", "NE"))["zoster"]
    age_66 = run(p=facts("1960-12-04", "NE"))["zoster"]
    assert age_65["outcome"] == "CONFIRM" and age_65["reason"] == "Q4_NE_zoster_age_65"
    assert age_66["outcome"] == "GO"


def test_ne_risk_groups_do_not_automatically_clear_pharmacy_scope():
    risk = dict.fromkeys(T.CORE, False)
    risk["influenza"] = True
    flu = run(p=facts("1980-01-01", "NE", risk=risk))["influenza"]
    older_flu = run(p=facts("1961-12-05", "NE"))["influenza"]
    assert flu["outcome"] == "CONFIRM" and flu["reason"] == "Q7_NE_health_scope"
    assert older_flu["outcome"] == "CONFIRM" and older_flu["reason"] == "Q7_NE_health_scope"

    risk["rsv"] = True
    rsv = run(p=facts("1950-01-01", "NE", risk=risk))["rsv"]
    assert rsv["outcome"] == "DOCTOR" and rsv["reason"] == "not_listed"


def test_prescription_branch():
    p = facts(canton="ZH", pregnant=True, prescription_for="influenza")
    assert run(p=p)["influenza"]["outcome"] == "GO"
    p = facts(canton="BE", pregnant=True, prescription_for="influenza")
    assert run(p=p)["influenza"]["outcome"] == "CONFIRM"
    p = facts(canton="AG", prescription_for="pneumococcal")
    assert run(p=p)["pneumococcal"]["outcome"] == "DOCTOR"


def test_under_16_and_banner():
    out = T.evaluate([], facts("2015-01-01"), REF)
    assert out["out_of_scope"] == "under_16" and not out["results"] and out["insurance_banner"]
    assert T.evaluate([], facts(), date(2027, 1, 1))["insurance_banner"] is None


def test_every_canton_and_age_evaluates():
    for canton in T.CONDITIONS:
        for birth in ("2008-01-01", "1990-01-01", "1958-01-01", "1940-01-01"):
            assert len(run(p=facts(birth, canton))) == 8


def test_api():
    c = TestClient(app)
    body = {"entries": [], "person": {"birth_date": "1950-01-01", "canton": "zh"}, "ref_date": "2026-12-05"}
    r = c.post("/api/decision", json=body)
    assert r.status_code == 200 and len(r.json()["results"]) == 8
    for bad in ({"canton": "XX"}, {"pregnent": False}, {"birth_date": "nope"}):
        assert c.post("/api/decision", json={**body, "person": {**body["person"], **bad}}).status_code == 422


def test_api_defaults_to_configured_reference_date_when_omitted():
    body = {"entries": [], "person": {"birth_date": "1961-12-20", "canton": "ZH"}}
    response = TestClient(app).post("/api/decision", json=body)
    assert response.status_code == 200
    assert response.json()["ref_date"] == T.CONFIG["reference_date"]
    assert response.json()["age"] == 65
    pneumo = next(result for result in response.json()["results"] if result["vaccine"] == "pneumococcal")
    assert pneumo["layers"]["medical"]["status"] == "due_now"


def test_api_rejects_birth_date_after_reference_date():
    body = {"entries": [], "person": {"birth_date": "2032-01-04", "canton": "ZH"},
            "ref_date": "2027-01-04"}
    response = TestClient(app).post("/api/decision", json=body)
    assert response.status_code == 422
    assert "after the reference date" in response.json()["detail"]


def test_every_rule_id_exists_in_the_rule_sheet():
    bundle = (T.DATA.parents[1] / "static/vv/data/team-data.js").read_text(encoding="utf-8")
    ids = {i for by in T.RULES_BY_REASON.values() for v in by.values() for i in v}
    ids |= {i for m in (T.GATE_RULES, T.OKP_RULES) for v in m.values() for i in v}
    ids |= {"GEN-02", "CAN-02", "CAN-03", "CAN-04", "CAN-05"}
    assert not [i for i in sorted(ids) if f'"id": "{i}"' not in bundle and f'"id":"{i}"' not in bundle]


def test_results_cite_their_rules():
    r = run([dose("2013-10-09", V.PPSV23)], facts("1948-01-01", "BE"))["pneumococcal"]
    assert {"PN-03", "GEN-02", "PN-05"} <= set(r["rules"])


JAN = date(2027, 1, 4)


def test_default_date_is_january_2027_without_banner():
    out = T.evaluate([], facts())
    assert out["ref_date"] == "2027-01-04" and out["insurance_banner"] is None


def cover(v, doses=(), p=None):
    return run(doses, p, JAN)[v]["layers"]["insurance"]["cover"]


def test_2027_insurance_rules():
    assert cover("influenza") == "okp"
    assert cover("rsv", p=facts("1945-01-01")) == "self_pay"
    assert cover("dt") == "doctor_order"                                    # basic catch-up
    assert cover("influenza", p=facts(case_contact=True)) == "doctor_order"
    assert cover("tbe", p=facts(record="none")) == "doctor_order"
    assert cover("meningococcal", p=facts(travel_or_occupational=True)) == "self_pay"
    assert cover("pneumococcal", [dose("2019-06-15", V.PCV13)]) == "self_pay"   # before the SC-06 window
    assert cover("pneumococcal", [dose("2024-06-15", V.PCV13)]) == "okp"


def test_flu_season_across_new_year():
    assert run([dose("2026-10-20", V.FLU)], ref=JAN)["influenza"]["layers"]["medical"]["next_due"] == "2027-10-15"
    assert run([dose("2025-10-20", V.FLU)], ref=JAN)["influenza"]["outcome"] == "GO"


def test_intake_basic_dt_answer_refers():
    assert run(dt3("2020-01-01"), facts(basic_dt_needed=True), JAN)["dt"]["outcome"] == "DOCTOR"


def test_tbe_dose3_uses_product_specific_minimum_from_dose_two():
    first, second = "2026-01-01", "2026-03-01"
    encepur = run([
        dose(first, V.TBE, name="Encepur N"), dose(second, V.TBE, name="Encepur N"),
    ], facts("1990-01-01", tick_exposure=True), d("2026-11-30"))["tbe"]
    assert encepur["layers"]["medical"]["next_due"] == "2026-12-01"
    assert encepur["outcome"] == "NOT_NOW" and not encepur["action_due"]

    fsme = run([
        dose(first, V.TBE, name="FSME-Immun CC"), dose(second, V.TBE, name="FSME-Immun CC"),
    ], facts("1990-01-01", tick_exposure=True), d("2026-07-31"))["tbe"]
    assert fsme["layers"]["medical"]["next_due"] == "2026-08-01"
    assert fsme["outcome"] == "NOT_NOW" and not fsme["action_due"]

    unknown = run([
        dose(first, V.TBE), dose(second, V.TBE),
    ], facts("1990-01-01", tick_exposure=True), d("2026-07-31"))["tbe"]
    assert unknown["layers"]["medical"]["next_due"] == "2026-12-01"
    assert unknown["outcome"] == "CONFIRM" and unknown["reason"] == "tbe_product_unclear"
    assert not unknown["action_due"]

# ---- QA regressions: stated risk facts override the standard age (HZ-05) and G2 names RSV in pregnancy ----
def test_zoster_immunodeficiency_at_55_is_an_indication_not_under_65():
    r = run(p=facts(birth="1971-06-01", immunodeficiency=True))["zoster"]
    assert r["outcome"] == "DOCTOR" and r["reason"] == "G3"
    assert r["layers"]["medical"]["reason"] == "immunodeficiency"   # was "under_65" (= not indicated)
    assert "HZ-05" in r["rules"] and "HZ-01" not in r["rules"]
    assert r["layers"]["insurance"]["cover"] == "doctor_order"      # HZ-06: OKP pays the risk group, on a doctor's order


def test_zoster_without_immunodeficiency_at_55_stays_not_indicated():
    r = run(p=facts(birth="1971-06-01"))["zoster"]
    assert r["layers"]["medical"]["reason"] == "under_65"


def test_rsv_in_pregnancy_names_weeks_32_36_instead_of_asking_risk():
    r = run(p=facts(birth="1996-06-01", pregnant=True))["rsv"]
    assert r["outcome"] == "DOCTOR" and r["reason"] == "G2"
    assert r["layers"]["medical"]["reason"] == "pregnancy_32_36"    # was info_missing / ask risk.rsv
    assert "RSV-04" in r["rules"]
    assert r["layers"]["insurance"]["cover"] == "doctor_order"      # RSV-04: paid in weeks 32-36, ordered by a doctor
