"""POST /api/ask with a fake step1 (no Ollama, no chromadb) + the language-independent search query."""
import sys
import time
import types
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main

MODEL_DIR = str(Path(__file__).resolve().parent.parent / "model")
Q_DE = "Patient 55, Grippe und Gürtelrose heute im Kanton NE? Zusammen erlaubt? Bezahlt?"
Q_FR = "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de NE ? Ensemble ? Remboursé ?"


def fake_step1(monkeypatch, ask):
    mod = types.ModuleType("step1")
    mod.ask = ask
    monkeypatch.setitem(sys.modules, "step1", mod)


def test_ok_returns_result_with_string_keys_and_seconds(monkeypatch):
    fake_step1(monkeypatch, lambda q, c, lang=None: {"short_answer": "Ja", "points": [], "sources": {1: {"title": "t"}},
                                                     "canton": c, "language": lang})
    res = TestClient(main.app).post("/api/ask", json={"question": "Grippe?", "canton": "NE"})
    body = res.json()
    assert res.status_code == 200 and body["short_answer"] == "Ja"
    assert body["sources"] == {"1": {"title": "t"}} and "seconds" in body and body["canton"] == "NE"


def test_timeout_gives_unavailable(monkeypatch):
    monkeypatch.setenv("ASK_TIMEOUT", "0.2")
    fake_step1(monkeypatch, lambda q, c, lang=None: time.sleep(1))
    body = TestClient(main.app).post("/api/ask", json={"question": "Grippe?"}).json()
    assert body["unavailable"] is True and "timeout" in body["reason"]


def test_exception_gives_unavailable(monkeypatch):
    def boom(q, c, lang=None):
        raise RuntimeError("ollama down")
    fake_step1(monkeypatch, boom)
    res = TestClient(main.app).post("/api/ask", json={"question": "Grippe?"})
    assert res.status_code == 200 and res.json()["unavailable"] is True


def test_question_length_validated():
    c = TestClient(main.app)
    assert c.post("/api/ask", json={"question": ""}).status_code == 422
    assert c.post("/api/ask", json={"question": "x" * 1001}).status_code == 422


def test_search_query_is_language_independent():
    sys.path.insert(0, MODEL_DIR)
    step1 = pytest.importorskip("step1")  # needs pandas (cantons); not chromadb/ollama
    vaccines = lambda q: step1.cantons.find_vaccines(q)
    de, fr = step1.search_query(Q_DE, vaccines(Q_DE)), step1.search_query(Q_FR, vaccines(Q_FR))
    assert de == fr
    for part in ("Influenza", "Gürtelrose", "Apotheke erlaubt Kanton", "Kostenübernahme OKP",
                 "gleichzeitig Koadministration", "Alter Jahre"):
        assert part in de
    assert step1.search_query("Ist das bezahlt?", []) == "Ist das bezahlt?"


def test_ne_team_decision_line_in_canton_facts():
    sys.path.insert(0, MODEL_DIR)
    cantons = pytest.importorskip("cantons")
    facts = cantons.canton_facts("NE", ["Pneumococcal", "Meningococcal", "Influenza"])
    text = {f["text"] for f in facts}
    assert sum("Team decision (source conflict CC-01)" in t for t in text) == 1
    assert sum("Team decision (source conflict CC-02)" in t for t in text) == 1
    assert sum("Team decision" in t for t in text) == 2


# ---- rules first, model as fallback, in-memory cache, deep ----
@pytest.fixture
def fresh_cache():
    main._ask_cache.clear()
    yield
    main._ask_cache.clear()


def counting_step1(monkeypatch, result=None):
    calls = []

    def ask(q, c, lang=None):
        calls.append((q, lang))
        return result or {"short_answer": "Ja (Modell)", "points": [], "sources": {1: {"title": "t"}}, "canton": c}
    fake_step1(monkeypatch, ask)
    return calls


def test_rules_answer_comes_first_without_calling_the_model(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch)
    for q in (Q_DE, Q_FR):
        body = TestClient(main.app).post("/api/ask", json={"question": q}).json()
        assert body["mode"] == "rules" and body["points"] and body["seconds"] < 1
    assert calls == []


def test_falls_back_to_model_then_cache(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch)
    c = TestClient(main.app)
    q = "Welche Nebenwirkungen hat die Gürtelrose-Impfung?"
    first = c.post("/api/ask", json={"question": q}).json()
    assert first["mode"] == "llm" and first["sources"] == {"1": {"title": "t"}}
    again = c.post("/api/ask", json={"question": "  welche nebenwirkungen hat die gürtelrose-impfung  "}).json()
    assert again["mode"] == "cache" and again["short_answer"] == "Ja (Modell)" and calls == [(q, "German")]
    other_canton = c.post("/api/ask", json={"question": q, "canton": "ZH"}).json()
    assert other_canton["mode"] == "llm" and len(calls) == 2  # canton is part of the key


def test_deep_skips_rules_body_and_query(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch)
    c = TestClient(main.app)
    a = c.post("/api/ask", json={"question": Q_DE, "deep": True}).json()
    b = c.post("/api/ask?deep=true", json={"question": Q_DE}).json()
    assert a["mode"] == "llm" and b["mode"] == "cache" and len(calls) == 1
    assert c.post("/api/ask", json={"question": Q_DE}).json()["mode"] == "rules"  # normal ask is still instant


def test_failures_are_not_cached(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch, {"short_answer": "x", "points": [], "sources": {}, "warning": "model failed: Timeout"})
    c = TestClient(main.app)
    q = "Wie lange schützt die Gürtelrose-Impfung?"
    c.post("/api/ask", json={"question": q})
    assert c.post("/api/ask", json={"question": q}).json()["mode"] == "llm" and len(calls) == 2


def test_cache_is_bounded(monkeypatch, fresh_cache):
    counting_step1(monkeypatch)
    for i in range(main.ASK_CACHE_SIZE + 10):
        main._cache_put(("q%d" % i, "", "German"), {"short_answer": "x"})
    assert len(main._ask_cache) == main.ASK_CACHE_SIZE and ("q0", "", "German") not in main._ask_cache


def test_ui_language_is_used_for_model_and_cache(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch)
    c = TestClient(main.app)
    q = "ciao dosi, oggi voglio imparare?"
    first = c.post("/api/ask", json={"question": q, "lang": "en", "deep": True}).json()
    assert first["mode"] == "llm"
    assert calls == [(q, "English")]
    # Same question in another selected language must not reuse the English answer.
    second = c.post("/api/ask", json={"question": q, "lang": "it", "deep": True}).json()
    assert second["mode"] == "llm"
    assert calls == [(q, "English"), (q, "Italian")]


def test_italian_greeting_is_detected_as_italian():
    sys.path.insert(0, MODEL_DIR)
    step1 = pytest.importorskip("step1")
    assert step1.detect_language("ciao dosi, oggi voglio imparare?") == "Italian"


def test_api_explicit_language_overrides_detected_language(monkeypatch, fresh_cache):
    calls = counting_step1(monkeypatch)
    response = TestClient(main.app).post(
        "/api/ask", json={"question": "ciao dosi, oggi voglio imparare?", "lang": "en", "deep": True}
    )
    assert response.json()["mode"] == "llm"
    assert calls == [("ciao dosi, oggi voglio imparare?", "English")]
