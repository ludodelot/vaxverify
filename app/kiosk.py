"""Shared, short-lived collection queue for a single pharmacy process."""
from __future__ import annotations

from base64 import b64decode
from binascii import Error as Base64Error
from dataclasses import dataclass
from io import BytesIO
from datetime import date, datetime, timedelta, timezone
from ipaddress import ip_address
from secrets import compare_digest, token_hex
from statistics import median
from zoneinfo import ZoneInfo
from threading import Lock
from typing import Literal
from uuid import UUID
import os

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, ValidationError, field_validator
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]
Kiosk = Literal["A", "B"]
Stage = Literal["waiting", "approved", "collected", "declined"]
MAX_QUEUE = 200
EXPIRATION = timedelta(hours=12)
INTAKE_EXPIRATION = timedelta(minutes=30)
MAX_PHOTO = 1024 * 1024
MAX_ENCODED_PHOTO = 4 * ((MAX_PHOTO + 2) // 3)
MAX_INTAKE_BODY = MAX_ENCODED_PHOTO + 4096
MAX_ACTIVE_PHOTOS = 32
Question = Literal[
    "immuno", "pregnant", "basic_dt", "postexp", "allergy", "acute",
    "chronic_condition", "close_contact_risk", "tick_exposure", "covid_infection_6m",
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
    answers: dict[Question, StrictBool | None] = Field(default_factory=dict)
    photo: str | None = Field(default=None, max_length=MAX_ENCODED_PHOTO)

    @field_validator("birth")
    @classmethod
    def past_birth(cls, value: date | None) -> date | None:
        if value and not date(1900, 1, 1) <= value <= datetime.now(ZoneInfo("Europe/Zurich")).date():
            raise ValueError("Invalid date of birth")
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
            "has_details": bool(self.intake and (self.intake.birth or any(
                answer is not None for answer in self.intake.answers.values()
            ))),
            "has_photo": bool(self.intake and self.intake.photo),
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


def now() -> datetime:
    return datetime.now(timezone.utc)


def prune(at: datetime) -> None:
    for token in [token for token, ticket in tickets.items() if at - ticket.joined_at >= EXPIRATION]:
        del tickets[token]
    for ticket in tickets.values():
        if at - ticket.joined_at >= INTAKE_EXPIRATION:
            ticket.intake = None


def purge_expired() -> None:
    with lock:
        prune(now())


def is_loopback(request: Request) -> bool:
    try:
        return bool(request.client and ip_address(request.client.host).is_loopback)
    except ValueError:
        return False


def secure_intake(request: Request) -> None:
    if request.url.scheme != "https" and not is_loopback(request):
        raise HTTPException(403, "A secure connection is required for patient details.")


def operator(request: Request, x_vv_operator_key: str | None = Header(default=None)) -> None:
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


@router.post("/register", status_code=201)
def register(body: Registration) -> dict:
    return register_ticket(body)


def register_ticket(body: Registration, intake: Intake | None = None) -> dict:
    with lock:
        joined_at = now()
        prune(joined_at)
        for ticket in tickets.values():
            if ticket.registration_key == body.registration_key:
                return ticket.public()
        if len(tickets) >= MAX_QUEUE:
            raise HTTPException(429, "Queue is full. Please speak to pharmacy staff.")
        if intake and intake.photo and sum(bool(t.intake and t.intake.photo) for t in tickets.values()) >= MAX_ACTIVE_PHOTOS:
            raise HTTPException(429, "Photo capacity reached. Continue without a photo or speak to staff.")
        numbers = {ticket.number for ticket in tickets.values()}
        number = token_hex(3).upper()
        while number in numbers:
            number = token_hex(3).upper()
        ticket = Ticket(token_hex(16), body.registration_key, number, body.vaccines, joined_at, body.kiosk)
        ticket.intake = intake
        tickets[ticket.token] = ticket
        return ticket.public()


def validate_photo(value: str) -> None:
    try:
        decoded = b64decode(value, validate=True)
        if len(decoded) > MAX_PHOTO:
            raise ValueError
        with Image.open(BytesIO(decoded), formats=["JPEG"]) as image:
            if image.width * image.height > 6_000_000:
                raise ValueError
            image.load()
    except (Base64Error, ValueError, UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(422, "Invalid booklet photo.") from None


def prepare_registration(raw: bytearray) -> dict:
    try:
        body = PreparedRegistration.model_validate_json(raw)
    except ValidationError:
        raise HTTPException(422, "Check the patient details.") from None
    if body.intake.photo is not None:
        validate_photo(body.intake.photo)
    return register_ticket(body, body.intake)


@router.post("/prepare", status_code=201, dependencies=[Depends(secure_intake)])
async def prepare(request: Request) -> dict:
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_INTAKE_BODY:
            raise HTTPException(413, "Booklet photo is too large.")
        raw.extend(chunk)
    return await run_in_threadpool(prepare_registration, raw)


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
