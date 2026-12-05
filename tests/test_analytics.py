import csv

from fastapi.testclient import TestClient

from app import analytics
from app.main import app


def test_completed_check_csv_contains_only_allowlisted_summary_fields(tmp_path, monkeypatch):
    path = tmp_path / "analytics.csv"
    monkeypatch.setattr(analytics, "DATA_FILE", path)
    client = TestClient(app)
    response = client.post("/api/analytics", json={
        "canton": "ZH", "mode": "counter",
        "results": [{"vaccine": "influenza", "outcome": "GO", "reason": "dose_this_season"}],
    })
    assert response.status_code == 201
    with path.open(encoding="utf-8", newline="") as stream:
        reader = csv.DictReader(stream)
        assert reader.fieldnames == ["date", "canton", "mode", "vaccine", "outcome", "reason"]
        row = next(reader)
    assert row["date"]
    assert row["canton"] == "ZH"
    assert row["mode"] == "counter"
    assert row["vaccine"] == "influenza"
    assert "birth" not in path.read_text() and "name" not in path.read_text()
    assert client.get("/api/analytics").json() == {
        "total": 1, "by_vaccine": {"influenza": 1}, "by_outcome": {"GO": 1},
    }


def test_analytics_rejects_personal_or_unrecognized_fields(tmp_path, monkeypatch):
    monkeypatch.setattr(analytics, "DATA_FILE", tmp_path / "analytics.csv")
    client = TestClient(app)
    base = {"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "age_unknown"},
    ]}
    assert client.post("/api/analytics", json={**base, "name": "Alice"}).status_code == 422
    assert client.post("/api/analytics", json={**base, "birth": "1957-03-14"}).status_code == 422
    assert client.post("/api/analytics", json={"canton": "ZH", "mode": "kiosk", "results": [
        {"vaccine": "influenza", "outcome": "green", "reason": "alice_smith"},
    ]}).status_code == 422
    assert not (tmp_path / "analytics.csv").exists()
