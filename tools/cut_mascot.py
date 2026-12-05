"""Cut the 4x4 Dosi expression grid into one transparent PNG per state.

Usage: python tools/cut_mascot.py "<grid.png>" [out_dir]
Same canvas size and same ground line for every state, so Dosi does not jump on state changes.
Background: flood fill from each cell border with a low tolerance (the white coat is almost the
background colour, so no global colour distance). The soft floor shadow is kept as semi-transparent.
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

STATES = ["idle", "blink", "talk-a", "talk-b", "thinking", "curious", "listening", "pointing",
          "happy", "celebrate", "unsure", "careful", "oops", "hello", "sleepy", "sleeping"]
TOL = 5          # max channel distance to the cell border colour for background
CLOSE = 14
CORE_GROW = 5    # px around the opaque body that stay opaque (shaded coat rim)
MARGIN = 14


def flood_background(rgb, bg):
    h, w, _ = rgb.shape
    near = (np.abs(rgb - bg).max(axis=2) <= TOL)
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return seen


def erode(mask, r):
    img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(2 * r + 1))
    return np.array(img) > 127


def dilate(mask, r):
    img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1))
    return np.array(img) > 127


def cut_cell(cell):
    rgb = cell.astype(int)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    is_bg = flood_background(rgb, bg)
    fg = ~is_bg
    fg = erode(dilate(fg, 3), 3) | fg  # closing: fills hairline leaks of the flood into low-contrast coat edges
    is_bg = ~fg
    # The floor shadow touches the coat and has the same grey as its shaded rim, so it cannot be
    # told apart by colour: it stays in the PNG as part of the picture. The UI puts Dosi on a
    # stage of the grid's own background colour (see mascot.css), where the shadow blends in.
    alpha = np.array(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)))
    alpha[is_bg & ~dilate(fg, 1)] = 0
    out = np.dstack([cell, alpha]).astype(np.uint8)
    lum = rgb.mean(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    core = fg & ((lum < bg.mean() - 12) | (sat >= 22))
    shadow = fg & ~erode(dilate(core, 14), 14) & (lum < bg.mean() - 3)
    return out, core, shadow


def main(src, out_dir="static/vv/assets/mascot"):
    img = np.array(Image.open(src).convert("RGB"))
    h, w, _ = img.shape
    ch, cw = h // 4, w // 4
    cells = []
    for i in range(16):
        r, c = divmod(i, 4)
        cell = img[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        out, core, shadow = cut_cell(cell)
        ys, xs = np.where(core)
        sy, _ = np.where(shadow)
        ground = int(sy.max()) if sy.size else int(ys.max())
        cells.append((out, int(xs.min()), int(xs.max()), int(ys.min()), ground))
    top = max(c[4] - c[3] for c in cells)
    # sparkles / question marks live in the alpha beyond the core bbox: measure the full extent too
    ext_l = ext_r = 0
    for out, x0, x1, y0, g in cells:
        yy, xx = np.where(out[..., 3] > 20)
        cx = (x0 + x1) // 2
        ext_l = max(ext_l, cx - xx.min()); ext_r = max(ext_r, xx.max() - cx)
    top_ext = max(g - np.where(c[0][..., 3] > 20)[0].min() for c in cells for g in [c[4]])
    half = max(ext_l, ext_r) + MARGIN
    W, H = 2 * half, top_ext + 2 * MARGIN
    Path(out_dir).mkdir(parents=True, exist_ok=True)
    for name, (out, x0, x1, y0, g) in zip(STATES, cells):
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        cx = (x0 + x1) // 2
        crop = Image.fromarray(out)
        # ground line of every state at H - MARGIN, body centre at W / 2
        canvas.alpha_composite(crop, (half - cx, H - MARGIN - g))
        canvas.save(Path(out_dir) / f"dosi-{name}.png", optimize=True)
    print(f"{W}x{H}", *STATES)


if __name__ == "__main__":
    main(*sys.argv[1:])
