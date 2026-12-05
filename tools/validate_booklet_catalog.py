"""Validate the grouped multi-photo booklet sample catalog."""
import json
import sys
from pathlib import Path, PurePosixPath

from PIL import Image, UnidentifiedImageError

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "samples/booklets/catalog.json"
ALLOWED_LAYOUTS = {"single", "spread"}


def validate_catalog(catalog, root: Path = ROOT) -> list[str]:
    errors = []
    if not isinstance(catalog, dict):
        return ["Catalog root must be an object"]
    try:
        schema_version = catalog.get("schema_version")
    except AttributeError:
        return ["Catalog root must be an object"]
    if schema_version != 1:
        errors.append("schema_version must be 1")
    booklets = catalog.get("booklets")
    if not isinstance(booklets, list) or not booklets:
        return errors + ["booklets must be a non-empty list"]

    ids, files = set(), set()
    for index, booklet in enumerate(booklets, 1):
        if not isinstance(booklet, dict):
            errors.append(f"Booklet {index} must be an object")
            continue
        booklet_id = booklet.get("id")
        if not isinstance(booklet_id, str) or not booklet_id or booklet_id in ids:
            errors.append(f"Booklet ID is missing or duplicated: {booklet_id!r}")
        else:
            ids.add(booklet_id)
        label = booklet_id if isinstance(booklet_id, str) and booklet_id else f"booklet {index}"
        pages = booklet.get("pages")
        if not isinstance(pages, list) or not 1 <= len(pages) <= 4:
            errors.append(f"{label}: pages must contain between 1 and 4 photos")
            continue
        for index, page in enumerate(pages, 1):
            if not isinstance(page, dict):
                errors.append(f"{label} page {index}: must be an object")
                continue
            rel = page.get("file")
            posix = PurePosixPath(rel) if isinstance(rel, str) else None
            if not posix or posix.is_absolute() or "\\" in rel or ".." in posix.parts or posix.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
                errors.append(f"{label} page {index}: invalid relative image path {rel!r}")
                continue
            if rel in files:
                errors.append(f"Image is listed more than once: {rel}")
            files.add(rel)
            path = root / "samples/booklets" / Path(*posix.parts)
            if not path.is_file():
                errors.append(f"{label} page {index}: missing image {rel}")
                continue
            layout = page.get("layout")
            if not isinstance(layout, str) or layout not in ALLOWED_LAYOUTS:
                errors.append(f"{label} page {index}: layout must be single or spread")
                continue
            try:
                with Image.open(path) as image:
                    image.verify()
                with Image.open(path) as image:
                    width, height = image.size
                if layout == "spread" and width <= height:
                    errors.append(f"{label} page {index}: spread should be landscape ({width}x{height})")
                if layout == "single" and height <= width:
                    errors.append(f"{label} page {index}: single page should be portrait ({width}x{height})")
            except (OSError, UnidentifiedImageError) as exc:
                errors.append(f"{label} page {index}: unreadable image {rel} ({exc})")
    return errors


def validate() -> list[str]:
    try:
        catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"Cannot read catalog: {exc}"]
    return validate_catalog(catalog)


if __name__ == "__main__":
    problems = validate()
    if problems:
        print("\n".join(f"ERROR: {item}" for item in problems), file=sys.stderr)
        raise SystemExit(1)
    print(f"Booklet catalog is valid: {CATALOG.relative_to(ROOT)}")
