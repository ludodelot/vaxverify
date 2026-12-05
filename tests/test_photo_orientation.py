"""Phone photos: pixels stored sideways + EXIF Orientation. The reader must get the page upright."""
import io

from PIL import Image

from app.main import _split_spread


def _phone_jpeg(upright: Image.Image, orientation: int = 6) -> bytes:
    side = upright.rotate(90, expand=True)
    exif = Image.Exif()
    exif[0x0112] = orientation
    buf = io.BytesIO()
    side.save(buf, "JPEG", exif=exif)
    return buf.getvalue()


def test_portrait_phone_photo_is_sent_upright_and_not_split():
    out = _split_spread(_phone_jpeg(Image.new("RGB", (1000, 1600), "white")), "image/jpeg")
    assert len(out) == 1
    assert Image.open(io.BytesIO(out[0][0])).size == (1000, 1600)


def test_plain_photo_is_sent_unchanged():
    buf = io.BytesIO()
    Image.new("RGB", (1000, 1600)).save(buf, "JPEG")
    raw = buf.getvalue()
    assert _split_spread(raw, "image/jpeg") == [(raw, "image/jpeg")]


def test_landscape_double_page_is_still_split():
    buf = io.BytesIO()
    Image.new("RGB", (2000, 1300)).save(buf, "JPEG")
    assert len(_split_spread(buf.getvalue(), "image/jpeg")) == 2
