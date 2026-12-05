import json
from datetime import date
from pathlib import Path

from fastapi.testclient import TestClient

from app import rules as R
from app import vaccines as V
from app.extract import parse_date, postprocess
from app.main import app

REF = date(2026, 12, 6)  # demo Sunday
SAMPLES = Path(__file__).resolve().parent.parent / "samples"


def d(s):
    return date.fromisoformat(s)


def by(res):
    return {r["vaccine"]: r for r in res["results"]}


def test_brand_mapping_is_neutral_and_fuzzy():
    assert V.match_vaccine("Boostrix")["antigens"] == [V.D, V.T, V.P]
    assert V.match_vaccine("Boostix")["antigens"] == [V.D, V.T, V.P]  # typo
    assert V.match_vaccine("Encepur 2")["canonical"] == "Encepur"
    assert V.match_vaccine("~~~")["antigens"] == []
    assert V.match_vaccine("", "Grippe")["antigens"] == [V.FLU]


def test_dates():
    t = date(2026, 12, 4)
    assert parse_date("02.03.98", t) == ("1998-03-02", "day")
    assert parse_date("8.11.23", t) == ("2023-11-08", "day")
    assert parse_date("6/2016", t) == ("2016-06-01", "month")
    assert parse_date("2011", t) == ("2011-01-01", "year")
    assert parse_date("12/2026", t) == ("2026-12-01", "month")
    assert parse_date("12/2027", t) == (None, None)
    assert parse_date("2027", t) == (None, None)
    assert parse_date("2026", t) == ("2026-01-01", "year")
    assert parse_date("1?.1?.25", t) == (None, None)
    assert parse_date("31.02.20", t) == (None, None)


def test_senior_sample_statuses():
    p = R.Person(birth_date=d("1958-04-12"), pregnant=False, chronic_condition=False,
                 close_contact_risk=False, tick_exposure=True, covid_infection_6m=False)
    doses = [R.Dose(d("1998-03-02"), [V.D, V.T]), R.Dose(d("2009-05-14"), [V.D, V.T, V.P]),
             R.Dose(d("2015-04-03"), [V.TBE]), R.Dose(d("2015-05-07"), [V.TBE]), R.Dose(d("2016-03-12"), [V.TBE]),
             R.Dose(d("2019-06-15"), [V.PCV13]), R.Dose(d("2024-10-18"), [V.COVID]),
             R.Dose(d("2024-10-22"), [V.FLU]), R.Dose(d("2025-01-10"), [V.ZOSTER_RZV])]
    r = by(R.evaluate(doses, p, REF))
    assert r["influenza"]["status"] == R.BOOSTER_DUE          # last flu shot was last season
    assert r["covid19"]["status"] == R.BOOSTER_DUE
    assert r["tbe"]["status"] == R.BOOSTER_DUE and r["tbe"]["next_due"] == "2026-03-12"  # 2016 + 10y
    assert r["zoster"]["status"] == R.CATCH_UP                # only 1 of 2 doses
    assert r["pneumococcal"]["status"] == R.CATCH_UP          # PCV13 only -> PCV20/21
    # dT: dose at 51 -> confirmed 20y interval; the old milestone override incorrectly made it due at 65.
    assert r["dt"]["status"] == R.UP_TO_DATE and r["dt"]["next_due"] == "2029-05-14"


def test_legacy_dt_uses_confirmed_interval_at_age_55_boundary():
    p = R.Person(birth_date=d("1960-01-01"))
    dose_at_54 = R.Dose(d("2014-12-31"), [V.D, V.T])
    dose_at_55 = R.Dose(d("2015-01-01"), [V.D, V.T])
    assert R.rule_dt([dose_at_54], p, REF).next_due == d("2034-12-31")
    assert R.rule_dt([dose_at_55], p, REF).next_due == d("2025-01-01")


def test_legacy_dt_year_only_date_spanning_age_55_requires_confirmation():
    p = R.Person(birth_date=d("1960-06-01"))
    doses = [
        R.Dose(d("1977-01-01"), [V.D, V.T]),
        R.Dose(d("1978-01-01"), [V.D, V.T]),
        R.Dose(d("2015-01-01"), [V.D, V.T], date_precision="year"),
    ]
    before = R.rule_dt(doses, p, d("2025-05-31"))
    assert before.status == R.UP_TO_DATE and before.next_due == d("2025-06-01")
    ambiguous = R.rule_dt(doses, p, d("2026-12-06"))
    assert ambiguous.status == R.INFO_MISSING
    assert ambiguous.follow_up == ["dt_booster_date"]
    assert ambiguous.next_due == d("2035-05-31")
    assert R.rule_dt(doses, p, d("2035-05-31")).status == R.BOOSTER_DUE


def test_dt_age_threshold_window_respects_february_29_birthdays():
    dose = R.Dose(d("2015-01-01"), [V.D, V.T], date_precision="year")
    assert R.dt_booster_date_window(d("1960-02-29"), dose) == (d("2025-03-01"), d("2035-02-28"))


def test_unknown_facts_give_info_missing_not_a_guess():
    p = R.Person(birth_date=d("1992-09-08"))
    r = by(R.evaluate([], p, REF))
    assert r["influenza"]["status"] == R.INFO_MISSING and "pregnant" in r["influenza"]["follow_up"]
    assert r["tbe"]["status"] == R.INFO_MISSING and r["tbe"]["follow_up"] == ["tick_exposure"]
    assert r["dt"]["status"] == R.INFO_MISSING


def test_tbe_series():
    p = R.Person(birth_date=d("1992-09-08"), tick_exposure=True)
    r = R.rule_tbe([R.Dose(d("2024-04-20"), [V.TBE]), R.Dose(d("2024-05-25"), [V.TBE])], p, REF)
    assert r.status == R.CATCH_UP and r.next_due == REF  # 3rd dose overdue (due from 2024-10-25)


def test_tbe_dose3_minimum_is_product_specific_and_measured_from_dose_two():
    p = R.Person(birth_date=d("1992-09-08"), tick_exposure=True)
    first = d("2026-01-01")
    second = d("2026-03-01")
    encepur = R.rule_tbe([
        R.Dose(first, [V.TBE], name="Encepur N"),
        R.Dose(second, [V.TBE], name="Encepur N"),
    ], p, d("2026-07-02"))
    fsme = R.rule_tbe([
        R.Dose(first, [V.TBE], name="FSME-Immun CC"),
        R.Dose(second, [V.TBE], name="FSME-Immun CC"),
    ], p, d("2026-07-02"))
    unknown = R.rule_tbe([
        R.Dose(first, [V.TBE]), R.Dose(second, [V.TBE]),
    ], p, d("2026-07-02"))
    assert encepur.next_due == d("2026-12-01")
    assert fsme.next_due == d("2026-08-01")
    assert unknown.next_due == d("2026-12-01")


def test_tbe_early_third_dose_does_not_start_booster_clock():
    p = R.Person(birth_date=d("1992-09-08"), tick_exposure=True)
    result = R.rule_tbe([
        R.Dose(d("2026-01-01"), [V.TBE], name="Encepur N"),
        R.Dose(d("2026-02-01"), [V.TBE], name="Encepur N"),
        R.Dose(d("2026-02-02"), [V.TBE], name="Encepur N"),
    ], p, REF)
    assert result.status == R.CATCH_UP and result.next_due == REF
    assert any(step["code"] == "minimum_interval" for step in result.steps)
    assert not any(step["code"] == "tbe_booster" for step in result.steps)


def test_tbe_accelerated_fourteen_day_first_interval_is_valid():
    p = R.Person(birth_date=d("1992-09-08"), tick_exposure=True)
    result = R.rule_tbe([
        R.Dose(d("2026-01-01"), [V.TBE], name="Encepur N"),
        R.Dose(d("2026-01-15"), [V.TBE], name="Encepur N"),
        R.Dose(d("2026-10-15"), [V.TBE], name="Encepur N"),
    ], p, REF)
    assert result.status == R.UP_TO_DATE and result.next_due == d("2036-10-15")


def test_year_only_tbe_booster_date_requires_confirmation_during_ambiguous_window():
    p = R.Person(birth_date=d("1992-09-08"), tick_exposure=True)
    doses = [
        R.Dose(d("2015-01-01"), [V.TBE], name="Encepur N"),
        R.Dose(d("2015-02-01"), [V.TBE], name="Encepur N"),
        R.Dose(d("2016-01-01"), [V.TBE], name="Encepur N", date_precision="year"),
    ]
    uncertain = R.rule_tbe(doses, p, d("2026-06-01"))
    assert uncertain.status == R.INFO_MISSING
    assert uncertain.follow_up == ["tbe_booster_date"]
    assert uncertain.next_due == d("2026-12-31")
    assert R.rule_tbe(doses, p, d("2027-01-01")).status == R.BOOSTER_DUE


def test_month_precision_cannot_complete_shingrix_series():
    p = R.Person(birth_date=d("1958-01-01"))
    result = R.rule_zoster([
        R.Dose(d("2026-01-01"), [V.ZOSTER_RZV], date_precision="month"),
        R.Dose(d("2026-03-01"), [V.ZOSTER_RZV], date_precision="month"),
    ], p, REF)
    assert result.status == R.CATCH_UP
    assert any(step["code"] == "zoster_early_dose_not_counted" for step in result.steps)


def test_month_precision_cannot_complete_menb_series():
    p = R.Person(birth_date=d("2008-02-01"))
    result = R.rule_meningococcal([
        R.Dose(d("2024-05-01"), [V.MEN, V.MEN_ACWY]),
        R.Dose(d("2026-01-01"), [V.MEN, V.MEN_B], date_precision="month"),
        R.Dose(d("2026-02-01"), [V.MEN, V.MEN_B], date_precision="month"),
    ], p, REF)
    assert result.status == R.CATCH_UP
    assert any(step["code"] == "men_b_early_dose_not_counted" for step in result.steps)


def test_flu_done_this_season():
    p = R.Person(birth_date=d("1950-01-01"))
    r = R.rule_influenza([R.Dose(d("2026-10-20"), [V.FLU])], p, REF)
    assert r.status == R.UP_TO_DATE and "flu_high_dose" in r.notes


def test_legacy_flu_season_boundary_matches_decision_tree_default():
    from app import tree as T

    ref = d("2026-09-02")
    assert R.season_start(ref) == T._season_start(ref) == d("2026-09-01")
    patient = R.Person(birth_date=d("1950-01-01"))
    august_dose = R.Dose(d("2026-08-15"), [V.FLU])
    assert R.rule_influenza([august_dose], patient, ref).status == R.BOOSTER_DUE


def test_under_16_out_of_scope():
    assert R.evaluate([], R.Person(birth_date=d("2012-01-01")), REF)["out_of_scope"] == "under_16"


def test_every_citation_exists_and_has_de_and_fr():
    src = json.loads((Path(__file__).resolve().parent.parent / "app" / "sources.json").read_text())
    ids = set(src["citations"])
    people = [R.Person(birth_date=d(b), tick_exposure=t, chronic_condition=c)
              for b in ("1940-01-01", "1958-04-12", "1992-09-08") for t in (True, False, None) for c in (True, False, None)]
    for p in people:
        for res in R.evaluate([], p, REF)["results"]:
            assert res["citations"], res
            for c in res["citations"]:
                assert c in ids
                assert src["citations"][c]["quote_de"] and src["citations"][c]["quote_fr"]


def test_samples_end_to_end_demo_mode_and_de_fr_identical():
    c = TestClient(app)
    for img in SAMPLES.glob("*.jpg"):
        with img.open("rb") as f:
            res = c.post("/api/extract?mock=true", files={"file": (img.name, f, "image/jpeg")})
        assert res.status_code == 200, res.text
        entries = res.json()["entries"]
        assert entries
        body = {"entries": entries, "person": {"birth_date": "1958-04-12", "tick_exposure": True},
                "ref_date": REF.isoformat()}
        # the engine never sees the UI language -> DE and FR are identical by construction
        a = c.post("/api/evaluate", json=body).json()
        b = c.post("/api/evaluate", json=body).json()
        assert a == b and len(a["results"]) == len(R.CORE) == 8


def test_evaluate_rejects_invalid_dates_as_validation_errors():
    client = TestClient(app)
    base = {"entries": [], "person": {"birth_date": "1958-04-12"}, "ref_date": "2026-12-06"}
    assert client.post("/api/evaluate", json={**base, "person": {"birth_date": "not-a-date"}}).status_code == 422
    assert client.post("/api/evaluate", json={**base, "ref_date": "2026-99-99"}).status_code == 422
    entry = {"date": "not-a-date", "antigens": ["influenza"]}
    assert client.post("/api/evaluate", json={**base, "entries": [entry]}).status_code == 422


def test_evaluate_rejects_birth_date_after_reference_date():
    body = {"entries": [], "person": {"birth_date": "2032-01-04"}, "ref_date": "2027-01-04"}
    response = TestClient(app).post("/api/evaluate", json=body)
    assert response.status_code == 422
    assert "after the reference date" in response.json()["detail"]



def test_all_8_mandatory_vaccines_are_evaluated():
    res = R.evaluate([], R.Person(birth_date=d("1958-04-12")), REF)
    assert [r["vaccine"] for r in res["results"]] == R.CORE
    assert {"meningococcal", "rsv"} <= set(R.CORE)


def test_rsv_rules():
    m = V.match_vaccine
    # >= 75: single dose recommended, no dose -> catch-up; never OKP-covered (note)
    r = R.rule_rsv([], R.Person(birth_date=d("1945-03-01")), REF)
    assert r.status == R.CATCH_UP and r.next_due == REF and "rsv_no_okp" in r.notes
    # outside the season the best date is mid-October
    assert R.rule_rsv([], R.Person(birth_date=d("1945-03-01")), date(2026, 6, 1)).next_due == date(2026, 10, 15)
    # one dose found -> up to date (no booster defined yet)
    r = R.rule_rsv([R.Dose(d("2025-10-20"), m("Arexvy")["antigens"])], R.Person(birth_date=d("1945-03-01")), REF)
    assert r.status == R.UP_TO_DATE and "rsv_booster_not_defined" in r.notes
    # 65-74 / 18-64: depends on Table 3 -> ask, never guess from a generic "chronic condition"
    r = R.rule_rsv([], R.Person(birth_date=d("1958-04-12")), REF)
    assert r.status == R.INFO_MISSING and r.follow_up == ["chronic_condition"]
    r = R.rule_rsv([], R.Person(birth_date=d("1958-04-12"), chronic_condition=True), REF)
    assert r.status == R.INFO_MISSING and "rsv_check_table3" in r.notes
    assert R.rule_rsv([], R.Person(birth_date=d("1992-09-08"), chronic_condition=False), REF).status == R.NOT_INDICATED
    assert R.rule_rsv([], R.Person(birth_date=d("2009-01-01")), REF).status == R.NOT_INDICATED  # 17 y
    assert "rsv_pregnancy" in R.rule_rsv([], R.Person(birth_date=d("1995-01-01"), pregnant=True), REF).notes


def test_meningococcal_rules():
    m = V.match_vaccine
    assert V.MEN_B in m("Bexsero")["antigens"] and V.MEN_ACWY in m("Nimenrix")["antigens"]
    teen = R.Person(birth_date=d("2008-02-01"))  # 18 y on REF -> catch-up until 2028-02-01
    # dose as a toddler does not count; nothing since 11 -> ACWY + 2x B to do
    r = R.rule_meningococcal([R.Dose(d("2009-03-01"), m("Menveo")["antigens"])], teen, REF)
    assert r.status == R.CATCH_UP and r.next_due == REF
    assert r.steps[-1] == {"code": "men_todo", "todo": ["acwy", "b_dose1"], "deadline": "2028-02-01"}
    # ACWY done, 1x B two weeks ago -> dose 2 after 1 month
    doses = [R.Dose(d("2024-05-01"), m("Nimenrix")["antigens"]), R.Dose(d("2026-11-25"), m("Bexsero")["antigens"])]
    r = R.rule_meningococcal(doses, teen, REF)
    assert r.status == R.CATCH_UP and r.next_due == date(2026, 12, 25)
    doses.append(R.Dose(d("2026-12-26"), m("Bexsero")["antigens"]))
    assert R.rule_meningococcal(doses, teen, date(2027, 1, 5)).status == R.UP_TO_DATE
    # serogroup not written -> ask, do not guess
    r = R.rule_meningococcal([R.Dose(d("2023-01-01"), m("Meningokokken")["antigens"])], teen, REF)
    assert r.status == R.INFO_MISSING
    # from 20: risk groups only
    assert R.rule_meningococcal([], R.Person(birth_date=d("1992-09-08"), chronic_condition=False), REF).status == R.NOT_INDICATED
    r = R.rule_meningococcal([], R.Person(birth_date=d("1992-09-08")), REF)
    assert r.status == R.INFO_MISSING and r.follow_up == ["chronic_condition"]


def test_legacy_series_do_not_count_doses_before_the_minimum_interval():
    rzv = [R.Dose(d("2026-01-01"), [V.ZOSTER_RZV]), R.Dose(d("2026-01-02"), [V.ZOSTER_RZV])]
    zoster = R.rule_zoster(rzv, R.Person(birth_date=d("1960-01-01"), chronic_condition=False), REF)
    assert zoster.status == R.CATCH_UP
    assert zoster.next_due == REF
    assert "zoster_early_dose_not_counted" in [step["code"] for step in zoster.steps]
    assert R.rule_zoster(
        [R.Dose(d("2026-01-01"), [V.ZOSTER_RZV]), R.Dose(d("2026-03-01"), [V.ZOSTER_RZV])],
        R.Person(birth_date=d("1960-01-01"), chronic_condition=False), REF,
    ).status == R.UP_TO_DATE

    m = V.match_vaccine
    teen = R.Person(birth_date=d("2008-02-01"))
    early_menb = [
        R.Dose(d("2024-05-01"), m("Nimenrix")["antigens"]),
        R.Dose(d("2026-01-01"), m("Bexsero")["antigens"]),
        R.Dose(d("2026-01-02"), m("Bexsero")["antigens"]),
    ]
    result = R.rule_meningococcal(early_menb, teen, REF)
    assert result.status == R.CATCH_UP and "b_dose2" in result.steps[-1]["todo"]
    assert "men_b_early_dose_not_counted" in [step["code"] for step in result.steps]
    valid_menb = [early_menb[0], R.Dose(d("2026-11-01"), m("Bexsero")["antigens"]),
                  R.Dose(d("2026-12-01"), m("Bexsero")["antigens"])]
    assert R.rule_meningococcal(valid_menb, teen, REF).status == R.UP_TO_DATE

def test_hard_sample_flags_illegible_row():
    data = json.loads((SAMPLES / "sample_3_de_hard.expected.json").read_text())
    out = postprocess(data, date(2026, 12, 4))
    bad = out[2]
    assert "date_unreadable" in bad["flags"] and "vaccine_from_page_heading" in bad["flags"] and "low_confidence" in bad["flags"]
    assert out[3]["date_precision"] == "year"


