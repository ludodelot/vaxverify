from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import kiosk
from app.main import app


@pytest.fixture
def local(monkeypatch):
    monkeypatch.setattr(kiosk, "tickets", {})
    monkeypatch.delenv("BOOKLET_KIOSK_OPERATOR_KEY", raising=False)
    monkeypatch.delenv("BOOKLET_KIOSK_ALLOWED_IPS", raising=False)
    kiosk.registration_rate.clear()
    return TestClient(app, client=("127.0.0.1", 4000))


def test_two_kiosks_share_queue_and_collection_receipts(local, monkeypatch):
    clock = datetime(2026, 12, 5, 8, tzinfo=timezone.utc)
    monkeypatch.setattr(kiosk, "now", lambda: clock)
    payload = {"vaccines": ["tbe", "dt", "tbe"], "kiosk": "B", "registration_key": uuid4().hex}
    assert local.get("/kiosk?station=B").status_code == 200
    first = local.post("/api/kiosk/register", json=payload)
    assert first.status_code == 201
    assert first.headers["cache-control"] == "no-store"
    b = first.json()
    assert b["vaccines"] == ["tbe", "dt"]
    assert b["kiosk"] == "B"
    assert local.post("/api/kiosk/register", json=payload).json() == b
    a = local.post("/api/kiosk/register", json={
        "vaccines": ["influenza"], "kiosk": "A", "registration_key": uuid4().hex,
    }).json()
    assert {item["number"] for item in local.get("/api/kiosk/queue").json()["tickets"]} == {a["number"], b["number"]}
    assert a["number"] != a["ticket"]
    assert a["status"] == "waiting"
    lookup = {"ticket": b["ticket"]}
    assert local.patch("/api/kiosk/queue", json={**lookup, "action": "collect"}).status_code == 409

    clock += timedelta(minutes=6)
    approve = {**lookup, "action": "approve"}
    approved = local.patch("/api/kiosk/queue", json=approve).json()
    assert approved["status"] == "approved"
    assert approved["approved_at"]
    assert local.patch("/api/kiosk/queue", json=approve).json() == approved
    assert local.post("/api/kiosk/ticket", json=lookup).json() == approved

    clock += timedelta(minutes=2)
    collected = local.patch("/api/kiosk/queue", json={**lookup, "action": "collect"}).json()
    assert collected["status"] == "collected"
    assert collected["collected_at"]
    metrics = local.get("/api/kiosk/insights").json()
    assert metrics == {
        "counts": {"waiting": 1, "approved": 0, "collected": 1, "declined": 0},
        "requested": {"influenza": 1, "tbe": 1, "dt": 1},
        "by_kiosk": {"A": 1, "B": 1},
        "oldest_wait": 8,
        "review_median": 6,
        "collection_median": 2,
    }

    clock += kiosk.EXPIRATION
    assert local.post("/api/kiosk/ticket", json=lookup).status_code == 404
    assert local.get("/api/kiosk/queue").json()["tickets"] == []


def test_resolved_tickets_do_not_block_new_active_registrations(local, monkeypatch):
    clock = datetime(2026, 12, 5, 8, tzinfo=timezone.utc)
    monkeypatch.setattr(kiosk, "now", lambda: clock)
    for _ in range(kiosk.MAX_QUEUE):
        entry = kiosk.register_ticket(kiosk.Registration(vaccines=["influenza"], registration_key=uuid4()))
        kiosk.update(kiosk.TicketChange(ticket=entry["ticket"], action="approve"))
        kiosk.update(kiosk.TicketChange(ticket=entry["ticket"], action="collect"))

    response = local.post("/api/kiosk/register", json={
        "vaccines": ["tbe"], "registration_key": uuid4().hex,
    })
    assert response.status_code == 201
    assert len(kiosk.tickets) <= kiosk.MAX_HISTORY + kiosk.MAX_QUEUE


def test_active_queue_limit_still_rejects_the_201st_open_ticket(local):
    for _ in range(kiosk.MAX_QUEUE):
        kiosk.register_ticket(kiosk.Registration(vaccines=["influenza"], registration_key=uuid4()))

    response = local.post("/api/kiosk/register", json={
        "vaccines": ["tbe"], "registration_key": uuid4().hex,
    })
    assert response.status_code == 429


def test_network_ticket_creation_requires_an_allowlisted_kiosk(local, monkeypatch):
    remote = TestClient(app, client=("192.0.2.4", 4000), base_url="https://testserver")
    payload = {"vaccines": ["tbe"], "registration_key": uuid4().hex}
    assert remote.post("/api/kiosk/register", json=payload).status_code == 403
    assert remote.post("/api/kiosk/prepare", json={**payload, "intake": {"answers": {}}}).status_code == 403
    assert kiosk.tickets == {}

    monkeypatch.setenv("BOOKLET_KIOSK_ALLOWED_IPS", "192.0.2.4")
    registered = remote.post("/api/kiosk/register", json=payload, headers={"X-Forwarded-For": "198.51.100.9"})
    assert registered.status_code == 201
    prepared_payload = {"vaccines": ["influenza"], "registration_key": uuid4().hex, "intake": {"answers": {}}}
    prepared = remote.post("/api/kiosk/prepare", json=prepared_payload)
    assert prepared.status_code == 201
    future_year_payload = {
        "vaccines": ["influenza"], "registration_key": uuid4().hex,
        "intake": {"birth_year": 2100, "answers": {}},
    }
    assert remote.post("/api/kiosk/prepare", json=future_year_payload).status_code == 422


def test_kiosk_registration_rate_limit_preserves_idempotent_retries(local, monkeypatch):
    monkeypatch.setenv("BOOKLET_KIOSK_ALLOWED_IPS", "192.0.2.0/24")
    monkeypatch.setattr(kiosk, "MAX_REGISTRATIONS_PER_WINDOW", 2)
    clock = [100.0]
    monkeypatch.setattr(kiosk, "monotonic", lambda: clock[0])
    remote = TestClient(app, client=("192.0.2.4", 4000))
    first = {"vaccines": ["tbe"], "registration_key": uuid4().hex}
    second = {"vaccines": ["influenza"], "registration_key": uuid4().hex}
    assert remote.post("/api/kiosk/register", json=first).status_code == 201
    second_response = remote.post("/api/kiosk/register", json=second)
    assert second_response.status_code == 201
    assert remote.post("/api/kiosk/register", json=second).json() == second_response.json()
    blocked = remote.post("/api/kiosk/register", json={
        "vaccines": ["covid19"], "registration_key": uuid4().hex,
    }, headers={"X-Forwarded-For": "203.0.113.20"})
    assert blocked.status_code == 429

    clock[0] += kiosk.REGISTRATION_WINDOW_SECONDS
    assert remote.post("/api/kiosk/register", json={
        "vaccines": ["covid19"], "registration_key": uuid4().hex,
    }).status_code == 201


def test_kiosk_register_rejects_oversized_body(local):
    remote = TestClient(app, client=("192.0.2.4", 4000))
    response = remote.post("/api/kiosk/register", content=" " * (kiosk.MAX_REGISTRATION_BODY + 1),
                           headers={"Content-Type": "application/json"})
    assert response.status_code == 413


def test_kiosk_operator_access_on_shared_network(local, monkeypatch):
    remote = TestClient(app, client=("192.0.2.4", 4000))
    secure_remote = TestClient(app, base_url="https://testserver", client=("192.0.2.4", 4000))
    assert remote.get("/api/kiosk/queue").status_code == 403
    assert remote.get("/api/kiosk/insights").status_code == 403
    monkeypatch.setenv("BOOKLET_KIOSK_OPERATOR_KEY", "fixture-key")
    assert local.get("/api/kiosk/queue").status_code == 401
    assert remote.get("/api/kiosk/insights", headers={"X-VV-Operator-Key": "wrong"}).status_code == 403
    headers = {"X-VV-Operator-Key": "fixture-key"}
    assert remote.get("/api/kiosk/queue", headers=headers).status_code == 403
    assert remote.get("/api/kiosk/insights", headers=headers).status_code == 403
    assert secure_remote.get("/api/kiosk/queue", headers={"X-VV-Operator-Key": "wrong"}).status_code == 401
    assert secure_remote.get("/api/kiosk/queue", headers=headers).status_code == 200
    assert secure_remote.get("/api/kiosk/insights", headers=headers).status_code == 200
    assert remote.post("/api/kiosk/register", json={
        "vaccines": ["tbe"], "kiosk": "A", "registration_key": uuid4().hex,
    }).status_code == 403


def test_optional_audio_is_unavailable_without_configuration(local, monkeypatch):
    from app import kiosk_audio

    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)
    monkeypatch.delenv("BOOKLET_KIOSK_VOICE_ID", raising=False)
    monkeypatch.setattr(
        kiosk_audio.httpx, "post", lambda *args, **kwargs: pytest.fail("Unexpected external request"),
    )
    assert local.get("/api/kiosk/audio/en/start").status_code == 503
    assert local.get("/api/kiosk/audio/en/patient-record").status_code == 422
    assert local.get("/api/kiosk/audio/xx/ticket").status_code == 422


def test_fixed_kiosk_audio_works_in_demo(local, monkeypatch):
    import httpx
    from app import kiosk_audio

    monkeypatch.setenv("BOOKLET_MOCK", "1")
    monkeypatch.setenv("ELEVENLABS_API_KEY", "fixture-key")
    monkeypatch.setenv("BOOKLET_KIOSK_VOICE_ID", "fixture-voice")
    requests = []

    def synthesize(url, **kwargs):
        requests.append((url, kwargs))
        return httpx.Response(200, headers={"content-type": "audio/mpeg"}, content=b"fixture-mp3",
                              request=httpx.Request("POST", url))

    kiosk_audio.synthesize.cache_clear()
    monkeypatch.setattr(kiosk_audio.httpx, "post", synthesize)
    response = local.get("/api/kiosk/audio/en/start")
    assert response.status_code == 200 and response.content == b"fixture-mp3"
    assert len(requests) == 1 and "Choose" in requests[0][1]["json"]["text"]
    kiosk_audio.synthesize.cache_clear()


def test_kiosk_audio_only_sends_localized_instructions_and_reuses_clip(local, monkeypatch):
    import httpx
    from app import kiosk_audio

    monkeypatch.setenv("ELEVENLABS_API_KEY", "fixture-key")
    monkeypatch.setenv("BOOKLET_KIOSK_VOICE_ID", "fixture-voice")
    requests = []

    def synthesize(url, *, params, headers, json, timeout):
        requests.append((url, headers, json))
        return httpx.Response(
            200, headers={"content-type": "audio/mpeg"}, content=b"fixture-mp3",
            request=httpx.Request("POST", url, params=params),
        )

    kiosk_audio.synthesize.cache_clear()
    monkeypatch.setattr(kiosk_audio.httpx, "post", synthesize)
    for _ in range(2):
        response = local.get("/api/kiosk/audio/fr/start?patient=example")
        assert response.status_code == 200
        assert response.content == b"fixture-mp3"
    assert len(requests) == 1
    url, headers, body = requests[0]
    assert url.host == "api.elevenlabs.io"
    assert url.path == "/v1/text-to-speech/fixture-voice"
    assert headers["xi-api-key"] == "fixture-key"
    assert body == {
        "text": "Sélectionnez les vaccins dont vous souhaitez parler. Continuer.",
        "model_id": "eleven_multilingual_v2",
    }
    kiosk_audio.synthesize.cache_clear()


def test_prepared_kiosk_intake_is_private_and_expires_separately(local, monkeypatch):
    clock = datetime(2026, 12, 5, 8, tzinfo=timezone.utc)
    monkeypatch.setattr(kiosk, "now", lambda: clock)
    payload = {
        "vaccines": ["influenza"], "kiosk": "B", "registration_key": uuid4().hex,
        "intake": {"birth": "1956-11-08", "answers": {"allergy": False, "prescription": True}},
    }
    response = local.post("/api/kiosk/prepare", json=payload)
    assert response.status_code == 201
    public = response.json()
    assert "intake" not in public and "has_photo" not in public
    assert local.post("/api/kiosk/prepare", json=payload).json() == public
    lookup = {"ticket": public["ticket"]}
    assert local.post("/api/kiosk/ticket", json=lookup).json() == public
    entry = local.get("/api/kiosk/queue").json()["tickets"][0]
    assert entry["has_details"] is True and "has_photo" not in entry
    assert "birth" not in entry and "photo" not in entry
    private = local.post("/api/kiosk/intake", json=lookup)
    assert private.status_code == 200
    assert private.headers["cache-control"] == "no-store"
    assert private.json() == {**payload["intake"], "birth_year": None}

    remote = TestClient(app, client=("192.0.2.4", 4000))
    assert remote.post("/api/kiosk/intake", json=lookup).status_code == 403
    assert remote.post("/api/kiosk/prepare", json=payload).status_code == 403
    clock += kiosk.INTAKE_EXPIRATION
    kiosk.purge_expired()
    assert local.post("/api/kiosk/intake", json=lookup).status_code == 404
    assert local.post("/api/kiosk/ticket", json=lookup).status_code == 200
    replay = local.post("/api/kiosk/prepare", json=payload)
    assert replay.status_code == 201 and replay.json() == public
    assert local.post("/api/kiosk/intake", json=lookup).status_code == 404


def test_prepared_kiosk_birth_year_alone_is_private_intake(local):
    payload = {
        "vaccines": ["influenza"], "registration_key": uuid4().hex,
        "intake": {"birth_year": 1957, "answers": {}},
    }
    ticket = local.post("/api/kiosk/prepare", json=payload)
    assert ticket.status_code == 201
    public = ticket.json()
    row = local.get("/api/kiosk/queue").json()["tickets"][0]
    assert row["has_details"] is True
    assert "birth_year" not in row and "birth" not in row
    assert "birth_year" not in public and "intake" not in public
    private = local.post("/api/kiosk/intake", json={"ticket": public["ticket"]}).json()
    assert private == {"birth": None, **payload["intake"]}


def test_dob_only_kiosk_request_reaches_counter_privately(local):
    payload = {
        "vaccines": ["influenza"], "registration_key": uuid4().hex,
        "intake": {"birth": "1957-03-14", "answers": {}},
    }
    response = local.post("/api/kiosk/prepare", json=payload)
    assert response.status_code == 201
    ticket = response.json()
    assert "birth" not in ticket and "intake" not in ticket
    queue_entry = local.get("/api/kiosk/queue").json()["tickets"][0]
    assert queue_entry["has_details"] is True
    assert "birth" not in queue_entry and "intake" not in queue_entry
    private = local.post("/api/kiosk/intake", json={"ticket": ticket["ticket"]})
    assert private.status_code == 200
    assert private.json()["birth"] == payload["intake"]["birth"]
    assert private.json()["answers"] == {} and private.json()["birth_year"] is None
    assert "1957-03-14" not in str(local.get("/api/kiosk/insights").json())


def test_prepared_kiosk_rejects_unexpected_fields_and_clears_closed_details(local):
    body = {"vaccines": ["influenza"], "registration_key": uuid4().hex}
    assert local.post("/api/kiosk/prepare", json={
        **body, "intake": {"birth": "2024-01-01", "answers": {"anything": True}},
    }).status_code == 422
    assert local.post("/api/kiosk/prepare", json={
        **body, "intake": {"photo": "example"},
    }).status_code == 422
    assert local.post("/api/kiosk/prepare", json={
        **body, "intake": {"birth": "1957-03-14", "birth_year": 1957},
    }).status_code == 422
    ticket = local.post("/api/kiosk/prepare", json={
        **body, "intake": {"answers": {"acute": True}},
    }).json()
    lookup = {"ticket": ticket["ticket"]}
    assert local.patch("/api/kiosk/queue", json={**lookup, "action": "decline"}).status_code == 200
    assert local.post("/api/kiosk/intake", json=lookup).status_code == 404


@pytest.mark.parametrize("actions", [["decline"], ["approve", "collect"]])
def test_prepared_kiosk_retry_does_not_restore_closed_private_intake(local, actions):
    payload = {
        "vaccines": ["influenza"], "registration_key": uuid4().hex,
        "intake": {"birth": "1957-03-14", "answers": {"acute": True}},
    }
    ticket = local.post("/api/kiosk/prepare", json=payload).json()
    lookup = {"ticket": ticket["ticket"]}

    for action in actions:
        response = local.patch("/api/kiosk/queue", json={**lookup, "action": action})
        assert response.status_code == 200
    assert local.post("/api/kiosk/intake", json=lookup).status_code == 404

    replay = local.post("/api/kiosk/prepare", json=payload)
    assert replay.status_code == 201
    assert replay.json()["ticket"] == ticket["ticket"]
    assert replay.json()["status"] == ("declined" if actions[-1] == "decline" else "collected")
    assert local.post("/api/kiosk/intake", json=lookup).status_code == 404


def test_managed_update_can_only_install_available_version_and_waits_for_queue(local, monkeypatch):
    import httpx
    from app import software_update

    monkeypatch.delenv("BOOKLET_UPDATE_SERVICE_URL", raising=False)
    monkeypatch.delenv("BOOKLET_UPDATE_SERVICE_TOKEN", raising=False)
    endpoint = "/api/kiosk/software-update"
    assert local.get(endpoint).json()["state"] == "unconfigured"
    monkeypatch.setenv("BOOKLET_UPDATE_SERVICE_URL", "https://fixture.invalid/releases")
    monkeypatch.setenv("BOOKLET_UPDATE_SERVICE_TOKEN", "fixture-update-key")
    installs = []

    def fake_status(url, *, headers, timeout):
        assert url == "https://fixture.invalid/releases/status"
        assert headers["Authorization"] == "Bearer fixture-update-key"
        return httpx.Response(
            200,
            json={"state": "available", "installed": "v1", "available": "v2"},
            request=httpx.Request("GET", url),
        )

    def fake_apply(url, *, headers, timeout, json):
        assert url == "https://fixture.invalid/releases/apply"
        installs.append(json)
        return httpx.Response(202, request=httpx.Request("POST", url))

    assert local.post("/api/kiosk/register", json={
        "vaccines": ["influenza"], "registration_key": uuid4().hex,
    }).status_code == 201
    monkeypatch.setattr(software_update.httpx, "get", fake_status)
    monkeypatch.setattr(software_update.httpx, "post", fake_apply)
    assert local.get(endpoint).json()["available"] == "v2"
    assert local.post(endpoint, json={"version": "v2"}).status_code == 409
    ticket = local.get("/api/kiosk/queue").json()["tickets"][0]
    local.patch("/api/kiosk/queue", json={"ticket": ticket["ticket"], "action": "decline"})
    assert local.post(endpoint, json={"version": "v9"}).status_code == 409
    assert installs == []
    assert local.post(endpoint, json={"version": "v2"}).json()["state"] == "installing"
    assert installs == [{"version": "v2"}]
