"""Pre-ticket check: red only when certain, amber for anything the pharmacist decides, green otherwise."""
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app import kiosk
from app.kiosk_check import check
from app.main import app

CLEAR = dict.fromkeys(("immuno", "pregnant", "postexp", "allergy", "acute", "autoimmune", "wound", "basic_dt", "active_shingles"), False)


def run(vaccines, canton="ZH", birth_year=1985, answers=None, has_booklet=True):
    out = check(vaccines, canton=canton, birth_year=birth_year, answers={**CLEAR, **(answers or {})}, has_booklet=has_booklet)
    return {r["vaccine"]: r for r in out["results"]}


def test_everything_fine_is_green():
    result = run(["influenza", "covid19", "dt", "tbe"])
    assert {r["color"] for r in result.values()} == {"green"}


def test_under_16_is_red_for_every_vaccine():
    result = run(["influenza", "dt", "tbe"], birth_year=2012)  # 2027 - 2012 = 15 at most
    assert {r["color"] for r in result.values()} == {"red"}
    assert all(r["reasons"] == ["under_16"] for r in result.values())


def test_birth_year_that_may_be_16_is_amber_not_red():
    result = run(["influenza"], birth_year=2011)  # 15 or 16 depending on the birthday
    assert result["influenza"]["color"] == "amber" and result["influenza"]["reasons"] == ["age_check"]


def test_vaccine_not_listed_in_canton_is_red():
    assert run(["rsv"], canton="AG")["rsv"] == {"vaccine": "rsv", "color": "red", "reasons": ["not_listed"]}
    assert run(["influenza"], canton="AG")["influenza"]["color"] == "green"


def test_cantonal_minimum_age_is_red():
    zoster = run(["zoster"], canton="NE", birth_year=1990)["zoster"]  # NE: zoster from 65
    assert zoster["color"] == "red" and zoster["reasons"] == ["below_cantonal_age"]
    assert run(["zoster"], canton="NE", birth_year=1950)["zoster"]["color"] == "green"


@pytest.mark.parametrize("key", ["immuno", "pregnant", "postexp", "allergy", "acute", "autoimmune"])
def test_safety_yes_or_unsure_is_amber_never_red(key):
    for value in (True, None):
        result = run(["influenza", "covid19"], answers={key: value})
        assert {r["color"] for r in result.values()} == {"amber"}
        assert any(reason.startswith(key) for reason in result["influenza"]["reasons"])


def test_wound_only_matters_for_dt_and_shingles_only_for_zoster():
    result = run(["dt", "influenza"], answers={"wound": True})
    assert result["dt"]["color"] == "amber" and result["influenza"]["color"] == "green"
    result = run(["zoster", "influenza"], birth_year=1950, answers={"active_shingles": True})
    assert result["zoster"]["color"] == "amber" and result["influenza"]["color"] == "green"


def test_post_exposure_contact_does_not_flag_dt_but_wound_still_does():
    result = run(["dt"], answers={"postexp": True, "wound": False})["dt"]
    assert result["color"] == "green"
    result = run(["dt"], answers={"postexp": True, "wound": True})["dt"]
    assert result["color"] == "amber" and result["reasons"] == ["wound"]


def test_no_booklet_makes_dose_dependent_vaccines_amber_but_not_flu():
    result = run(["dt", "tbe", "influenza", "covid19"], has_booklet=False)
    assert result["dt"] == {"vaccine": "dt", "color": "amber", "reasons": ["no_booklet"]}
    assert result["tbe"]["color"] == "amber"
    assert result["influenza"]["color"] == result["covid19"]["color"] == "green"


def test_missing_answer_is_amber_and_skipped_age_stays_green_with_note():
    out = check(["influenza"], canton="ZH", birth_year=None, answers={}, has_booklet=None)
    assert out["results"][0]["color"] == "amber"
    result = run(["influenza"], birth_year=None)["influenza"]
    assert result["color"] == "green" and result["notes"] == ["age_unknown"]


def test_unknown_canton_falls_back_to_zh_and_mixed_result():
    out = check(["influenza", "dt"], canton="xx", birth_year=1985, answers={**CLEAR, "wound": True}, has_booklet=True)
    assert out["canton"] == "ZH"
    assert [r["color"] for r in out["results"]] == ["green", "amber"]


@pytest.fixture
def local(monkeypatch):
    monkeypatch.setattr(kiosk, "tickets", {})
    return TestClient(app, client=("127.0.0.1", 50000))


def test_endpoint_stores_nothing_and_needs_https_for_health_answers(local):
    body = {"vaccines": ["influenza", "rsv"], "canton": "AG", "birth_year": 1985, "answers": {"pregnant": True, "immuno": False}, "has_booklet": True}
    response = local.post("/api/kiosk/check", json=body)
    assert response.status_code == 200
    colors = {r["vaccine"]: r["color"] for r in response.json()["results"]}
    assert colors == {"influenza": "amber", "rsv": "red"}
    assert kiosk.tickets == {}
    assert response.headers["cache-control"] == "no-store"
    remote = TestClient(app, client=("203.0.113.9", 50000))
    assert remote.post("/api/kiosk/check", json=body).status_code == 403
    assert remote.post("/api/kiosk/check", json={"vaccines": ["rsv"], "canton": "AG"}).status_code == 200
    remote_http = TestClient(app, client=("203.0.113.9", 50000), base_url="http://testserver")
    booklet_only = {"vaccines": ["influenza"], "has_booklet": False}
    assert remote_http.post("/api/kiosk/check", json=booklet_only).status_code == 403
    degraded = remote_http.post("/api/kiosk/check", json={"vaccines": ["tbe"], "answers": {}})
    assert degraded.status_code == 200
    assert degraded.json()["results"][0]["color"] == "amber"
    assert "booklet_unknown" in degraded.json()["results"][0]["reasons"]
    remote_https = TestClient(app, client=("203.0.113.9", 50000), base_url="https://testserver")
    assert remote_https.post("/api/kiosk/check", json=booklet_only).status_code == 200
    assert local.post("/api/kiosk/check", json={**body, "name": "x"}).status_code == 422


def test_public_kiosk_json_routes_reject_oversized_request_bodies(local):
    remote = TestClient(app, client=("203.0.113.9", 50000), base_url="https://testserver")
    oversized = " " * (kiosk.MAX_REGISTRATION_BODY + 1)
    headers = {"Content-Type": "application/json"}
    assert remote.post("/api/kiosk/check", content=oversized, headers=headers).status_code == 413
    assert remote.post("/api/kiosk/ticket", content=oversized, headers=headers).status_code == 413


def test_shingles_question_flags_only_when_it_was_asked():
    asked = {k: v for k, v in CLEAR.items() if k != "active_shingles"}
    out = check(["zoster"], canton="ZH", birth_year=1950, answers=asked, has_booklet=True)
    assert out["results"][0]["color"] == "green"
    out = check(["zoster"], canton="ZH", birth_year=1950, answers={**asked, "active_shingles": None}, has_booklet=True)
    assert out["results"][0]["color"] == "amber"


def test_exact_birth_date_checks_age_on_reference_day():
    before_birthday = check(["influenza"], canton="ZH", birth_date=date(2011, 1, 5),
                            answers=CLEAR, has_booklet=True)
    on_birthday = check(["influenza"], canton="ZH", birth_date=date(2011, 1, 4),
                        answers=CLEAR, has_booklet=True)
    assert before_birthday["results"][0]["color"] == "red"
    assert before_birthday["results"][0]["reasons"] == ["under_16"]
    assert on_birthday["results"][0]["color"] == "green"


def test_check_endpoint_accepts_private_exact_date_and_rejects_invalid_dob(local):
    body = {"vaccines": ["influenza"], "birth": "2011-01-05", "answers": CLEAR, "has_booklet": True}
    response = local.post("/api/kiosk/check", json=body)
    assert response.status_code == 200
    assert response.json()["results"][0]["reasons"] == ["under_16"]
    assert kiosk.tickets == {}
    remote = TestClient(app, client=("203.0.113.9", 50000))
    assert remote.post("/api/kiosk/check", json=body).status_code == 403
    assert local.post("/api/kiosk/check", json={**body, "birth_year": 2011}).status_code == 422
    assert local.post("/api/kiosk/check", json={**body, "birth": "2027-01-05"}).status_code == 422
    assert local.post("/api/kiosk/check", json={"vaccines": ["influenza"], "birth_year": 2100}).status_code == 422
