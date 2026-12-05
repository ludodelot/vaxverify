"""Cut Dosi's animation strips and expression grid into WebP files that share one canvas.

Usage: python tools/cut_strips.py [downloads_dir] [out_dir]
 - 8-frame strips -> <out>/anim/<action>.webp (horizontal sprite sheet, 8 frames)
 - 4x4 expression grid -> <out>/dosi-<state>.webp (still, same canvas as the sprites)
Alignment rules (the source art wobbles from frame to frame):
 - each frame is centred horizontally on its BODY (head + coat, no sparkles, no "?", no shadow);
 - the body width of every strip is normalised to the same size using the strip's median posture, so only
   deliberate squash and stretch remain; stills use one factor taken from the idle cell;
 - vertical position is NOT normalised per frame: a strip only gets one constant shift so its floor shadow sits on
   the common ground line (jumps keep their height).
Frames with defects are replaced by a neighbour (REPLACE).
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from cut_mascot import cut_cell  # noqa: E402

DL = "~/Downloads"
STRIPS = {
    "idle": "Mint Pharmacist Breathing Cycle.png",
    "talking": "Pharmacy Mascot Talking Sequence.png",
    "thinking": "Pharmacist Mascot Thought Bubble Animation.png",
    "happy": "Eight-Frame Pharmacist Mascot Bounce.png",
    "celebrate": "Pharmacist Mascot Celebration Jump Sequence.png",
    "hello": "Hello Hop Pharmacist Sprite Strip.png",
    "unsure": "Puzzled Doctor Blob Sequence.png",
    "oops": "Capsule Pharmacist Recovery Sequence.png",
}
GRID = "Mint Medic Mascots_ 16 Expressions.png"
GRID_STATES = ["idle", "blink", "talk-a", "talk-b", "thinking", "curious", "listening", "pointing",
               "happy", "celebrate", "unsure", "careful", "oops", "hello", "sleepy", "sleeping"]
STILLS = ["idle", "curious", "listening", "pointing", "careful", "sleepy", "sleeping"]
FRAMES = 8
MARGIN = 10
# action -> {frame: neighbour frame to show instead}; filled after reviewing every frame
REPLACE = {}


def largest(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask, bool)
    best = []
    for y0, x0 in zip(*np.where(mask)):
        if seen[y0, x0]:
            continue
        comp, q = [], deque([(y0, x0)])
        seen[y0, x0] = True
        while q:
            y, x = q.popleft(); comp.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; q.append((ny, nx))
        if len(comp) > len(best):
            best = comp
    out = np.zeros_like(mask)
    for y, x in best:
        out[y, x] = True
    return out


def body_box(rgb, alpha):
    """Bounding box (x0, x1, y0, y1) of head + coat only."""
    rgb = rgb.astype(int)
    lum = rgb.mean(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    solid = alpha > 200
    coat = solid & (lum >= 236) & (sat < 14)
    mint = solid & (sat >= 25) & (rgb[..., 1] > rgb[..., 0] + 12)
    m = largest(coat) | largest(mint)
    ys, xs = np.where(m)
    return int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())


def round_left_eye(out):
    """In the thinking strip the left eye is drawn as a thin comma. Repaint it as a small round dot
    (0.8x the area-equivalent radius of the right eye) on the local head colour."""
    from PIL import ImageDraw
    rgb = out[..., :3].astype(int)
    dark = (rgb.mean(axis=2) < 120) & (out[..., 3] > 200)
    comps, work = [], dark.copy()
    for _ in range(8):
        if not work.any():
            break
        c = largest(work)
        work &= ~c
        ring = _dilate(c, 4) & ~_dilate(c, 1) & (out[..., 3] > 200)
        mint = (rgb.max(axis=2) - rgb.min(axis=2) >= 20) & (rgb[..., 1] > rgb[..., 0] + 8)
        if c.sum() >= 2 and ring.any() and mint[ring].mean() > 0.7:  # an eye: surrounded by head colour
            comps.append(c)
    if not comps:
        return out
    comps.sort(key=lambda c: -c.sum())
    right = comps[0]
    rx = np.where(right)[1].mean()
    ry = np.where(right)[0].mean()
    far = [c for c in comps[1:] if rx - np.where(c)[1].mean() > 15 and abs(np.where(c)[0].mean() - ry) < 25]
    if not far:
        return out
    left = far[0]
    if left.sum() > 0.6 * right.sum():
        return out
    ly, lx = np.where(left)
    ring = _dilate(left, 5) & ~_dilate(left, 2) & ~dark
    fill = np.median(out[..., :3][ring], axis=0) if ring.any() else np.array([170, 215, 190])
    out = out.copy()
    out[_dilate(left, 2)] = [*fill.astype(np.uint8), 255]
    r = 0.8 * np.sqrt(right.sum() / np.pi)
    cy, cx = ly.mean(), lx.mean()
    k = 4
    patch = Image.new("L", (int(2 * r + 8) * k, int(2 * r + 8) * k), 0)
    ImageDraw.Draw(patch).ellipse([4 * k, 4 * k, (4 + 2 * r) * k, (4 + 2 * r) * k], fill=255)
    patch = np.array(patch.resize((patch.width // k, patch.height // k), Image.LANCZOS)).astype(float) / 255
    y0, x0 = int(round(cy - patch.shape[0] / 2)), int(round(cx - patch.shape[1] / 2))
    reg = out[y0:y0 + patch.shape[0], x0:x0 + patch.shape[1], :3].astype(float)
    reg[:] = reg * (1 - patch[..., None]) + np.array([14, 28, 22]) * patch[..., None]
    out[y0:y0 + patch.shape[0], x0:x0 + patch.shape[1], :3] = reg.astype(np.uint8)
    return out


def _dilate(mask, r):
    from PIL import ImageFilter
    return np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1))) > 127


def resize(arr, s):
    if abs(s - 1) < 0.004:
        return arr
    im = Image.fromarray(arr, "RGBA").convert("RGBa")
    im = im.resize((round(arr.shape[1] * s), round(arr.shape[0] * s)), Image.LANCZOS)
    return np.array(im.convert("RGBA"))


class Frame:
    def __init__(self, rgb, fix_eyes=False):
        self.out, _core, _shadow = cut_cell(rgb)
        if fix_eyes:
            self.out = round_left_eye(self.out)
        self.box = body_box(rgb, self.out[..., 3])
        ys, _ = np.where(self.out[..., 3] > 40)
        self.bottom = int(ys.max())          # soft end of the floor shadow
        self.width = self.box[1] - self.box[0] + 1
        self.cx = (self.box[0] + self.box[1]) / 2

    def scaled(self, s):
        f = Frame.__new__(Frame)
        f.out = resize(self.out, s)
        f.cx, f.bottom, f.width = self.cx * s, self.bottom * s, self.width * s
        return f


def read_strip(path, fix_eyes=False):
    im = np.array(Image.open(Path(path).expanduser()).convert("RGB"))
    sw = im.shape[1] // FRAMES
    return [Frame(im[:, i * sw:(i + 1) * sw], fix_eyes) for i in range(FRAMES)]


def read_grid(path):
    im = np.array(Image.open(Path(path).expanduser()).convert("RGB"))
    ch, cw = im.shape[0] // 4, im.shape[1] // 4
    return {n: Frame(im[(i // 4) * ch:(i // 4 + 1) * ch, (i % 4) * cw:(i % 4 + 1) * cw]) for i, n in enumerate(GRID_STATES)}


def extent(f, ground):
    ys, xs = np.where(f.out[..., 3] > 20)
    return f.cx - xs.min(), xs.max() - f.cx, ground - ys.min(), ys.max() - ground


def main(src=DL, out_dir="static/vv/assets/mascot"):
    src = Path(src).expanduser()
    strips = {n: read_strip(src / f, fix_eyes=(n == "thinking")) for n, f in STRIPS.items()}
    grid = read_grid(src / GRID)
    neutral = {n: float(np.median([f.width for f in fr])) for n, fr in strips.items()}
    w0 = float(np.median(list(neutral.values())))
    scaled = {n: [f.scaled(w0 / neutral[n]) for f in fr] for n, fr in strips.items()}
    for n, fixes in REPLACE.items():
        for i, j in fixes.items():
            scaled[n][i] = scaled[n][j]
    gscale = w0 / grid["idle"].width
    stills = {n: grid[n].scaled(gscale) for n in STILLS}
    grounds = {n: float(np.median([f.bottom for f in fr])) for n, fr in scaled.items()}
    half = top = bot = 0
    for n, fr in scaled.items():
        for f in fr:
            l, r, t, b = extent(f, grounds[n])
            half, top, bot = max(half, l, r), max(top, t), max(bot, b)
    for n, f in stills.items():
        l, r, t, b = extent(f, f.bottom)
        half, top, bot = max(half, l, r), max(top, t), max(bot, b)
    half = int(np.ceil(half)) + MARGIN
    W, H = 2 * half, int(np.ceil(top + bot)) + 2 * MARGIN
    gy = H - int(np.ceil(bot)) - MARGIN
    out = Path(out_dir)
    (out / "anim").mkdir(parents=True, exist_ok=True)

    def paste(canvas, f, x, ground):
        canvas.alpha_composite(Image.fromarray(f.out, "RGBA"), (round(x - f.cx + half), round(gy - ground)))

    for n, fr in scaled.items():
        sheet = Image.new("RGBA", (W * FRAMES, H), (0, 0, 0, 0))
        for i, f in enumerate(fr):
            c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            paste(c, f, 0, grounds[n])
            sheet.alpha_composite(c, (i * W, 0))
        sheet.save(out / "anim" / f"{n}.webp", quality=82, method=6, exact=True)
    for n, f in stills.items():
        c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        paste(c, f, 0, f.bottom)
        c.save(out / f"dosi-{n}.webp", quality=85, method=6, exact=True)
    print(f"frame {W}x{H}, ground y={gy}, body width {w0:.0f}px, grid factor {gscale:.2f}, strip factors "
          + ", ".join(f"{n} {w0 / neutral[n]:.2f}" for n in neutral))


if __name__ == "__main__":
    main(*sys.argv[1:])
