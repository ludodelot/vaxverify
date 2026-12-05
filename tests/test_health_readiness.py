import httpx

from app import main


def _response(url, status=200, payload=None):
    return httpx.Response(
        status,
        json=payload if payload is not None else {},
        request=httpx.Request("GET", url),
    )


def _configure_health(monkeypatch, tags_response):
    monkeypatch.setattr(main, "OLLAMA_HOST", "http://127.0.0.1:11434")
    monkeypatch.setattr(main, "JAVA_URL", "http://127.0.0.1:8080/api/booklet")
    monkeypatch.setattr(main, "check_local_ollama", lambda *args: None)
    monkeypatch.setattr(
        main.httpx,
        "get",
        lambda url, **kwargs: tags_response if url.endswith("/api/tags") else _response(url, 404),
    )


def test_health_rejects_json_errors_from_ollama(monkeypatch):
    _configure_health(monkeypatch, _response("http://127.0.0.1:11434/api/tags", 503, {"error": "starting"}))
    assert main.health()["ollama"] is False


def test_health_rejects_success_status_with_invalid_tags_payload(monkeypatch):
    _configure_health(monkeypatch, _response("http://127.0.0.1:11434/api/tags", payload={"error": "not ready"}))
    assert main.health()["ollama"] is False


def test_health_only_reports_rag_ready_when_index_is_usable(monkeypatch):
    tags = {"models": [{"name": "gemma4:12b"}, {"name": "bge-m3:latest"}]}
    _configure_health(monkeypatch, _response("http://127.0.0.1:11434/api/tags", payload=tags))
    monkeypatch.setattr(main, "_rag_index_ready", lambda: False)
    health = main.health()
    assert health["ollama"] is True
    assert health["rag"]["ready"] is False


def test_health_reports_rag_ready_for_a_queryable_index(monkeypatch):
    tags = {"models": [{"name": "gemma4:12b"}, {"name": "bge-m3:latest"}]}
    _configure_health(monkeypatch, _response("http://127.0.0.1:11434/api/tags", payload=tags))
    monkeypatch.setattr(main, "_rag_index_ready", lambda: True)
    assert main.health()["rag"]["ready"] is True
