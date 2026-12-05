"""Shared, short-lived collection queue for a single pharmacy process."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from ipaddress import ip_address
from secrets import compare_digest, token_hex
from statistics import median
from threading import Lock
from typing import Literal
from uuid import UUID
import os

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator

Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]
Kiosk = Literal["A", "B"]
Stage = Literal["waiting", "approved", "collected", "declined"]
MAX_QUEUE = 200
EXPIRATION = timedelta(hours=12)


def no_cache(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/kiosk", dependencies=[Depends(no_cache)])


class Registration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    vaccines: list[Vaccine] = Field(min_length=1, max_length=8)
    registration_key: UUID
    kiosk: Kiosk = "A"

    @field_validator("vaccines")
    @classmethod
    def distinct_vaccines(cls, value: list[Vaccine]) -> list[Vaccine]:
        return list(dict.fromkeys(value))


class TicketLookup(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticket: str = Field(pattern=r"^[0-9a-f]{32}$")


class TicketChange(TicketLookup):
    model_config = ConfigDict(extra="forbid")
    action: Literal["approve", "decline", "collect"]


@dataclass
class Ticket:
    token: str
    registration_key: UUID
    number: str
    vaccines: list[Vaccine]
    joined_at: datetime
    kiosk: Kiosk
    status: Stage = "waiting"
    reviewed_at: datetime | None = None
    approved_at: datetime | None = None
    collected_at: datetime | None = None

    def public(self) -> dict:
        return {
            "ticket": self.token,
            "number": self.number,
            "vaccines": self.vaccines,
            "joined_at": self.joined_at,
            "kiosk": self.kiosk,
            "status": self.status,
            "approved_at": self.approved_at,
            "collected_at": self.collected_at,
        }


lock = Lock()
tickets: dict[str, Ticket] = {}


def now() -> datetime:
    return datetime.now(timezone.utc)


def prune(at: datetime) -> None:
    for token in [token for token, ticket in tickets.items() if at - ticket.joined_at >= EXPIRATION]:
        del tickets[token]


def operator(request: Request, x_vv_operator_key: str | None = Header(default=None)) -> None:
    configured = os.environ.get("BOOKLET_KIOSK_OPERATOR_KEY")
    if configured:
        if x_vv_operator_key and compare_digest(
            configured.encode("utf-8"), x_vv_operator_key.encode("utf-8")
        ):
            return
        raise HTTPException(401, "Operator key required.")
    host = request.client.host if request.client else ""
    try:
        if ip_address(host).is_loopback:
            return
    except ValueError:
        pass
    raise HTTPException(403, "Staff access requires an operator key when used over the network.")


@router.post("/register", status_code=201)
def register(body: Registration) -> dict:
    with lock:
        joined_at = now()
        prune(joined_at)
        for ticket in tickets.values():
            if ticket.registration_key == body.registration_key:
                return ticket.public()
        if len(tickets) >= MAX_QUEUE:
            raise HTTPException(429, "Queue is full. Please speak to pharmacy staff.")
        numbers = {ticket.number for ticket in tickets.values()}
        number = token_hex(3).upper()
        while number in numbers:
            number = token_hex(3).upper()
        ticket = Ticket(token_hex(16), body.registration_key, number, body.vaccines, joined_at, body.kiosk)
        tickets[ticket.token] = ticket
        return ticket.public()


@router.post("/ticket")
def lookup(body: TicketLookup) -> dict:
    with lock:
        prune(now())
        ticket = tickets.get(body.ticket)
        if ticket is None:
            raise HTTPException(404, "Ticket expired or unavailable.")
        return ticket.public()


@router.get("/queue", dependencies=[Depends(operator)])
def queue() -> dict:
    with lock:
        at = now()
        prune(at)
        return {"now": at, "tickets": [ticket.public() for ticket in tickets.values()]}


@router.get("/insights", dependencies=[Depends(operator)])
def insights() -> dict:
    """Return operational aggregates without ticket numbers or vaccination records."""
    with lock:
        at = now()
        prune(at)
        counts = dict.fromkeys(("waiting", "approved", "collected", "declined"), 0)
        requested: dict[str, int] = {}
        by_kiosk = dict.fromkeys(("A", "B"), 0)
        review_minutes: list[float] = []
        collection_minutes: list[float] = []
        waits: list[float] = []
        for ticket in tickets.values():
            counts[ticket.status] += 1
            by_kiosk[ticket.kiosk] += 1
            for vaccine in ticket.vaccines:
                requested[vaccine] = requested.get(vaccine, 0) + 1
            if ticket.status == "waiting":
                waits.append((at - ticket.joined_at).total_seconds() / 60)
            if ticket.reviewed_at:
                review_minutes.append((ticket.reviewed_at - ticket.joined_at).total_seconds() / 60)
            if ticket.collected_at and ticket.approved_at:
                collection_minutes.append((ticket.collected_at - ticket.approved_at).total_seconds() / 60)
        return {
            "counts": counts,
            "requested": requested,
            "by_kiosk": by_kiosk,
            "oldest_wait": max(waits, default=None),
            "review_median": median(review_minutes) if review_minutes else None,
            "collection_median": median(collection_minutes) if collection_minutes else None,
        }


@router.patch("/queue", dependencies=[Depends(operator)])
def update(body: TicketChange) -> dict:
    with lock:
        at = now()
        prune(at)
        ticket = tickets.get(body.ticket)
        if ticket is None:
            raise HTTPException(404, "Ticket expired or unavailable.")
        previous, target = {
            "approve": ("waiting", "approved"),
            "decline": ("waiting", "declined"),
            "collect": ("approved", "collected"),
        }[body.action]
        if ticket.status == target:
            return ticket.public()
        if ticket.status != previous:
            raise HTTPException(409, "This ticket has already changed.")
        ticket.status = target
        if target in {"approved", "declined"}:
            ticket.reviewed_at = at
        if target == "approved":
            ticket.approved_at = at
        elif target == "collected":
            ticket.collected_at = at
        return ticket.public()
