import os
import subprocess
import sys

import pytest
from fastapi.testclient import TestClient

from app import main
from model.local_only import LocalOnlyError, check_local_ollama, is_local_url, ollama_base_url


@pytest.mark.parametrize("url", [
    "http://localhost:11434",
    "http://127.0.0.1:11434",
    "http://[::1]:11434",
    "127.0.0.1:11434",
    "localhost:11434",
    "localhost",
    "[::1]:11434",
])
def test_local_ollama_hosts_are_allowed(url):
    assert is_local_url(url)
    check_local_ollama("gemma4:12b", url)


@pytest.mark.parametrize("url", [
    "https://ollama.example/api",
    "http://127.0.0.1.evil.example:11434",
    "http://[invalid",
    "ollama.example:11434",
    "127.0.0.1.evil.example:11434",
])
def test_nonlocal_or_invalid_ollama_hosts_are_rejected(url):
    assert not is_local_url(url)
    with pytest.raises(LocalOnlyError, match="OLLAMA_HOST"):
        check_local_ollama("gemma4:12b", url)


def test_bare_ollama_host_env_value_is_accepted(monkeypatch):
    # Ollama documents OLLAMA_HOST as host[:port]; the Windows installer sets it that way.
    monkeypatch.setenv("OLLAMA_HOST", "127.0.0.1:11434")
    check_local_ollama("gemma4:12b")


def test_ollama_url_prefers_explicit_alias_then_standard_host(monkeypatch):
    monkeypatch.setenv("OLLAMA_HOST", "127.0.0.1:11435")
    monkeypatch.delenv("OLLAMA_HOST_URL", raising=False)
    assert ollama_base_url() == "http://127.0.0.1:11435"
    monkeypatch.setenv("OLLAMA_HOST_URL", "localhost:11436/")
    assert ollama_base_url() == "http://localhost:11436"


def test_main_and_ollama_client_share_the_configured_host():
    env = os.environ.copy()
    env.pop("OLLAMA_HOST_URL", None)
    env["OLLAMA_HOST"] = "127.0.0.1:11435"
    subprocess.run(
        [sys.executable, "-c", (
            "import ollama; from app import main; "
            "assert main.OLLAMA_HOST == 'http://127.0.0.1:11435'; "
            "assert str(ollama.Client()._client.base_url).rstrip('/') == main.OLLAMA_HOST"
        )],
        check=True,
        env=env,
        capture_output=True,
        text=True,
    )


def test_cloud_model_is_rejected_even_on_loopback():
    with pytest.raises(LocalOnlyError, match="cloud model"):
        check_local_ollama("gemma4-cloud", "http://127.0.0.1:11434")


def test_health_never_probes_nonlocal_ollama_hosts(monkeypatch):
    monkeypatch.setattr(main, "OLLAMA_HOST", "https://ollama.example")
    monkeypatch.setattr(main, "JAVA_URL", "https://java.example/api/booklet")
    monkeypatch.setattr(main.httpx, "get", lambda *a, **kw: pytest.fail("unexpected network probe"))
    assert main.health()["ollama"] is False


@pytest.mark.parametrize(("setting", "value", "message"), [
    ("OLLAMA_HOST", "https://ollama.example", "OLLAMA_HOST must point to localhost"),
    ("STEP1_MODEL", "gemma4-cloud", "cloud model"),
])
def test_deep_question_is_not_sent_to_remote_ollama(monkeypatch, setting, value, message):
    monkeypatch.setenv(setting, value)
    res = TestClient(main.app).post(
        "/api/ask", json={"question": "Explain the schedule for influenza", "deep": True}
    )
    assert res.status_code == 200
    assert res.json()["unavailable"] is True
    assert message in res.json()["reason"]


def test_rag_embedding_refuses_remote_ollama(monkeypatch):
    import rag

    monkeypatch.setenv("OLLAMA_HOST", "https://ollama.example")
    monkeypatch.setattr(rag.ollama, "embed", lambda **kw: pytest.fail("unexpected remote request"))
    with pytest.raises(ValueError, match="OLLAMA_HOST"):
        rag.embed(["private question"])
