"""Booklet reader - local web app. Run: uvicorn app.main:app --port 8000

Patient data and images stay in memory; only non-identifying aggregate analytics are persisted.
"""
from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import os
import re
import sys
import time
from collections import OrderedDict
from contextlib import asynccontextmanager, suppress
from datetime import date, date as Date
from pathlib import Path
from typing import Literal

import httpx
from urllib.parse import urlsplit

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field

from model.local_only import LocalOnlyError, check_local_ollama, is_local_url, ollama_base_url

from . import extract as X
from . import rules as R
from . import scan as SC
from . import tree as T
from .analytics import MAX_ANALYTICS_BODY_BYTES, router as analytics_router
from .kiosk import MAX_REGISTRATION_BODY, purge_expired
from .kiosk import router as kiosk_router
from .kiosk_audio import router as kiosk_audio_router
from .software_update import router as update_router
from .voice import router as voice_router
from .vaccines import catalog, match_vaccine

ROOT = Path(__file__).resolve().parent.parent
SOURCES = json.loads((ROOT / "app" / "sources.json").read_text(encoding="utf-8"))
MOCK = os.environ.get("BOOKLET_MOCK", "0") == "1"
OLLAMA_HOST = ollama_base_url()
# Health checks and Ollama's Python clients must use the same configured local endpoint.
os.environ["OLLAMA_HOST"] = OLLAMA_HOST
JAVA_URL = os.environ.get("BOOKLET_JAVA_URL", "http://127.0.0.1:8080/api/booklet")
MAX_IMAGE_BYTES = 16 * 1024 * 1024
MAX_BOOKLET_BYTES = 48 * 1024 * 1024
MAX_IMAGE_PIXELS = 32_000_000
UPLOAD_CHUNK_BYTES = 1024 * 1024
MAX_MULTIPART_OVERHEAD = 1024 * 1024


class UploadBodyLimitMiddleware:
    """Reject oversized upload bodies before Starlette's multipart parser spools them."""

    def __init__(self, app):
        self.app = app

    @staticmethod
    def limit_for(path: str) -> int | None:
        if path == "/api/extract":
            return MAX_IMAGE_BYTES + MAX_MULTIPART_OVERHEAD
        if path == "/api/booklet":
            return MAX_BOOKLET_BYTES + MAX_MULTIPART_OVERHEAD
        if path in {"/api/booklet/scan", "/api/image/jpeg"}:
            return MAX_IMAGE_BYTES + MAX_MULTIPART_OVERHEAD
        if path == "/api/analytics":
            return MAX_ANALYTICS_BODY_BYTES
        if path in {"/api/kiosk/register", "/api/kiosk/check", "/api/kiosk/ticket"}:
            return MAX_REGISTRATION_BODY
        return None

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        limit = self.limit_for(scope.get("path", ""))
        if limit is None:
            await self.app(scope, receive, send)
            return

        headers = dict(scope.get("headers", []))
        raw_length = headers.get(b"content-length")
        if raw_length:
            try:
                if int(raw_length) > limit:
                    await self._reject(send)
                    return
            except ValueError:
                pass

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise UploadBodyTooLarge
            return message

        try:
            await self.app(scope, limited_receive, send)
        except UploadBodyTooLarge:
            await self._reject(send)

    @staticmethod
    async def _reject(send):
        body = b'{"detail":"Request exceeds the allowed body size limit."}'
        await send({"type": "http.response.start", "status": 413,
                    "headers": [(b"content-type", b"application/json"),
                                (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})


class UploadBodyTooLarge(Exception):
    pass

# iPhone photos arrive as HEIC/HEIF. Neither the browser (except Safari) nor the Java reader
# (ImageIO) can decode them: Pillow can, once the HEIF plugin is registered.
try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
    HEIF = True
except ImportError:  # pragma: no cover - optional until `pip install -r requirements.txt`
    HEIF = False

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
app.add_middleware(UploadBodyLimitMiddleware)
app.include_router(kiosk_router)
app.include_router(analytics_router)
app.include_router(kiosk_audio_router)
app.include_router(update_router)
app.include_router(voice_router)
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
    """The booklet is read only by the Java service; Ollama here is needed for the assistant search."""
    info = {"mock": MOCK, "ollama": False}
    tags = []
    try:
        check_local_ollama(os.environ.get("STEP1_MODEL", "gemma4:12b"), OLLAMA_HOST)
        response = httpx.get(f"{OLLAMA_HOST}/api/tags", timeout=2)
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict) or not isinstance(payload.get("models"), list):
            raise ValueError("Ollama returned an invalid model list")
        tags = [m["name"] for m in payload["models"]
                if isinstance(m, dict) and isinstance(m.get("name"), str)]
        info["ollama"] = True
    except Exception:
        pass
    info["java"] = _java_health()
    has_embed_model = any(n == "bge-m3" or n.startswith("bge-m3:") for n in tags)
    info["rag"] = {"ready": bool(info["ollama"] and has_embed_model and _rag_index_ready())}
    return info


def _rag_index_ready() -> bool:
    """Check that the local vector collection is present, complete, and queryable."""
    model_dir = str(ROOT / "model")
    if model_dir not in sys.path:
        sys.path.insert(0, model_dir)
    try:
        import rag

        return bool(rag.index_ready())
    except Exception:
        return False


def _java_health() -> dict:
    """Java has no health endpoint: any HTTP answer from its base URL (even 404/405) means up."""
    if not _is_local_url(JAVA_URL):
        return {"up": False, "model": None}
    u = urlsplit(JAVA_URL)
    try:
        httpx.get(f"{u.scheme}://{u.netloc}/", timeout=1)
        return {"up": True, "model": None}
    except httpx.HTTPError:
        return {"up": False, "model": None}


def _is_local_url(url: str) -> bool:
    return is_local_url(url)


@app.get("/api/sources")
def sources():
    return SOURCES


@app.get("/api/vaccines")
def vaccines_catalog():
    """Names the review screen offers in its "Vaccine, as written" picker (app/vaccines.py)."""
    return {"items": catalog()}


@app.get("/api/match")
def match(q: str = "", section: str | None = None):
    """Re-map a name after the pharmacist corrects it on the review screen."""
    return match_vaccine(q, section)


async def _read_image_upload(file: UploadFile, max_bytes: int | None = None) -> bytes:
    """Read an image in bounded chunks so a large multipart file cannot fill memory."""
    if max_bytes is None:
        max_bytes = MAX_IMAGE_BYTES
    raw = bytearray()
    while chunk := await file.read(UPLOAD_CHUNK_BYTES):
        if len(raw) + len(chunk) > max_bytes:
            raise HTTPException(413, "Uploaded image exceeds the allowed size limit.")
        raw.extend(chunk)
    data = bytes(raw)
    try:
        with Image.open(io.BytesIO(data)) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(413, "Image dimensions exceed the 32-megapixel limit.")
            image.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(415, "The uploaded file is not a valid supported image (such as JPEG or PNG).") from None
    return data


@app.post("/api/extract")
async def extract(file: UploadFile = File(...), mock: bool = False):
    """One photo (legacy UI at /legacy). Read by the Java service, like /api/booklet."""
    raw = await _read_image_upload(file)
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
            res = await _read_with_java([(file.filename or "", raw, file.content_type or "image/jpeg")])
            if isinstance(res, JSONResponse):
                return res
            res = {k: res[k] for k in ("model", "entries", "unreadable_notes")}
    finally:
        del raw
    res["seconds"] = round(time.time() - t0, 1)
    return res


log = logging.getLogger("booklet.ask")


try:  # instant rules answer; needs pandas + the model/ helpers, the app still starts without it
    from . import fast_answer
except Exception:  # noqa: BLE001
    logging.getLogger("booklet").warning("fast_answer unavailable: every question goes to the model", exc_info=True)
    fast_answer = None


class AskIn(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    canton: str | None = None
    lang: Literal["de", "fr", "it", "en"] | None = None
    deep: bool = False  # True = skip the instant rules answer and ask the language model ("Explain more")


def _stringify_keys(obj):
    if isinstance(obj, dict):
        return {str(k): _stringify_keys(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_stringify_keys(v) for v in obj]
    return obj


# In-memory LRU of language-model answers (nothing on disk). The key has no "deep" flag: the model's
# answer does not depend on it (deep only skips the rules answer), so warm-up and "Explain more" share entries.
ASK_CACHE_SIZE = 128
_ask_cache: "OrderedDict[tuple, dict]" = OrderedDict()


def _ask_key(question: str, canton: str | None, lang: str) -> tuple:
    return (re.sub(r"[\s?!.¿¡]+", " ", question.casefold()).strip(), (canton or "").upper(), lang)


def _cache_get(key: tuple) -> dict | None:
    hit = _ask_cache.get(key)
    if hit is not None:
        _ask_cache.move_to_end(key)
    return hit


def _cache_put(key: tuple, res: dict) -> None:
    _ask_cache[key] = res
    _ask_cache.move_to_end(key)
    while len(_ask_cache) > ASK_CACHE_SIZE:
        _ask_cache.popitem(last=False)


@app.post("/api/ask")
async def ask(body: AskIn, deep: bool = False):
    """Answer with official sources. 1) instant answer computed by code (app/fast_answer.py, "mode":
    "rules") for the typical permission / payment / recommendation questions, 2) otherwise RAG + local
    model (model/step1.py, "mode": "llm", cached in memory -> "cache"). {"deep": true} (or ?deep=true)
    skips step 1. Never fails the UI: on any problem it answers 200 {"unavailable": true}."""
    t0 = time.time()
    deep = deep or body.deep
    limit = float(os.environ.get("ASK_TIMEOUT", "45"))
    model_dir = str(ROOT / "model")
    if model_dir not in sys.path:
        sys.path.insert(0, model_dir)
    lang = None
    try:
        if fast_answer is None:
            raise ImportError("app.fast_answer not available")
        lang = ({"de": "German", "fr": "French", "it": "Italian", "en": "English"}.get(body.lang)
                if body.lang else fast_answer.step1.detect_language(body.question))
        if not deep:
            fast = fast_answer.answer_fast(body.question, body.canton, lang)
            if fast is not None:
                res = _stringify_keys(fast)
                res["seconds"] = round(time.time() - t0, 3)
                return res
    except Exception:  # noqa: BLE001 - the rules answer is optional: fall through to the model
        log.exception("fast answer failed")
    key = _ask_key(body.question, body.canton, lang or "")
    cached = _cache_get(key)
    if cached is not None:
        return {**cached, "mode": "cache", "seconds": round(time.time() - t0, 3)}
    try:
        import step1  # lazy: chromadb / ollama are heavy and optional

        check_local_ollama(os.environ.get("STEP1_MODEL", "gemma4:12b"))

        def run() -> dict:
            out = _stringify_keys(step1.ask(body.question, body.canton, lang=lang))
            out["mode"] = "llm"
            if not str(out.get("warning", "")).startswith("model failed"):  # never cache a failure
                _cache_put(key, dict(out))  # also when the request already timed out: the next ask is instant
            return out
        res = await asyncio.wait_for(asyncio.to_thread(run), limit)
    except ImportError as e:
        log.warning("ask unavailable (import): %s", e)
        return {"unavailable": True, "reason": "assistant modules not installed"}
    except asyncio.TimeoutError:
        log.warning("ask timed out after %ss", limit)
        return {"unavailable": True, "reason": f"timeout after {limit:g} s"}
    except LocalOnlyError as e:
        log.warning("ask blocked by local-only policy: %s", e)
        return {"unavailable": True, "reason": str(e)}
    except Exception as e:  # noqa: BLE001 - the UI must keep working
        log.exception("ask failed")
        return {"unavailable": True, "reason": type(e).__name__}
    res["seconds"] = round(time.time() - t0, 1)
    return res


MIN_VACCINE_SCORE = 0.75  # below this a vaccine name is a guess, not a read
UNSURE_CAP = 0.5


def _enrich_java_entry(e: dict) -> dict:
    """Same extra fields X.postprocess adds (product_name, antigens + vaccine flags), plus an honest
    confidence: an unrecognised vaccine can never look sure (X.postprocess already caps this itself)."""
    m, heading, guessed = X.classify_vaccine_text(e.get("raw_text"), e.get("page_ref"))
    flags = list(e.get("flags") or [])
    unsure = not m["antigens"] or m["score"] < MIN_VACCINE_SCORE or guessed
    extra = [(not m["antigens"], "vaccine_not_recognised"),
             (m.get("from_section"), "vaccine_from_page_heading"),
             (heading, "vaccine_is_printed_heading"),
             (guessed, "vaccine_name_guessed"),
             (unsure, "low_confidence")]
    for cond, flag in extra:
        if cond and flag not in flags:
            flags.append(flag)
    out = {**e, "product_name": m["canonical"], "antigens": m["antigens"], "flags": flags}
    if unsure:
        fc = dict(e.get("field_confidence") or {})
        fc["vaccine"] = min(float(fc.get("vaccine", 1.0) or 0), UNSURE_CAP)
        out["field_confidence"] = fc
        out["confidence"] = min(float(e.get("confidence", 1.0) or 0), UNSURE_CAP)
    return out


SPLIT_SPREADS = os.environ.get("BOOKLET_SPLIT_SPREADS", "1") != "0"


def _split_spread(raw: bytes, content_type: str) -> list[tuple[bytes, str]]:
    """A landscape photo of an open booklet -> left page, right page (4 % overlap at the gutter).

    Measured on the five booklets of the data pack: gemma4 reads far more rows when it sees one page
    at a time (a whole double page made it skip tables, especially next to the personal-data page).
    A landscape *frame* is not enough: a webcam (4:3 / 16:9) photo of one portrait page is landscape
    too, and cutting it in half split every row into a name half and a date half (duplicate rows,
    cut-off dates). So the decision is taken on the paper itself (see _paper_box): split only when
    the paper is landscape, i.e. an open double page. A single page in a wide frame is cropped to
    the page instead. Anything that is not a clear landscape photo is sent unchanged."""
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except Exception:  # noqa: BLE001 - broken file: let the reader answer with its own clear error
        return [(raw, content_type)]
    # Phone cameras store the pixels sideways plus an EXIF "Orientation" tag. The browser shows the
    # photo upright, but the Java reader (ImageIO) ignores the tag: the model got the page lying on
    # its side, and an upright portrait page even looked "landscape" and was cut across its rows.
    # HEIC/HEIF (iPhone) is always re-encoded: ImageIO cannot read it.
    # The Java reader uses the JDK's ImageIO readers, which do not decode WebP.
    # Normalize every non-JPEG/PNG input to JPEG before forwarding it.
    reencode = img.getexif().get(0x0112, 1) != 1 or img.format not in ("JPEG", "PNG")
    img = ImageOps.exif_transpose(img)

    def jpeg(im) -> bytes:
        buf = io.BytesIO()
        im.convert("RGB").save(buf, "JPEG", quality=92)
        return buf.getvalue()

    w, h = img.size
    if not SPLIT_SPREADS or w < h * 1.15:
        return [(jpeg(img), "image/jpeg")] if reencode else [(raw, content_type)]
    paper = _paper_box(img)  # None: no clear paper/desk contrast -> keep the frame-shape rule
    if paper is not None:
        x0, y0, x1, y1 = paper
        if (x1 - x0) < (y1 - y0) * 1.15:  # one portrait page in a wide frame: crop, never split
            mx, my = int(w * 0.03), int(h * 0.03)
            return [(jpeg(img.crop((max(0, x0 - mx), max(0, y0 - my), min(w, x1 + mx), min(h, y1 + my)))), "image/jpeg")]
    # the gutter of an open booklet sits at the frame centre (the paper box is often cut by the frame)
    return [(jpeg(img.crop(box)), "image/jpeg") for box in ((0, 0, int(w * 0.52), h), (int(w * 0.48), 0, w, h))]


def _paper_box(img: Image.Image) -> tuple[int, int, int, int] | None:
    """Bounding box of the bright paper on a darker desk, or None when there is no clear contrast.

    Otsu threshold on a 256 px greyscale thumbnail; the box is the span of columns that are mostly
    paper, then the rows that are mostly paper inside those columns. Bright surroundings (white
    table, scanner, full-bleed scan) give None, and the caller keeps the old frame-shape rule."""
    w, h = img.size
    s = 256 / max(w, h)
    bw, bh = max(1, round(w * s)), max(1, round(h * s))
    g = img.convert("L").resize((bw, bh))
    hist = g.histogram()
    total, sum_all = bw * bh, sum(i * c for i, c in enumerate(hist))
    best, t, w_bg, sum_bg = -1.0, 127, 0, 0
    for i, c in enumerate(hist):
        w_bg += c
        sum_bg += i * c
        if w_bg == 0 or w_bg == total:
            continue
        m_bg, m_fg = sum_bg / w_bg, (sum_all - sum_bg) / (total - w_bg)
        between = w_bg * (total - w_bg) * (m_bg - m_fg) ** 2
        if between > best:
            best, t = between, i
    px = g.point(lambda v: 1 if v > t else 0).tobytes()
    grid = [px[r * bw:(r + 1) * bw] for r in range(bh)]
    m = max(2, min(bw, bh) // 25)
    edge = [v for row in grid[:m] + grid[-m:] for v in row] + [v for row in grid for v in row[:m] + row[-m:]]
    if sum(edge) > len(edge) / 2:
        return None
    cols = [x for x in range(bw) if sum(row[x] for row in grid) > 0.3 * bh]
    if len(cols) < 0.15 * bw:
        return None
    c0, c1 = cols[0], cols[-1] + 1
    rows = [y for y in range(bh) if sum(grid[y][c0:c1]) > 0.3 * (c1 - c0)]
    if len(rows) < 0.15 * bh:
        return None
    return int(c0 / s), int(rows[0] / s), min(w, int(c1 / s)), min(h, int((rows[-1] + 1) / s))


def _dedupe(entries: list[dict]) -> list[dict]:
    """The gutter overlap can show the same row on both halves: keep the first one."""
    seen, out = set(), []
    for e in entries:
        key = (e.get("page"), (e.get("date_text") or e.get("date") or ""), (e.get("raw_text") or "").strip().lower())
        if key[1] and key[2] and key in seen:
            continue
        seen.add(key)
        out.append(e)
    return out


# How many page images are read by the Java service at the same time. Ollama on a Mac is limited by
# memory speed while it writes the answer, so 2 reads at once cost little more than one. 1 = the old
# strictly one-after-another behaviour. Ollama must allow it too (OLLAMA_NUM_PARALLEL >= this value),
# otherwise the extra request just waits in Ollama's queue: no gain, but no harm either.
BOOKLET_PARALLEL = max(1, int(os.environ.get("BOOKLET_PARALLEL", "2") or 1))


async def _read_with_java(blobs: list[tuple[str, bytes, str]], promptText: str | None = None):
    """Send each page to the Java reader (one photo per call: gemma4 reads only the first of several).

    Up to BOOKLET_PARALLEL calls run at once; results are merged in page order, so the output is the
    same as reading them one by one. Returns the merged result, or a JSONResponse with the Java error
    of the first failing page. Java down -> 503: there is no second reader, the pharmacist can still
    enter the rows by hand."""
    if not _is_local_url(JAVA_URL):
        raise HTTPException(400, "BOOKLET_JAVA_URL must point to localhost or a loopback IP; nothing may leave the device.")
    data = {"promptText": promptText} if promptText else None
    parts = [(page, n, part, pct)
             for page, (n, b, ct) in enumerate(blobs, 1)
             for part, pct in _split_spread(b, ct)]
    limit = asyncio.Semaphore(BOOKLET_PARALLEL)
    entries, notes, models = [], [], []
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=3)) as client:
            async def read(n, part, pct):
                async with limit:
                    return await client.post(JAVA_URL, files=[("image", (n or "page.jpg", part, pct))], data=data)

            replies = await asyncio.gather(*(read(n, part, pct) for _, n, part, pct in parts),
                                           return_exceptions=True)
        for (page, _, _, _), r in zip(parts, replies):
            if isinstance(r, BaseException):
                raise r
            if r.status_code >= 400:
                try:
                    prob = r.json()
                except ValueError:
                    prob = {}
                return JSONResponse({"detail": prob.get("detail") or r.text[:300],
                                     "title": prob.get("title")}, status_code=r.status_code)
            one = r.json()
            models.append(one.get("model"))
            entries += [{**r, "page": page} for r in map(_enrich_java_entry, one.get("entries", []))
                        if not X.is_empty_row(r.get("date"), r.get("antigens") or [], r.get("batch"))]
            if one.get("unreadable_notes"):
                notes.append(one["unreadable_notes"])
    except (httpx.ConnectError, httpx.ConnectTimeout):
        raise HTTPException(503, f"Booklet reader (Java service) not reachable at {JAVA_URL}. "
                                 "Start it (./run-demo.sh) or enter the rows by hand.")
    except httpx.TimeoutException:
        raise HTTPException(504, "The booklet reader took too long. Retake the photo or enter rows by hand.")
    return {"model": models[0] if models else None, "pages": len(blobs), "entries": _dedupe(entries),
            "unreadable_notes": " ".join(notes) or None, "backend": "java"}


@app.post("/api/image/jpeg")
async def image_to_jpeg(image: UploadFile = File(...)):
    """iPhone HEIC/HEIF -> upright JPEG, in memory, so every browser can show and send the photo.

    Chrome and Firefox cannot decode HEIC at all; the booklet screen calls this for such files."""
    raw = await _read_image_upload(image)
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw)))
        img.thumbnail((4096, 4096))
        buf = io.BytesIO()
        img.convert("RGB").save(buf, "JPEG", quality=92)
    except Exception as exc:  # noqa: BLE001
        hint = "" if HEIF else " (HEIC support missing: pip install pillow-heif)"
        raise HTTPException(415, f"Photo could not be decoded{hint}.") from exc
    finally:
        del raw
    return Response(buf.getvalue(), media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.post("/api/booklet")
async def booklet(images: list[UploadFile] = File(..., alias="image"),
                  promptText: str | None = Form(None), mock: bool = False):
    """Whole booklet (1-4 photos), read by the Java service (gemma4:12b). No second reader."""
    if not 1 <= len(images) <= 4:
        raise HTTPException(422, "A booklet upload must contain between 1 and 4 photos.")
    blobs = []
    total_bytes = 0
    for image in images:
        remaining_bytes = MAX_BOOKLET_BYTES - total_bytes
        raw = await _read_image_upload(image, min(MAX_IMAGE_BYTES, remaining_bytes))
        total_bytes += len(raw)
        blobs.append((image.filename or "", raw, image.content_type or "image/jpeg"))  # memory only
    t0 = time.time()
    try:
        if MOCK or mock:
            entries, notes = [], []
            for page, (name, _, _) in enumerate(blobs, 1):
                p = ROOT / "samples" / f"{Path(name).stem}.expected.json"
                if not p.exists():
                    raise HTTPException(404, "Demo mode only knows the sample images in /samples.")
                data = json.loads(p.read_text(encoding="utf-8"))
                entries += [{**e, "page": page} for e in X.postprocess(data)]
                if data.get("unreadable_notes"):
                    notes.append(data["unreadable_notes"])
            res = {"model": "demo (pre-recorded answer)", "pages": len(blobs), "entries": entries,
                   "unreadable_notes": " ".join(notes) or None, "backend": "demo"}
        else:
            res = await _read_with_java(blobs, promptText)
            if isinstance(res, JSONResponse):
                return res
    finally:
        del blobs
    res["seconds"] = round(time.time() - t0, 1)
    return res


@app.post("/api/booklet/scan")
async def booklet_scan(image: UploadFile = File(...)):
    """One auto-captured camera frame -> straightened, cropped page plus a quality verdict.

    In memory only: nothing is stored. `ok: false` comes with `reason` (blurry, glare, dark) so
    the camera keeps scanning instead of sending a bad photo to the reader."""
    raw = await _read_image_upload(image)
    try:
        res = await asyncio.to_thread(SC.clean_frame, raw)
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as e:
        raise HTTPException(415, "Cannot read this image. Please send a JPEG or PNG photo.") from e
    finally:
        del raw
    jpeg = res.pop("image")
    res["image"] = "data:image/jpeg;base64," + base64.b64encode(jpeg).decode("ascii")
    return res


Vaccine = Literal["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]


class EntryIn(BaseModel):
    date: Date | None = None
    antigens: list[str] = []
    product_name: str | None = None
    raw_text: str | None = None
    date_precision: str | None = "day"
    documented: bool = True


class PersonIn(BaseModel):
    birth_date: date
    pregnant: bool | None = None
    chronic_condition: bool | None = None
    close_contact_risk: bool | None = None
    tick_exposure: bool | None = None
    covid_infection_6m: bool | None = None
    canton: str | None = None


class EvalIn(BaseModel):
    entries: list[EntryIn]
    person: PersonIn
    ref_date: date | None = None


def _doses_from(entries: list[EntryIn]):
    doses, skipped = [], []
    for e in entries:
        if not e.date or not e.antigens:
            skipped.append(e.raw_text or e.product_name or "?")
            continue
        doses.append(R.Dose(date=e.date, antigens=e.antigens,
                            name=e.product_name or e.raw_text or "", date_precision=e.date_precision or "day", documented=e.documented))
    return doses, skipped


@app.post("/api/evaluate")
def evaluate(body: EvalIn):
    ref = body.ref_date or date.today()
    if body.person.birth_date > ref:
        raise HTTPException(422, "Date of birth cannot be after the reference date.")
    doses, skipped = _doses_from(body.entries)
    person = R.Person(**body.person.model_dump())
    out = R.evaluate(doses, person, ref)
    out["skipped_entries"] = skipped
    return out


class FactsIn(BaseModel):
    """Same fields as tree.Facts. Omitted = unknown. Unknown field names are rejected."""
    model_config = ConfigDict(extra="forbid")
    birth_date: date
    canton: str
    pregnant: bool | None = None
    immunodeficiency: bool | None = None
    autoimmune: bool | None = None
    fever_today: bool | None = None
    severe_vaccine_allergy: bool | None = None
    case_contact: bool | None = None
    wound_today: bool | None = None
    tick_exposure: bool | None = None
    care_contact: bool | None = None
    infant_contact_under_6m: bool | None = None
    travel_or_occupational: bool | None = None
    active_shingles: bool | None = None
    basic_dt_needed: bool | None = None
    covid_infection: bool | None = None
    covid_infection_date: date | None = None
    record: Literal["booklet", "will_bring", "none"] = "booklet"
    prescription_for: Vaccine | None = None
    kidney_stage: Literal["none", "3", "4"] | None = None
    risk: dict[Vaccine, bool | Literal["immune"] | None] = {}


class DecisionIn(BaseModel):
    entries: list[EntryIn]
    person: FactsIn
    ref_date: date | None = None


@app.post("/api/decision")
def decision(body: DecisionIn):
    """Decision tree (docs/decision-api.md). /api/evaluate stays as it was for /legacy."""
    ref = body.ref_date or date.fromisoformat(T.CONFIG["reference_date"])
    if body.person.birth_date > ref:
        raise HTTPException(422, "Date of birth cannot be after the reference date.")
    facts = body.person.model_dump()
    facts["canton"] = facts["canton"].upper()
    if facts["canton"] not in T.CONDITIONS:
        raise HTTPException(422, "Unknown canton.")
    doses, skipped = _doses_from(body.entries)
    out = T.evaluate(doses, T.Facts(**facts), ref)
    out["skipped_entries"] = skipped
    return out
