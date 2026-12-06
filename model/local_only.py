"""Privacy checks shared by the Python model clients."""
from __future__ import annotations

import os
from ipaddress import ip_address
from urllib.parse import urlsplit


class LocalOnlyError(ValueError):
    pass


def ollama_base_url(host: str | None = None) -> str:
    """Resolve the API URL from the app alias or Ollama's standard host setting."""
    target = (host or os.environ.get("OLLAMA_HOST_URL") or os.environ.get("OLLAMA_HOST")
              or "http://127.0.0.1:11434").strip()
    if "://" not in target:
        target = "http://" + target
    return target.rstrip("/")


def is_local_url(url: str) -> bool:
    if not (url or "").strip():
        return False
    url = ollama_base_url(url)
    try:
        host = (urlsplit(url).hostname or "").lower().rstrip(".")
    except ValueError:
        return False
    if host == "localhost":
        return True
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


def check_local_ollama(model: str, host: str | None = None) -> None:
    """Fail closed before any question or document is sent to Ollama."""
    target = host or os.environ.get("OLLAMA_HOST") or "http://127.0.0.1:11434"
    if not is_local_url(target):
        raise LocalOnlyError("OLLAMA_HOST must point to localhost or a loopback IP; nothing may leave the device.")
    if "cloud" in model.lower():
        raise LocalOnlyError(f"Model {model!r} looks like an Ollama cloud model; use a local one.")
