"""Shared, short-lived collection queue for a single pharmacy process."""
from __future__ import annotations

import os
from collections import OrderedDict
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from ipaddress import ip_address, ip_network
from secrets import compare_digest, token_hex
from statistics import median
from zoneinfo import ZoneInfo
from threading import Lock
from time import monotonic
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, ValidationError, field_validator, model_validator
from starlette.concurrency import run_in_threadpool

from . import kiosk_check

Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]
Kiosk = Literal["A", "B"]
Stage = Literal["waiting", "approved", "collected", "declined"]
MAX_QUEUE = 200
MAX_HISTORY = 200
EXPIRATION = timedelta(hours=12)
INTAKE_EXPIRATION = timedelta(minutes=30)
MAX_INTAKE_BODY = 4096
MAX_REGISTRATION_BODY = 4096
REGISTRATION_WINDOW_SECONDS = 60.0
MAX_REGISTRATIONS_PER_WINDOW = 30
MAX_REGISTRATION_RATE_BUCKETS = 1024
Question = Literal[
    "immuno", "pregnant", "basic_dt", "wound", "postexp", "allergy", "acute",
    "chronic_condition", "close_contact_risk", "tick_exposure", "covid_infection_6m", "prescription",
    # per-vaccine questions from the decision tree (static/vv/features/tree-questions.js)
    "autoimmune", "infant_contact", "risk_influenza", "care_contact", "risk_covid19", "covid_infection",
    "active_shingles", "risk_pneumococcal", "risk_meningococcal", "travel", "risk_rsv",
]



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


class Intake(BaseModel):
    model_config = ConfigDict(extra="forbid")
    birth: date | None = None
    birth_year: int | None = Field(default=None, ge=1900)
    answers: dict[Question, StrictBool | None] = Field(default_factory=dict)

    @model_validator(mode="after")
    def one_birth_value(self) -> "Intake":
        if self.birth is not None and self.birth_year is not None:
            raise ValueError("Provide either a full birth date or a birth year")
        return self

    @field_validator("birth")
    @classmethod
    def past_birth(cls, value: date | None) -> date | None:
        if value and not date(1900, 1, 1) <= value <= datetime.now(ZoneInfo("Europe/Zurich")).date():
            raise ValueError("Invalid date of birth")
        return value

    @field_validator("birth_year")
    @classmethod
    def past_birth_year(cls, value: int | None) -> int | None:
        if value is not None and value > datetime.now(ZoneInfo("Europe/Zurich")).year:
            raise ValueError("Invalid year of birth")
        return value


class PreparedRegistration(Registration):
    intake: Intake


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
    intake: Intake | None = None
    reviewed_at: datetime | None = None
    approved_at: datetime | None = None
    collected_at: datetime | None = None

    def staff(self) -> dict:
        return {
            **self.public(),
            "has_details": bool(self.intake and (self.intake.birth or self.intake.birth_year or any(
                answer is not None for answer in self.intake.answers.values()
            ))),
        }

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
registration_rate: OrderedDict[str, tuple[float, int]] = OrderedDict()


def now() -> datetime:
    return datetime.now(timezone.utc)


def prune(at: datetime) -> None:
    for token in [token for token, ticket in tickets.items() if at - ticket.joined_at >= EXPIRATION]:
        del tickets[token]
    for ticket in tickets.values():
        if at - ticket.joined_at >= INTAKE_EXPIRATION:
            ticket.intake = None
    resolved = sorted(
        (ticket for ticket in tickets.values() if ticket.status in {"collected", "declined"}),
        key=lambda ticket: ticket.joined_at,
    )
    for ticket in resolved[:-MAX_HISTORY]:
        del tickets[ticket.token]


def purge_expired() -> None:
    with lock:
        prune(now())


def has_active_requests() -> bool:
    with lock:
        prune(now())
        return any(ticket.status in {"waiting", "approved"} for ticket in tickets.values())


def is_loopback(request: Request) -> bool:
    try:
        return bool(request.client and ip_address(request.client.host).is_loopback)
    except ValueError:
        return False


def secure_intake(request: Request) -> None:
    if request.url.scheme != "https" and not is_loopback(request):
        raise HTTPException(403, "A secure connection is required for patient details.")


def kiosk_client(request: Request) -> None:
    """Allow local demos and explicitly allow-listed kiosk devices to create tickets."""
    try:
        source = ip_address(request.client.host if request.client else "")
    except ValueError:
        raise HTTPException(403, "Kiosk registration is not available from this device.") from None
    if source.is_loopback:
        return

    configured = os.environ.get("BOOKLET_KIOSK_ALLOWED_IPS", "")
    try:
        networks = [ip_network(value.strip(), strict=False) for value in configured.split(",") if value.strip()]
    except ValueError:
        raise HTTPException(503, "Kiosk registration is not configured correctly.") from None
    if any(source.version == network.version and source in network for network in networks):
        return
    raise HTTPException(403, "This device is not allowed to register kiosk tickets.")


def _limit_new_registration(source: str) -> None:
    at = monotonic()
    for key, (started, _) in list(registration_rate.items()):
        if at - started >= REGISTRATION_WINDOW_SECONDS:
            del registration_rate[key]
    started, count = registration_rate.get(source, (at, 0))
    if at - started >= REGISTRATION_WINDOW_SECONDS:
        started, count = at, 0
    if count >= MAX_REGISTRATIONS_PER_WINDOW:
        raise HTTPException(429, "Too many kiosk tickets from this device. Please try again shortly.")
    registration_rate[source] = (started, count + 1)
    registration_rate.move_to_end(source)
    while len(registration_rate) > MAX_REGISTRATION_RATE_BUCKETS:
        registration_rate.popitem(last=False)


def operator(request: Request, x_vv_operator_key: str | None = Header(default=None)) -> None:
    if request.url.scheme != "https" and not is_loopback(request):
        raise HTTPException(403, "A secure connection is required for operator access.")
    configured = os.environ.get("BOOKLET_KIOSK_OPERATOR_KEY")
    if configured:
        if x_vv_operator_key and compare_digest(
            configured.encode("utf-8"), x_vv_operator_key.encode("utf-8")
        ):
            return
        raise HTTPException(401, "Operator key required.")
    if is_loopback(request):
        return
    raise HTTPException(403, "Staff access requires an operator key when used over the network.")


class CheckRequest(BaseModel):
    """Facts from the kiosk, used once and dropped: nothing here is stored, logged or tied to a ticket."""
    model_config = ConfigDict(extra="forbid")
    vaccines: list[Vaccine] = Field(min_length=1, max_length=8)
    canton: str | None = Field(default=None, max_length=2)
    birth: date | None = None
    birth_year: int | None = Field(default=None, ge=1900)
    answers: dict[Question, StrictBool | None] = Field(default_factory=dict)
    has_booklet: StrictBool | None = None

    @model_validator(mode="after")
    def one_birth_value(self) -> "CheckRequest":
        if self.birth is not None and self.birth_year is not None:
            raise ValueError("Provide either a full birth date or a birth year")
        return self

    @field_validator("birth")
    @classmethod
    def past_birth(cls, value: date | None) -> date | None:
        if value and not date(1900, 1, 1) <= value <= datetime.now(ZoneInfo("Europe/Zurich")).date():
            raise ValueError("Invalid date of birth")
        return value

    @field_validator("birth_year")
    @classmethod
    def past_birth_year(cls, value: int | None) -> int | None:
        if value is not None and value > datetime.now(ZoneInfo("Europe/Zurich")).year:
            raise ValueError("Invalid year of birth")
        return value


@router.post("/check")
def check(body: CheckRequest, request: Request) -> dict:
    """Green / amber / red per vaccine before the ticket (rules in app/kiosk_check.py)."""
    if (body.birth is not None or body.birth_year is not None or body.has_booklet is not None
            or any(answer is not None for answer in body.answers.values())):
        secure_intake(request)  # health answers: same HTTPS rule as /prepare
    return kiosk_check.check(body.vaccines, canton=body.canton, birth_year=body.birth_year, birth_date=body.birth,
                             answers=body.answers, has_booklet=body.has_booklet)


@router.post("/register", status_code=201)
def register(body: Registration, request: Request) -> dict:
    kiosk_client(request)
    return register_ticket(body, source=request.client.host if request.client else "unknown")


def register_ticket(body: Registration, intake: Intake | None = None, source: str | None = None) -> dict:
    with lock:
        joined_at = now()
        prune(joined_at)
        for ticket in tickets.values():
            if ticket.registration_key == body.registration_key:
                # A retry can provide private intake after the first ticket response was lost.
                if (
                    intake is not None
                    and ticket.status in {"waiting", "approved"}
                    and joined_at < ticket.joined_at + INTAKE_EXPIRATION
                ):
                    ticket.intake = intake
                return ticket.public()
        if source is not None:
            _limit_new_registration(source)
        active = sum(ticket.status in {"waiting", "approved"} for ticket in tickets.values())
        if active >= MAX_QUEUE:
            raise HTTPException(429, "Queue is full. Please speak to pharmacy staff.")
        numbers = {ticket.number for ticket in tickets.values()}
        number = token_hex(3).upper()
        while number in numbers:
            number = token_hex(3).upper()
        ticket = Ticket(token_hex(16), body.registration_key, number, body.vaccines, joined_at, body.kiosk)
        ticket.intake = intake
        tickets[ticket.token] = ticket
        return ticket.public()


def prepare_registration(raw: bytearray, source: str) -> dict:
    try:
        body = PreparedRegistration.model_validate_json(raw)
    except ValidationError:
        raise HTTPException(422, "Check the patient details.") from None
    return register_ticket(body, body.intake, source=source)


@router.post("/prepare", status_code=201, dependencies=[Depends(kiosk_client), Depends(secure_intake)])
async def prepare(request: Request) -> dict:
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_INTAKE_BODY:
            raise HTTPException(413, "Patient intake is too large.")
        raw.extend(chunk)
    return await run_in_threadpool(prepare_registration, raw, request.client.host if request.client else "unknown")


@router.post("/intake", dependencies=[Depends(operator), Depends(secure_intake)])
def review_intake(body: TicketLookup) -> dict:
    with lock:
        prune(now())
        ticket = tickets.get(body.ticket)
        if ticket is None or ticket.intake is None:
            raise HTTPException(404, "Patient details expired or unavailable.")
        return ticket.intake.model_dump(mode="json")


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
        return {"now": at, "tickets": [ticket.staff() for ticket in tickets.values()]}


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
        if target in {"declined", "collected"}:
            ticket.intake = None
        if target == "approved":
            ticket.approved_at = at
        elif target == "collected":
            ticket.collected_at = at
        return ticket.public()
