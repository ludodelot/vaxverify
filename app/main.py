"""Booklet reader - local web app. Run: uvicorn app.main:app --port 8000

Nothing is stored: no database, no files written, images handled in memory only.
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from contextlib import asynccontextmanager, suppress
from datetime import date
from pathlib import Path

import httpx
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import extract as X
from . import rules as R
from .kiosk import purge_expired
from .kiosk import router as kiosk_router
from .kiosk_audio import router as kiosk_audio_router
from .software_update import router as update_router
from .vaccines import match_vaccine

ROOT = Path(__file__).resolve().parent.parent
SOURCES = json.loads((ROOT / "app" / "sources.json").read_text(encoding="utf-8"))
MOCK = os.environ.get("BOOKLET_MOCK", "0") == "1"

class WorkspaceStaticFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if path.startswith("vv/") and Path(path).suffix in {".html", ".js", ".css", ".json"}:
            response.headers["Cache-Control"] = "no-cache"
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    async def purge_kiosk_records():
        while True:
            await asyncio.sleep(30)
            purge_expired()

    maintenance = asyncio.create_task(purge_kiosk_records())
    try:
        yield
    finally:
        maintenance.cancel()
        with suppress(asyncio.CancelledError):
            await maintenance


app = FastAPI(title="Booklet reader (offline)", lifespan=lifespan)
app.include_router(kiosk_router)
app.include_router(kiosk_audio_router)
app.include_router(update_router)
app.mount("/static", WorkspaceStaticFiles(directory=ROOT / "static"), name="static")


@app.get("/")
def index():
    return RedirectResponse("/static/vv/index.html")


@app.get("/kiosk")
def kiosk_index():
    return FileResponse(ROOT / "static" / "vv" / "kiosk.html", headers={"Cache-Control": "no-cache"})


@app.get("/legacy")
def legacy_index():
    return FileResponse(ROOT / "static" / "index.html")


@app.get("/api/health")
def health():
    info = {"model": X.MODEL, "mock": MOCK, "ollama": False, "model_installed": False}
    try:
        tags = httpx.get(f"{X.OLLAMA_HOST}/api/tags", timeout=2).json()
        info["ollama"] = True
        info["model_installed"] = any(m["name"] == X.MODEL or m["name"].startswith(X.MODEL + ":")
                                      for m in tags.get("models", []))
    except Exception:
        pass
    return info


@app.get("/api/sources")
def sources():
    return SOURCES


@app.get("/api/match")
def match(q: str = "", section: str | None = None):
    """Re-map a name after the pharmacist corrects it on the review screen."""
    return match_vaccine(q, section)


@app.post("/api/extract")
async def extract(file: UploadFile = File(...), mock: bool = False):
    raw = await file.read()  # stays in memory
    t0 = time.time()
    try:
        if MOCK or mock:
            stem = Path(file.filename or "").stem
            p = ROOT / "samples" / f"{stem}.expected.json"
            if not p.exists():
                raise HTTPException(404, "Demo mode only knows the sample images in /samples.")
            data = json.loads(p.read_text(encoding="utf-8"))
            res = {"model": "demo (pre-recorded answer)", "entries": X.postprocess(data),
                   "unreadable_notes": data.get("unreadable_notes")}
        else:
            res = X.extract(raw)
    except X.PrivacyError as e:
        raise HTTPException(400, str(e))
    except httpx.HTTPError as e:
        raise HTTPException(503, f"Local model not reachable ({e}). Is 'ollama serve' running and the model pulled?")
    except json.JSONDecodeError:
        raise HTTPException(502, "The model did not return valid JSON. Retake the photo or enter rows by hand.")
    finally:
        del raw
    res["seconds"] = round(time.time() - t0, 1)
    return res


class EntryIn(BaseModel):
    date: str | None = None
    antigens: list[str] = []
    product_name: str | None = None
    raw_text: str | None = None
    date_precision: str | None = "day"


class PersonIn(BaseModel):
    birth_date: str
    pregnant: bool | None = None
    chronic_condition: bool | None = None
    close_contact_risk: bool | None = None
    tick_exposure: bool | None = None
    covid_infection_6m: bool | None = None
    canton: str | None = None


class EvalIn(BaseModel):
    entries: list[EntryIn]
    person: PersonIn
    ref_date: str | None = None


@app.post("/api/evaluate")
def evaluate(body: EvalIn):
    doses, skipped = [], []
    for e in body.entries:
        if not e.date or not e.antigens:
            skipped.append(e.raw_text or e.product_name or "?")
            continue
        doses.append(R.Dose(date=date.fromisoformat(e.date), antigens=e.antigens,
                            name=e.product_name or e.raw_text or "", date_precision=e.date_precision or "day"))
    person = R.Person(**{**body.person.model_dump(), "birth_date": date.fromisoformat(body.person.birth_date)})
    ref = date.fromisoformat(body.ref_date) if body.ref_date else date.today()
    out = R.evaluate(doses, person, ref)
    out["skipped_entries"] = skipped
    return out
