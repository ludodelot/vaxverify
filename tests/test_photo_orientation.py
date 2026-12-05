"""Phone photos: pixels stored sideways + EXIF Orientation. The reader must get the page upright."""
import io

import pytest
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


def _webcam_frame(size, page_size):
    """A dark desk filling a landscape webcam frame, one bright portrait page in the middle."""
    frame = Image.new("RGB", size, (90, 60, 35))
    page = Image.new("RGB", page_size, (245, 240, 225))
    frame.paste(page, ((size[0] - page_size[0]) // 2, (size[1] - page_size[1]) // 2))
    buf = io.BytesIO()
    frame.save(buf, "JPEG")
    return buf.getvalue()


def test_single_page_in_4_3_webcam_frame_is_cropped_not_split():
    out = _split_spread(_webcam_frame((1280, 960), (560, 860)), "image/jpeg")
    assert len(out) == 1
    w, h = Image.open(io.BytesIO(out[0][0])).size
    assert h > w and w < 700  # cropped to the page, rows kept whole


def test_single_page_in_16_9_webcam_frame_is_cropped_not_split():
    assert len(_split_spread(_webcam_frame((1280, 720), (440, 660)), "image/jpeg")) == 1


def test_open_booklet_on_desk_is_still_split():
    assert len(_split_spread(_webcam_frame((1920, 1404), (1650, 1180)), "image/jpeg")) == 2


def test_heic_photo_is_converted_to_jpeg_for_the_reader():
    pytest.importorskip("pillow_heif")
    buf = io.BytesIO()
    Image.new("RGB", (900, 1400), "white").save(buf, "HEIF")
    out = _split_spread(buf.getvalue(), "image/heic")
    assert len(out) == 1 and out[0][1] == "image/jpeg"
    assert Image.open(io.BytesIO(out[0][0])).format == "JPEG"
