"""Staff-facing bridge to an administrator-configured deployment service."""
from __future__ import annotations

import os
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from .kiosk import has_active_requests, is_loopback, no_cache, operator

router = APIRouter(
    prefix="/api/kiosk/software-update",
    dependencies=[Depends(no_cache), Depends(operator)],
)


class ReleaseStatus(BaseModel):
    state: Literal["current", "available", "installing", "unconfigured"]
    installed: str = Field(default="", max_length=80)
    available: str = Field(default="", max_length=80)


class Installation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: str = Field(min_length=1, max_length=80)


def deployment() -> tuple[str, str] | None:
    base = os.environ.get("BOOKLET_UPDATE_SERVICE_URL", "").strip().rstrip("/")
    token = os.environ.get("BOOKLET_UPDATE_SERVICE_TOKEN", "").strip()
    if not base or not token:
        return None
    try:
        url = httpx.URL(base)
    except httpx.InvalidURL:
        raise HTTPException(503, "The software update service needs an HTTPS URL.") from None
    if url.scheme != "https" or not url.host or url.userinfo or url.query or url.fragment:
        raise HTTPException(503, "The software update service needs an HTTPS URL.")
    return base, token


def remote_status(base: str, token: str) -> ReleaseStatus:
    try:
        result = httpx.get(
            f"{base}/status", headers={"Authorization": f"Bearer {token}"}, timeout=4,
        )
        result.raise_for_status()
        release = ReleaseStatus.model_validate_json(result.content)
        if release.state == "available" and (not release.available or release.available == release.installed):
            raise ValueError("Invalid available version")
        return release
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Cannot reach the software update service.") from None


@router.get("")
def status() -> ReleaseStatus:
    config = deployment()
    return remote_status(*config) if config else ReleaseStatus(state="unconfigured")


@router.post("", status_code=202)
def install(body: Installation, request: Request) -> ReleaseStatus:
    if request.url.scheme != "https" and not is_loopback(request):
        raise HTTPException(403, "A secure connection is required for software updates.")
    config = deployment()
    if not config:
        raise HTTPException(503, "Software updates are managed by the system administrator.")
    if has_active_requests():
        raise HTTPException(409, "Finish the open requests before installing an update.")
    base, token = config
    release = remote_status(base, token)
    if release.state != "available" or release.available != body.version:
        raise HTTPException(409, "The available version changed. Check for updates again.")
    try:
        result = httpx.post(
            f"{base}/apply", headers={"Authorization": f"Bearer {token}"}, timeout=5,
            json={"version": body.version},
        )
        result.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, "Cannot confirm the software update. Check its status before retrying.") from None
    return ReleaseStatus(state="installing", installed=release.installed, available=release.available)
