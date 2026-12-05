import csv
import itertools
import json

from fastapi.testclient import TestClient

from app import analytics
from app.main import app

VACCINES = ("influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv")
OUTCOMES = ("GO", "CONFIRM", "DOCTOR", "ASK", "NOT_NOW", "green", "amber", "red")


def test_completed_check_aggregates_only_allowlisted_summary_fields(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    response = client.post("/api/analytics", json={
        "canton": "ZH", "mode": "counter",
        "results": [{"vaccine": "influenza", "outcome": "GO", "reason": "dose_this_season"}],
    })
    assert response.status_code == 201 and response.json() == {"recorded": 1}
    summary = json.loads((tmp_path / "analytics-summary.json").read_text())
    assert summary == {"version": 1, "pairs": [{"vaccine": "influenza", "outcome": "GO", "count": 1}]}
    assert not path.exists()
    assert client.get("/api/analytics").json() == {
        "total": 1, "by_vaccine": {"influenza": 1}, "by_outcome": {"GO": 1},
    }


def test_legacy_csv_is_migrated_without_being_modified(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=analytics.FIELDS)
        writer.writeheader()
        writer.writerows([
            {"date": "2026-12-01", "canton": "ZH", "mode": "counter", "vaccine": "influenza", "outcome": "GO", "reason": "due"},
            {"date": "2026-12-02", "canton": "BE", "mode": "kiosk", "vaccine": "influenza", "outcome": "amber", "reason": "age_check"},
            {"date": "2026-12-02", "canton": "BE", "mode": "kiosk", "vaccine": "rsv", "outcome": "red", "reason": "not_listed"},
        ])
    original = path.read_bytes()
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    assert client.get("/api/analytics").json() == {
        "total": 3, "by_vaccine": {"influenza": 2, "rsv": 1}, "by_outcome": {"GO": 1, "amber": 1, "red": 1},
    }
    summary_text = (tmp_path / "analytics-summary.json").read_text()
    assert "2026-12" not in summary_text and "ZH" not in summary_text and "age_check" not in summary_text
    assert path.read_bytes() == original
    assert client.post("/api/analytics", json={"canton": "ZH", "mode": "counter", "results": [
        {"vaccine": "influenza", "outcome": "GO", "reason": "dose_this_season"},
    ]}).status_code == 201
    assert client.get("/api/analytics").json()["total"] == 4
    assert path.read_bytes() == original


def test_analytics_rejects_personal_or_unrecognized_fields(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    base = {"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "age_unknown"},
    ]}
    assert client.post("/api/analytics", json={**base, "name": "Alice"}).status_code == 422
    assert client.post("/api/analytics", json={**base, "birth": "1957-03-14"}).status_code == 422
    assert client.post("/api/analytics", json={"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "alice_smith"},
    ]}).status_code == 422
    assert not path.exists() and not (tmp_path / "analytics-summary.json").exists()


def test_analytics_limits_writes_per_source_and_ignores_forwarded_ip(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    clock = [100.0]
    monkeypatch.setattr(analytics, "monotonic", lambda: clock[0])
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("192.0.2.10", 4000))
    payload = {"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "age_unknown"},
    ]}
    for _ in range(analytics.MAX_POSTS_PER_WINDOW):
        assert client.post("/api/analytics", json=payload).status_code == 201
    response = client.post("/api/analytics", json=payload, headers={"X-Forwarded-For": "198.51.100.99"})
    assert response.status_code == 429
    assert client.get("/api/analytics").json()["total"] == analytics.MAX_POSTS_PER_WINDOW
    clock[0] += analytics.RATE_WINDOW_SECONDS
    assert client.post("/api/analytics", json=payload).status_code == 201
    assert client.get("/api/analytics").json()["total"] == analytics.MAX_POSTS_PER_WINDOW + 1


def test_analytics_rejects_oversized_body_before_parsing(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    payload = json.dumps({"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "age_unknown"},
    ]})
    response = client.post("/api/analytics", content=payload + " " * analytics.MAX_ANALYTICS_BODY_BYTES,
                           headers={"Content-Type": "application/json"})
    assert response.status_code == 413
    assert not path.exists() and not (tmp_path / "analytics-summary.json").exists()


def test_analytics_storage_stays_bounded_across_all_valid_pairs(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    monkeypatch.setattr(analytics, "MAX_POSTS_PER_WINDOW", 1000)
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    for vaccine, outcome in itertools.product(VACCINES, OUTCOMES):
        response = client.post("/api/analytics", json={"canton": "ZH", "mode": "kiosk", "results": [
            {"vaccine": vaccine, "outcome": outcome, "reason": "age_unknown"},
        ]})
        assert response.status_code == 201
    repeated = {"canton": "ZH", "mode": "counter", "results": [
        {"vaccine": "influenza", "outcome": "GO", "reason": "dose_this_season"},
    ]}
    for _ in range(100):
        assert client.post("/api/analytics", json=repeated).status_code == 201
    summary_path = tmp_path / "analytics-summary.json"
    summary = json.loads(summary_path.read_text())
    assert len(summary["pairs"]) == len(VACCINES) * len(OUTCOMES)
    assert summary_path.stat().st_size < analytics.MAX_ANALYTICS_BODY_BYTES
    assert client.get("/api/analytics").json()["total"] == len(VACCINES) * len(OUTCOMES) + 100


def test_analytics_tallies_have_a_fixed_maximum(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    monkeypatch.setattr(analytics, "MAX_POSTS_PER_WINDOW", 100)
    monkeypatch.setattr(analytics, "MAX_AGGREGATE_COUNT", 3)
    analytics._rate_buckets.clear()
    client = TestClient(app, client=("127.0.0.1", 4000))
    payload = {"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "age_unknown"},
    ]}
    for _ in range(10):
        assert client.post("/api/analytics", json=payload).status_code == 201
    assert client.get("/api/analytics").json()["total"] == 3
    assert (tmp_path / "analytics-summary.json").stat().st_size < 1024
