"""Clean and upscale Dosi's WebP assets in place (stills + 8-frame strips).

Usage: python tools/enhance_mascot.py [static/vv/assets/mascot] [--scale 2]
The cut-outs from cut_strips.py have a hard 1-bit edge with a light fringe and are 350x420 per frame,
so they look soft and jagged when shown larger than ~175 px (kiosk, retina). This script:
 1. pads colour outward from the opaque body, so no light fringe can bleed into the edge;
 2. upscales colour with Lanczos and the alpha with a smoothed (anti-aliased) mask, pulled in by ~1 px
    to drop the fringe; the soft floor shadow keeps its partial alpha;
 3. applies a light unsharp mask and saves high-quality WebP (alpha lossless).
Run it once on the files produced by cut_strips.py; if the original high-resolution art is available,
re-cut from it instead (better than any upscale).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def dilate(mask, px):
    m = Image.fromarray((mask * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(2 * px + 1))
    return np.asarray(m) > 127


def pad_colour(rgb, core, region, rounds=6):
    """Give pixels in `region` (fringe + transparent) the average colour of nearby body pixels."""
    w = core.astype(np.float32)
    acc = rgb * w[..., None]
    def blur(a):
        p = np.pad(a, 1, mode="edge")
        return sum(p[i:i + a.shape[0], j:j + a.shape[1]] for i in range(3) for j in range(3))
    for _ in range(rounds):
        wsum = blur(w)
        csum = np.stack([blur(acc[..., c]) for c in range(3)], -1)
        fill = (w == 0) & (wsum > 0)
        acc[fill] = csum[fill] / wsum[fill][:, None]
        w = np.where(fill, 1.0, w)
    out = rgb.copy()
    m = region & (w > 0)
    out[m] = acc[m]
    return out


def enhance(path, scale):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb, alpha = a[..., :3], a[..., 3]
    core = alpha >= 0.98                       # Dosi's body (opaque)
    near = dilate(core, 3)                     # body + its 1-bit fringe
    region = (near & ~core) | (alpha < 0.02)   # recolour the fringe and empty pixels, never the floor shadow
    rgb = pad_colour(rgb, core, region)
    W, H = im.width * scale, im.height * scale
    col = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB").resize((W, H), Image.LANCZOS)
    col = col.filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
    # body alpha: anti-aliased, pulled in slightly to drop the light fringe
    body = Image.fromarray(core.astype(np.uint8) * 255, "L").resize((W, H), Image.LANCZOS)
    body = body.filter(ImageFilter.GaussianBlur(scale * 0.6))
    body = np.asarray(body.point(lambda v: max(0, min(255, int((v - 70) * 255 / 150)))), np.float32)
    # floor shadow: original partial alpha, away from the body edge
    shadow = np.where(near, 0, alpha * 255).astype(np.uint8)
    shadow = np.asarray(Image.fromarray(shadow, "L").resize((W, H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(scale * 0.5)), np.float32)
    alpha_new = np.maximum(body, shadow)
    out = Image.merge("RGBA", (*col.split(), Image.fromarray(alpha_new.astype(np.uint8), "L")))
    out.save(path, "WEBP", quality=92, alpha_quality=100, method=6)
    return im.size, out.size


if __name__ == "__main__":
    root = Path(sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "static/vv/assets/mascot")
    scale = int(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 2
    for p in sorted(root.glob("*.webp")) + sorted((root / "anim").glob("*.webp")):
        print(p.name, *enhance(p, scale))
