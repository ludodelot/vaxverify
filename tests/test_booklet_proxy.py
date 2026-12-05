"""POST /api/booklet and /api/extract: Java-only reader with enrichment, error passthrough, demo mode."""
import httpx
import pytest
from fastapi.testclient import TestClient

from app import main

SAMPLES = main.ROOT / "samples"
JAVA_ENTRY = {"page": 2, "row": 1, "page_ref": None, "raw_text": "Boostrix", "date": "2020-05-01",
              "date_text": "01.05.2020", "date_precision": "day", "dose": None, "batch": None,
              "confidence": 0.9, "field_confidence": {"vaccine": 0.9, "date": 0.9, "dose": 0.5, "batch": 0.5},
              "flags": []}
FILES = [("image", ("a.jpg", b"x", "image/jpeg")), ("image", ("b.jpg", b"y", "image/jpeg"))]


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
    res = TestClient(main.app).post("/api/extract", files={"file": ("a.jpg", b"x", "image/jpeg")})
    assert res.status_code == 200, res.text
    body = res.json()
    assert seen == [1] and body["model"] == "gemma4:12b" and "pertussis" in body["entries"][0]["antigens"]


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
