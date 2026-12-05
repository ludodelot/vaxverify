"""Clean up one camera frame of a vaccination booklet before it is read.

Runs entirely in memory: the frame is decoded, analysed and re-encoded, nothing is written.

1. Find the booklet outline (largest convex 4-corner shape) and straighten it with a
   perspective warp, so the reader sees a flat, tightly cropped spread.
2. Check the result: blurry, glare spot or too dark -> refuse with a short reason so the
   camera can try again instead of sending a bad photo to the model.

OpenCV is used when available; without it the frame is kept as sent (the browser already
cropped it to the guide frame) and only the quality checks run, on numpy.
"""
from __future__ import annotations

import io

import numpy as np
from PIL import Image, ImageOps

try:  # optional: the app keeps working without it
    import cv2
except ImportError:  # pragma: no cover - depends on the environment
    cv2 = None

ANALYSIS_MAX = 1000  # px, longest side used for detection and quality checks
OUT_MAX = 2400  # px, longest side of the cleaned photo (same cap as the browser capture)
MIN_OUTLINE_AREA = 0.30  # outline must cover this share of the frame to be trusted
MIN_SHARPNESS = 30.0  # variance of the Laplacian on the 1000-px grey image (sharp samples >= 140, 3-px blur <= 24)
MIN_BRIGHTNESS = 50.0  # mean grey level (0-255)
GLARE_LEVEL = 250  # grey level counted as blown out
GLARE_CELL_SHARE = 0.80  # a grid cell this blown out is a glare spot...
GLARE_PAGE_MEDIAN = 235  # ...when the page itself is not blown out overall
GLARE_PAGE_CLIPPED_SHARE = 0.30  # a globally bright page with this much clipping is unreadable
GLARE_HOTSPOT_GRID = 20
GLARE_HOTSPOT_LEVEL = 254  # nearly complete clipping separates specular glare from white ink
GLARE_HOTSPOT_CELL_SHARE = 0.80


def _order_corners(pts: np.ndarray) -> np.ndarray:
    """Top-left, top-right, bottom-right, bottom-left."""
    pts = pts.reshape(4, 2).astype(np.float32)
    s = pts.sum(axis=1)
    d = np.diff(pts, axis=1).ravel()
    return np.array([pts[np.argmin(s)], pts[np.argmin(d)], pts[np.argmax(s)], pts[np.argmax(d)]], dtype=np.float32)


MAX_OUTLINE_AREA = 0.97  # bigger than this is the frame itself, not the booklet
MIN_RECTANGULARITY = 0.88  # hull area / its minimum-area rectangle


def _contours(mask: np.ndarray, mode: int) -> list:
    found = cv2.findContours(mask, mode, cv2.CHAIN_APPROX_SIMPLE)
    return list(found[0] if len(found) == 2 else found[1])


def _quad(hull: np.ndarray) -> np.ndarray:
    perimeter = cv2.arcLength(hull, True)
    for eps in (0.02, 0.03, 0.04, 0.05):
        approx = cv2.approxPolyDP(hull, eps * perimeter, True)
        if len(approx) == 4 and cv2.isContourConvex(approx):
            return _order_corners(approx)
    # Rounded corners or a thumb on the edge: the minimum-area rectangle is a safe fallback.
    return _order_corners(cv2.boxPoints(cv2.minAreaRect(hull)))


def find_outline(gray: np.ndarray) -> np.ndarray | None:
    """Corners of the booklet in `gray` (pixel coordinates), or None if no clear outline.

    Two kinds of candidates: closed edge outlines (works on plain tables) and the bright paper
    area (works on textured tables such as wood grain, where edges are everywhere). The largest
    candidate that is clearly rectangular and smaller than the frame wins."""
    if cv2 is None:
        return None
    h, w = gray.shape
    frame = float(w * h)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    kernel = np.ones((5, 5), np.uint8)
    edges = cv2.dilate(cv2.Canny(blur, 40, 120), kernel, iterations=1)
    _, paper = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    paper = cv2.morphologyEx(paper, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    candidates = _contours(edges, cv2.RETR_LIST) + _contours(paper, cv2.RETR_EXTERNAL)

    best, best_area = None, 0.0
    for contour in candidates:
        hull = cv2.convexHull(contour)
        area = float(cv2.contourArea(hull))
        if not MIN_OUTLINE_AREA * frame <= area <= MAX_OUTLINE_AREA * frame or area <= best_area:
            continue
        (_, _), (rw, rh), _ = cv2.minAreaRect(hull)
        if rw * rh <= 0 or area / (rw * rh) < MIN_RECTANGULARITY:
            continue
        x, y, bw, bh = cv2.boundingRect(hull)
        if x <= 1 and y <= 1 and x + bw >= w - 1 and y + bh >= h - 1 and area > 0.9 * frame:
            continue  # touches all four borders: the frame, not the booklet
        best, best_area = hull, area
    return None if best is None else _quad(best)


def _warp(img: np.ndarray, corners: np.ndarray) -> np.ndarray:
    tl, tr, br, bl = corners
    width = int(max(np.linalg.norm(tr - tl), np.linalg.norm(br - bl)))
    height = int(max(np.linalg.norm(bl - tl), np.linalg.norm(br - tr)))
    scale = min(1.0, OUT_MAX / max(width, height, 1))
    width, height = max(1, int(width * scale)), max(1, int(height * scale))
    target = np.array([[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]], dtype=np.float32)
    matrix = cv2.getPerspectiveTransform(corners.astype(np.float32), target)
    return cv2.warpPerspective(img, matrix, (width, height), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def _grey_small(img: np.ndarray) -> tuple[np.ndarray, float]:
    """Grey copy with the longest side at ANALYSIS_MAX, and the factor used."""
    h, w = img.shape[:2]
    factor = min(1.0, ANALYSIS_MAX / max(h, w))
    pil = Image.fromarray(img).convert("L")
    if factor < 1:
        pil = pil.resize((max(1, round(w * factor)), max(1, round(h * factor))), Image.Resampling.LANCZOS)
    return np.asarray(pil, dtype=np.uint8), factor


def sharpness(gray: np.ndarray) -> float:
    """Variance of the Laplacian: low on blurred photos, high on crisp text and lines."""
    g = gray.astype(np.float32)
    if cv2 is not None:
        return float(cv2.Laplacian(g, cv2.CV_32F).var())
    lap = g[1:-1, :-2] + g[1:-1, 2:] + g[:-2, 1:-1] + g[2:, 1:-1] - 4 * g[1:-1, 1:-1]
    return float(lap.var())


def glare_share(gray: np.ndarray, grid: int = 8) -> float:
    """Share of blown-out cells, including compact adjacent cells (a local reflection)."""
    if float(np.median(gray)) >= GLARE_PAGE_MEDIAN:
        clipped = float((gray >= GLARE_LEVEL).mean())
        # Distinguish a bright paper background from a globally overexposed page: the
        # latter loses detail across a substantial share of the image.
        return clipped if clipped >= GLARE_PAGE_CLIPPED_SHARE else 0.0
    h, w = gray.shape
    hot = 0
    for gy in range(grid):
        for gx in range(grid):
            cell = gray[gy * h // grid:(gy + 1) * h // grid, gx * w // grid:(gx + 1) * w // grid]
            if cell.size and float((cell >= GLARE_LEVEL).mean()) >= GLARE_CELL_SHARE:
                hot += 1
    share = hot / (grid * grid)

    # A small reflection can cover less than 80% of any 8x8 cell. At a finer scale,
    # two touching, nearly fully saturated cells identify a localized hotspot while
    # ignoring isolated white print and the larger rectangular highlights in samples.
    fine_hot = np.zeros((GLARE_HOTSPOT_GRID, GLARE_HOTSPOT_GRID), dtype=bool)
    for gy in range(GLARE_HOTSPOT_GRID):
        for gx in range(GLARE_HOTSPOT_GRID):
            cell = gray[
                gy * h // GLARE_HOTSPOT_GRID:(gy + 1) * h // GLARE_HOTSPOT_GRID,
                gx * w // GLARE_HOTSPOT_GRID:(gx + 1) * w // GLARE_HOTSPOT_GRID,
            ]
            fine_hot[gy, gx] = bool(
                cell.size and float((cell >= GLARE_HOTSPOT_LEVEL).mean()) >= GLARE_HOTSPOT_CELL_SHARE
            )
    adjacent = (
        np.any(fine_hot[:, :-1] & fine_hot[:, 1:])
        or np.any(fine_hot[:-1, :] & fine_hot[1:, :])
        or np.any(fine_hot[:-1, :-1] & fine_hot[1:, 1:])
        or np.any(fine_hot[1:, :-1] & fine_hot[:-1, 1:])
    )
    if adjacent:
        share = max(share, 1 / (grid * grid))
    return share


def clean_frame(raw: bytes) -> dict:
    """Straighten, crop and check one frame. Returns metrics, a reason if refused, and the JPEG."""
    with Image.open(io.BytesIO(raw)) as opened:
        pil = ImageOps.exif_transpose(opened).convert("RGB")
    img = np.asarray(pil)
    del pil
    gray, factor = _grey_small(img)
    corners = find_outline(gray)
    outline = None
    if corners is not None:
        full = corners / factor
        page = _warp(img, full)
        h, w = img.shape[:2]
        outline = [[round(float(x) / w, 4), round(float(y) / h, 4)] for x, y in full]
    else:
        page = img
        h, w = page.shape[:2]
        if max(h, w) > OUT_MAX:
            k = OUT_MAX / max(h, w)
            page = np.asarray(Image.fromarray(page).resize((round(w * k), round(h * k)), Image.Resampling.LANCZOS))
    del img

    check, _ = _grey_small(page)
    metrics = {
        "sharpness": round(sharpness(check), 1),
        "brightness": round(float(check.mean()), 1),
        "glare": round(glare_share(check), 3),
    }
    reason = None
    if metrics["brightness"] < MIN_BRIGHTNESS:
        reason = "dark"
    elif metrics["glare"] > 0:
        reason = "glare"
    elif metrics["sharpness"] < MIN_SHARPNESS:
        reason = "blurry"

    buf = io.BytesIO()
    Image.fromarray(page).save(buf, "JPEG", quality=92)
    ph, pw = page.shape[:2]
    return {
        "ok": reason is None,
        "reason": reason,
        "outline": outline,
        "straightened": outline is not None,
        "width": pw,
        "height": ph,
        "metrics": metrics,
        "image": buf.getvalue(),
    }
