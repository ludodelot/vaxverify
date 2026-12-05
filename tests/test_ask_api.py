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
    fake_step1(monkeypatch, lambda q, c: {"short_answer": "Ja", "points": [], "sources": {1: {"title": "t"}},
                                          "canton": c})
    res = TestClient(main.app).post("/api/ask", json={"question": "Grippe?", "canton": "NE"})
    body = res.json()
    assert res.status_code == 200 and body["short_answer"] == "Ja"
    assert body["sources"] == {"1": {"title": "t"}} and "seconds" in body and body["canton"] == "NE"


def test_timeout_gives_unavailable(monkeypatch):
    monkeypatch.setenv("ASK_TIMEOUT", "0.2")
    fake_step1(monkeypatch, lambda q, c: time.sleep(1))
    body = TestClient(main.app).post("/api/ask", json={"question": "Grippe?"}).json()
    assert body["unavailable"] is True and "timeout" in body["reason"]


def test_exception_gives_unavailable(monkeypatch):
    def boom(q, c):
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
