import httpx
import pytest
from fastapi.testclient import TestClient

from app import voice
from app.main import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(voice, "cache", voice.OrderedDict())
    monkeypatch.setattr(voice, "retry_after", 0.0)
    for name in ("ELEVENLABS_API_KEY", "BOOKLET_VOICE_ID", "BOOKLET_KIOSK_VOICE_ID"):
        monkeypatch.delenv(name, raising=False)
    return TestClient(app, client=("127.0.0.1", 4000))


def configure(monkeypatch, calls, fail=False):
    monkeypatch.setenv("ELEVENLABS_API_KEY", "fixture-key")
    monkeypatch.setenv("BOOKLET_VOICE_ID", "fixture-voice")

    def post(url, *, params, headers, json, timeout):
        calls.append((url, headers, json))
        request = httpx.Request("POST", url)
        if fail:
            raise httpx.ConnectError("down", request=request)
        return httpx.Response(200, headers={"content-type": "audio/mpeg"}, content=b"mp3", request=request)

    monkeypatch.setattr(voice.httpx, "post", post)


def phrase(lang):
    return next(text for language, text in voice.ALLOWED_PHRASES if language == lang)


def test_503_without_key_and_no_external_call(client, monkeypatch):
    monkeypatch.setattr(voice.httpx, "post", lambda *a, **k: pytest.fail("external call"))
    assert client.post("/api/voice", json={"text": phrase("de"), "lang": "de"}).status_code == 503


def test_approved_voice_works_in_demo_but_free_text_stays_blocked(client, monkeypatch):
    calls = []
    monkeypatch.setenv("BOOKLET_MOCK", "1")
    configure(monkeypatch, calls)
    approved = client.post("/api/voice", json={"text": phrase("de"), "lang": "de"})
    assert approved.status_code == 200
    rejected = client.post("/api/voice", json={"text": "My vaccination history", "lang": "en"})
    assert rejected.status_code == 422
    assert len(calls) == 1


def test_validation(client):
    for body in ({"text": "", "lang": "de"}, {"text": "   ", "lang": "de"},
                 {"text": "x" * 701, "lang": "de"}, {"text": "hi", "lang": "es"}, {"lang": "de"},
                 {"text": "one", "segments": [{"text": "one", "lang": "en"}], "lang": "en"},
                 {"segments": [{"text": "x" * 350, "lang": "en"},
                               {"text": "y" * 350, "lang": "en"}], "lang": "en"}):
        assert client.post("/api/voice", json=body).status_code == 422
    assert client.post("/api/voice", json={"text": "x" * 700, "lang": "xx"}).status_code == 422


def test_cache_single_call_and_headers(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    text = phrase("fr")
    for _ in range(3):
        r = client.post("/api/voice", json={"text": text, "lang": "fr"})
        assert r.status_code == 200 and r.content == b"mp3"
        assert r.headers["content-type"] == "audio/mpeg"
    assert len(calls) == 1
    url, headers, body = calls[0]
    assert url.host == "api.elevenlabs.io" and url.path == "/v1/text-to-speech/fixture-voice"
    assert headers["xi-api-key"] == "fixture-key"
    assert body == {"text": text, "model_id": "eleven_multilingual_v2"}
    client.post("/api/voice", json={"text": phrase("it"), "lang": "it"})
    assert len(calls) == 2


def test_falls_back_to_kiosk_voice_id(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    monkeypatch.delenv("BOOKLET_VOICE_ID")
    monkeypatch.setenv("BOOKLET_KIOSK_VOICE_ID", "kiosk-voice")
    assert client.post("/api/voice", json={"text": phrase("it"), "lang": "it"}).status_code == 200
    assert calls[0][0].path.endswith("/kiosk-voice")


def test_cooldown_after_failure(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls, fail=True)
    clock = [1000.0]
    monkeypatch.setattr(voice, "monotonic", lambda: clock[0])
    body = {"text": phrase("de"), "lang": "de"}
    assert client.post("/api/voice", json=body).status_code == 503
    assert client.post("/api/voice", json=body).status_code == 503
    assert len(calls) == 1
    clock[0] += 31
    assert client.post("/api/voice", json=body).status_code == 503
    assert len(calls) == 2


def test_lru_evicts_oldest(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    monkeypatch.setattr(voice, "CACHE_SIZE", 2)
    texts = [p for lang, p in voice.ALLOWED_PHRASES if lang == "en"][:3]
    for text in texts:
        client.post("/api/voice", json={"text": text, "lang": "en"})
    client.post("/api/voice", json={"text": texts[0], "lang": "en"})
    assert len(calls) == 4


def test_text_is_not_logged(client, monkeypatch, caplog):
    calls = []
    configure(monkeypatch, calls, fail=True)
    text = phrase("en")
    client.post("/api/voice", json={"text": text, "lang": "en"})
    assert text not in caplog.text


def test_only_exact_catalog_phrases_can_reach_elevenlabs(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    assert client.post("/api/voice", json={"text": phrase("en"), "lang": "en"}).status_code == 200
    denied = client.post("/api/voice", json={"text": "Please read my personal vaccination history", "lang": "en"})
    assert denied.status_code == 422
    assert len(calls) == 1


def test_catalogued_segments_are_synthesized_together_but_unapproved_segments_are_rejected(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    first, second = phrase("fr"), phrase("en")
    res = client.post("/api/voice", json={"segments": [
        {"text": first, "lang": "fr"}, {"text": second, "lang": "en"},
    ], "lang": "fr"})
    assert res.status_code == 200
    assert calls[0][2]["text"] == first + " " + second
    denied = client.post("/api/voice", json={"segments": [
        {"text": "private patient question", "lang": "en"},
    ], "lang": "en"})
    assert denied.status_code == 422
    assert len(calls) == 1


def test_phrase_catalog_is_required_and_ignores_whitespace_differences(client, monkeypatch):
    calls = []
    configure(monkeypatch, calls)
    text = phrase("fr")
    body = {"text": "  " + text.replace(" ", "  ") + "  ", "lang": "fr"}
    assert client.post("/api/voice", json=body).status_code == 200
    monkeypatch.setattr(voice, "ALLOWED_PHRASES", frozenset())
    assert client.post("/api/voice", json={"text": text, "lang": "fr"}).status_code == 422
