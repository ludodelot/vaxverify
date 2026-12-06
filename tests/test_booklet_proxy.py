"""POST /api/booklet and /api/extract: Java-only reader with enrichment, error passthrough, upload limits, demo mode."""
from io import BytesIO

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import main

SAMPLES = main.ROOT / "samples"
JAVA_ENTRY = {"page": 2, "row": 1, "page_ref": None, "raw_text": "Boostrix", "date": "2020-05-01",
              "date_text": "01.05.2020", "date_precision": "day", "dose": None, "batch": None,
              "confidence": 0.9, "field_confidence": {"vaccine": 0.9, "date": 0.9, "dose": 0.5, "batch": 0.5},
              "flags": []}
def jpeg(color):
    buf = BytesIO()
    Image.new("RGB", (8, 8), color).save(buf, format="JPEG")
    return buf.getvalue()


def webp(color):
    buf = BytesIO()
    Image.new("RGB", (80, 120), color).save(buf, format="WEBP")
    return buf.getvalue()


FILES = [("image", ("a.jpg", jpeg("red"), "image/jpeg")),
         ("image", ("b.jpg", jpeg("blue"), "image/jpeg"))]


def fake_java(monkeypatch, handler):
    transport = httpx.MockTransport(handler)
    real = httpx.AsyncClient
    monkeypatch.setattr(main.httpx, "AsyncClient", lambda **kw: real(transport=transport, **kw))
    monkeypatch.setattr(main, "MOCK", False)


def test_java_entries_are_enriched(monkeypatch):
    calls = []
    def handler(req):
        assert req.content.count(b'name="image"') == 1  # one photo per Java call
        calls.append(1)
        return httpx.Response(200, json={"model": "m", "pages": 2, "entries": [JAVA_ENTRY],
                                         "unreadable_notes": None, "seconds": 1.0})
    fake_java(monkeypatch, handler)
    res = TestClient(main.app).post("/api/booklet", files=FILES)
    assert res.status_code == 200, res.text
    body = res.json()
    e = body["entries"][0]
    assert body["backend"] == "java" and len(calls) == 2
    assert [x["page"] for x in body["entries"]] == [1, 2]
    assert "pertussis" in e["antigens"] and e["product_name"]
    assert e["raw_text"] == "Boostrix"


def test_webp_upload_is_reencoded_before_the_java_reader(monkeypatch):
    forwarded = []

    def handler(req):
        forwarded.append(req.content)
        return httpx.Response(200, json={"model": "m", "pages": 1, "entries": []})

    fake_java(monkeypatch, handler)
    response = TestClient(main.app).post(
        "/api/booklet", files=[("image", ("page.webp", webp("white"), "image/webp"))]
    )

    assert response.status_code == 200, response.text
    assert len(forwarded) == 1
    assert b"Content-Type: image/jpeg" in forwarded[0]
    assert b"Content-Type: image/webp" not in forwarded[0]
    assert b"\xff\xd8" in forwarded[0]
    assert b"WEBP" not in forwarded[0]


def test_java_down_is_503_and_no_other_reader(monkeypatch):
    def handler(req):
        raise httpx.ConnectError("down", request=req)
    fake_java(monkeypatch, handler)
    res = TestClient(main.app).post("/api/booklet", files=FILES)
    assert res.status_code == 503 and "Java" in res.json()["detail"]
    assert not hasattr(main.X, "extract")  # the Python/Ollama reader is gone


def test_legacy_extract_goes_to_java(monkeypatch):
    seen = []
    def handler(req):
        seen.append(1)
        return httpx.Response(200, json={"model": "gemma4:12b", "entries": [JAVA_ENTRY], "unreadable_notes": None})
    fake_java(monkeypatch, handler)
    res = TestClient(main.app).post("/api/extract", files={"file": ("a.jpg", jpeg("red"), "image/jpeg")})
    assert res.status_code == 200, res.text
    body = res.json()
    assert seen == [1] and body["model"] == "gemma4:12b" and "pertussis" in body["entries"][0]["antigens"]


def test_single_image_endpoint_rejects_corrupt_upload_with_415(monkeypatch):
    monkeypatch.setattr(main, "MOCK", False)
    res = TestClient(main.app).post(
        "/api/extract", files={"file": ("broken.jpg", b"not an image", "image/jpeg")}
    )
    assert res.status_code == 415
    assert "JPEG or PNG" in res.json()["detail"]


def test_booklet_rejects_corrupt_upload_with_415(monkeypatch):
    fake_java(monkeypatch, lambda req: (_ for _ in ()).throw(httpx.ConnectError("down", request=req)))
    res = TestClient(main.app).post(
        "/api/booklet", files=[("image", ("broken.jpg", b"not an image", "image/jpeg"))]
    )
    assert res.status_code == 415
    assert "JPEG or PNG" in res.json()["detail"]


@pytest.mark.parametrize("status", [413, 504])
def test_java_errors_pass_through(monkeypatch, status):
    fake_java(monkeypatch, lambda req: httpx.Response(
        status, json={"title": "T", "detail": "boom", "status": status},
        headers={"content-type": "application/problem+json"}))
    res = TestClient(main.app).post("/api/booklet", files=FILES)
    assert res.status_code == status
    assert res.json() == {"detail": "boom", "title": "T"}


@pytest.mark.parametrize("url", [
    "https://example.com/api/booklet",
    "http://127.0.0.1.evil.example/api/booklet",
])
def test_remote_java_service_is_rejected_before_upload(monkeypatch, url):
    monkeypatch.setattr(main, "JAVA_URL", url)
    res = TestClient(main.app).post("/api/booklet", files=FILES[:1])
    assert res.status_code == 400
    assert "BOOKLET_JAVA_URL must point to localhost" in res.json()["detail"]


def test_java_health_does_not_probe_remote_hosts(monkeypatch):
    monkeypatch.setattr(main, "JAVA_URL", "https://example.com/api/booklet")
    monkeypatch.setattr(main.httpx, "get", lambda *a, **kw: pytest.fail("unexpected remote request"))
    assert main._java_health() == {"up": False, "model": None}


def test_mock_uses_samples(monkeypatch):
    monkeypatch.setattr(main, "MOCK", False)
    img = next(SAMPLES.glob("*.jpg"))
    with img.open("rb") as f:
        res = TestClient(main.app).post("/api/booklet?mock=true", files=[("image", (img.name, f, "image/jpeg"))])
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["model"].startswith("demo") and body["entries"]
    assert all(e["page"] == 1 for e in body["entries"])


def test_booklet_upload_rejects_more_than_four_pages():
    img = next(SAMPLES.glob("*.jpg"))
    with img.open("rb") as f:
        content = f.read()
    files = [("image", (img.name, content, "image/jpeg")) for _ in range(5)]
    res = TestClient(main.app).post("/api/booklet?mock=true", files=files)
    assert res.status_code == 422
    assert "between 1 and 4 photos" in res.json()["detail"]


def test_upload_endpoints_reject_invalid_image_data_before_model_or_java(monkeypatch):
    fake_java(monkeypatch, lambda req: pytest.fail("the reader must not receive an invalid image"))
    c = TestClient(main.app)
    single = c.post("/api/extract", files={"file": ("bad.jpg", b"not an image", "image/jpeg")})
    booklet = c.post("/api/booklet", files=[("image", ("bad.jpg", b"not an image", "image/jpeg"))])
    assert single.status_code == booklet.status_code == 415
    assert "JPEG or PNG" in single.json()["detail"]
    assert "JPEG or PNG" in booklet.json()["detail"]


def test_upload_endpoints_reject_oversized_files_before_processing(monkeypatch):
    monkeypatch.setattr(main, "MAX_IMAGE_BYTES", 10)
    c = TestClient(main.app)
    assert c.post("/api/extract", files={"file": ("large.jpg", FILES[0][1][1], "image/jpeg")}).status_code == 413
    assert c.post("/api/booklet", files=FILES[:1]).status_code == 413


@pytest.mark.parametrize("path", ["/api/extract", "/api/booklet"])
def test_upload_request_body_is_rejected_before_multipart_parsing(monkeypatch, path):
    monkeypatch.setattr(main, "MAX_IMAGE_BYTES", 4)
    monkeypatch.setattr(main, "MAX_BOOKLET_BYTES", 4)
    monkeypatch.setattr(main, "MAX_MULTIPART_OVERHEAD", 0)
    response = TestClient(main.app).post(
        path,
        content=b"x" * 5,
        headers={"content-type": "multipart/form-data; boundary=unused"},
    )
    assert response.status_code == 413
    assert "request exceeds" in response.json()["detail"].lower()


def test_upload_stream_without_content_length_is_stopped_at_the_body_limit(monkeypatch):
    import asyncio

    monkeypatch.setattr(main, "MAX_IMAGE_BYTES", 4)
    monkeypatch.setattr(main, "MAX_MULTIPART_OVERHEAD", 0)
    events = iter([
        {"type": "http.request", "body": b"abc", "more_body": True},
        {"type": "http.request", "body": b"de", "more_body": True},
        {"type": "http.request", "body": b"ignored", "more_body": False},
    ])
    consumed = []
    response = []

    async def receive():
        event = next(events)
        consumed.append(event["body"])
        return event

    async def downstream(scope, receive, send):
        while (await receive()).get("more_body"):
            pass

    async def send(message):
        response.append(message)

    asyncio.run(main.UploadBodyLimitMiddleware(downstream)(
        {"type": "http", "path": "/api/extract", "headers": []}, receive, send
    ))
    assert [message.get("status") for message in response if message["type"] == "http.response.start"] == [413]
    assert consumed == [b"abc", b"de"]


def test_booklet_rejects_total_file_size_over_limit(monkeypatch):
    monkeypatch.setattr(main, "MAX_IMAGE_BYTES", 100_000)
    monkeypatch.setattr(main, "MAX_BOOKLET_BYTES", len(FILES[0][1][1]) * 2 - 1)
    response = TestClient(main.app).post("/api/booklet", files=FILES)
    assert response.status_code == 413


def test_upload_endpoints_reject_images_over_pixel_limit(monkeypatch):
    monkeypatch.setattr(main, "MAX_IMAGE_PIXELS", 32)
    c = TestClient(main.app)
    assert c.post("/api/extract", files={"file": ("large.jpg", FILES[0][1][1], "image/jpeg")}).status_code == 413
    assert c.post("/api/booklet", files=FILES[:1]).status_code == 413


def test_unrecognised_vaccine_cannot_look_sure(monkeypatch):
    bad = dict(JAVA_ENTRY, raw_text="bTePer + Poto", confidence=1.0,
               field_confidence={"vaccine": 1.0, "date": 1.0, "dose": 1.0, "batch": 1.0})
    fake_java(monkeypatch, lambda req: httpx.Response(200, json={"model": "m", "pages": 1, "entries": [bad]}))
    e = TestClient(main.app).post("/api/booklet", files=FILES[:1]).json()["entries"][0]
    assert e["confidence"] <= 0.5 and e["field_confidence"]["vaccine"] <= 0.5
    assert "low_confidence" in e["flags"] and "vaccine_not_recognised" in e["flags"]


def test_double_page_photo_is_split_into_two_pages():
    import io as _io
    from PIL import Image as _Image
    from app import main as M
    buf = _io.BytesIO()
    _Image.new("RGB", (1920, 1400), "white").save(buf, "JPEG")
    parts = M._split_spread(buf.getvalue(), "image/jpeg")
    assert len(parts) == 2
    widths = [_Image.open(_io.BytesIO(p)).size[0] for p, _ in parts]
    assert all(900 < w < 1100 for w in widths)
    # portrait photo or unreadable bytes stay as they are
    buf2 = _io.BytesIO()
    _Image.new("RGB", (1000, 1400), "white").save(buf2, "JPEG")
    assert len(M._split_spread(buf2.getvalue(), "image/jpeg")) == 1
    assert M._split_spread(b"not an image", "image/heic") == [(b"not an image", "image/heic")]


def test_gutter_duplicates_are_removed():
    from app import main as M
    rows = [{"page": 1, "date_text": "12.9.97", "raw_text": "MMR"},
            {"page": 1, "date_text": "12.9.97", "raw_text": "mmr "},
            {"page": 2, "date_text": "12.9.97", "raw_text": "MMR"}]
    assert len(M._dedupe(rows)) == 2


def test_nonlocal_java_url_is_refused(monkeypatch):
    monkeypatch.setattr(main, "MOCK", False)
    monkeypatch.setattr(main, "JAVA_URL", "https://java.example/api/booklet")
    monkeypatch.setattr(main.httpx, "AsyncClient", lambda **kw: pytest.fail("unexpected network call"))
    res = TestClient(main.app).post("/api/booklet", files=FILES)
    assert res.status_code == 400 and "localhost" in res.json()["detail"]


def test_heic_upload_is_converted_to_jpeg_for_the_browser():
    import io as _io
    import pytest as _pytest
    from PIL import Image as _Image
    _pytest.importorskip("pillow_heif")
    buf = _io.BytesIO()
    _Image.new("RGB", (900, 1400), "white").save(buf, "HEIF")
    r = TestClient(main.app).post("/api/image/jpeg", files={"image": ("IMG_0001.HEIC", buf.getvalue(), "image/heic")})
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    assert _Image.open(_io.BytesIO(r.content)).size == (900, 1400)
    bad = TestClient(main.app).post("/api/image/jpeg", files={"image": ("x.heic", b"nope", "image/heic")})
    assert bad.status_code == 415


def test_pages_are_read_in_parallel_but_merged_in_page_order(monkeypatch):
    import asyncio
    monkeypatch.setattr(main, "BOOKLET_PARALLEL", 2)
    state = {"now": 0, "max": 0}
    colors = {"red": "Boostrix", "blue": "Fluarix", "green": "Encepur"}

    async def handler(req):
        state["now"] += 1
        state["max"] = max(state["max"], state["now"])
        name = next(c for c in colors if f'filename="{c}.jpg"'.encode() in req.content)
        await asyncio.sleep(0.05 if name == "red" else 0.01)  # page 1 finishes last
        state["now"] -= 1
        return httpx.Response(200, json={"model": "m", "entries": [{**JAVA_ENTRY, "raw_text": colors[name],
                                                                     "date_text": name}]})
    fake_java(monkeypatch, handler)
    files = [("image", (f"{c}.jpg", jpeg(c), "image/jpeg")) for c in colors]
    body = TestClient(main.app).post("/api/booklet", files=files).json()
    assert state["max"] == 2  # two reads overlapped, never more than the limit
    assert [(e["page"], e["raw_text"]) for e in body["entries"]] == [(1, "Boostrix"), (2, "Fluarix"), (3, "Encepur")]


def test_parallel_one_reads_strictly_one_after_another(monkeypatch):
    import asyncio
    monkeypatch.setattr(main, "BOOKLET_PARALLEL", 1)
    state = {"now": 0, "max": 0}

    async def handler(req):
        state["now"] += 1
        state["max"] = max(state["max"], state["now"])
        await asyncio.sleep(0.01)
        state["now"] -= 1
        return httpx.Response(200, json={"model": "m", "entries": [JAVA_ENTRY]})
    fake_java(monkeypatch, handler)
    assert TestClient(main.app).post("/api/booklet", files=FILES).status_code == 200
    assert state["max"] == 1
