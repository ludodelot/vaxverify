import base64
import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
import pytest

from app.main import app
from app.scan import clean_frame


def _jpeg_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, "JPEG", quality=92)
    return buf.getvalue()


def test_booklet_scan_accepts_sharp_spread():
    client = TestClient(app)
    with open("samples/booklets/case-07/page-01.jpg", "rb") as f:
        resp = client.post("/api/booklet/scan", files={"image": ("frame.jpg", f.read(), "image/jpeg")})
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert data["reason"] is None
    assert data["image"].startswith("data:image/jpeg;base64,")
    raw = base64.b64decode(data["image"].split(",", 1)[1])
    with Image.open(io.BytesIO(raw)) as out:
        assert out.width > out.height


def test_booklet_scan_rejects_blur_dark_and_glare():
    client = TestClient(app)
    im = Image.open("samples/booklets/case-07/page-01.jpg").convert("RGB")

    blurry = _jpeg_bytes(im.filter(ImageFilter.GaussianBlur(5)))
    r_blur = client.post("/api/booklet/scan", files={"image": ("blur.jpg", blurry, "image/jpeg")}).json()
    assert r_blur["ok"] is False and r_blur["reason"] == "blurry"

    dark = _jpeg_bytes(ImageEnhance.Brightness(im).enhance(0.2))
    r_dark = client.post("/api/booklet/scan", files={"image": ("dark.jpg", dark, "image/jpeg")}).json()
    assert r_dark["ok"] is False and r_dark["reason"] == "dark"

    glare_im = im.copy()
    w, h = glare_im.size
    ImageDraw.Draw(glare_im).ellipse((w * 0.55, h * 0.3, w * 0.75, h * 0.55), fill=(255, 255, 255))
    r_glare = client.post("/api/booklet/scan", files={"image": ("glare.jpg", _jpeg_bytes(glare_im), "image/jpeg")}).json()
    assert r_glare["ok"] is False and r_glare["reason"] == "glare"


@pytest.mark.parametrize("area_share", [0.01, 0.02])
def test_booklet_scan_rejects_small_text_obscuring_glare(area_share):
    client = TestClient(app)
    im = Image.open("samples/booklets/case-07/page-01.jpg").convert("RGB")
    w, h = im.size
    spot_w, spot_h = w * area_share ** 0.5, h * area_share ** 0.5
    center_x, center_y = w * 0.65, h * 0.42
    ImageDraw.Draw(im).ellipse(
        (center_x - spot_w / 2, center_y - spot_h / 2,
         center_x + spot_w / 2, center_y + spot_h / 2),
        fill=(255, 255, 255),
    )

    result = client.post("/api/booklet/scan", files={
        "image": ("small-glare.jpg", _jpeg_bytes(im), "image/jpeg"),
    }).json()
    assert result["ok"] is False and result["reason"] == "glare"


@pytest.mark.parametrize("brightness", [1.2, 3.0])
def test_booklet_scan_rejects_globally_overexposed_pages(brightness):
    client = TestClient(app)
    im = Image.open("samples/booklets/case-07/page-01.jpg").convert("RGB")
    overexposed = _jpeg_bytes(ImageEnhance.Brightness(im).enhance(brightness))

    result = client.post("/api/booklet/scan", files={
        "image": ("overexposed.jpg", overexposed, "image/jpeg"),
    }).json()
    assert result["ok"] is False and result["reason"] == "glare"


def test_clean_booklet_samples_are_not_misclassified_as_glare():
    for sample in Path("samples/booklets").rglob("*.jpg"):
        result = clean_frame(sample.read_bytes())
        assert result["reason"] != "glare", sample
