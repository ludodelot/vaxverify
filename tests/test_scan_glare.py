import io
import math
from pathlib import Path

from PIL import Image, ImageDraw

from app.scan import clean_frame


def test_glare_rejects_small_localized_hotspot():
    path = "samples/booklets/case-07/page-01.jpg"
    with Image.open(path) as source:
        image = source.convert("RGB")
    width, height = image.size
    radius = (width * height * 0.02 / math.pi) ** 0.5
    ImageDraw.Draw(image).ellipse(
        (width * 0.65 - radius, height * 0.42 - radius,
         width * 0.65 + radius, height * 0.42 + radius),
        fill="white",
    )

    output = io.BytesIO()
    image.save(output, "JPEG", quality=92)
    result = clean_frame(output.getvalue())
    assert result["ok"] is False
    assert result["reason"] == "glare"


def test_clean_booklet_pages_have_no_glare_hotspots():
    pages = sorted(Path("samples/booklets").glob("**/*.jpg"))
    assert len(pages) == 16
    for path in pages:
        result = clean_frame(path.read_bytes())
        assert result["metrics"]["glare"] == 0, path
