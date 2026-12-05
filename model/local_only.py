"""Privacy checks shared by the Python model clients."""
from __future__ import annotations

import os
from ipaddress import ip_address
from urllib.parse import urlsplit


class LocalOnlyError(ValueError):
    pass


def is_local_url(url: str) -> bool:
    url = (url or "").strip()
    if "://" not in url:
        # Ollama's own OLLAMA_HOST format is a bare host[:port], e.g. 127.0.0.1:11434.
        url = "http://" + url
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
