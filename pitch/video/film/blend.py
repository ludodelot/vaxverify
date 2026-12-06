"""Blend motion-blur subframes and downscale 4K → 1080p (Lanczos).

python blend.py <in_dir> <out_dir> <n_frames> [workers]
Input: f00000.png (static frame) or f00000_s0..sN.png (subframes, averaged in linear light).
Output: out_dir/f00000.png at 1920×1080.
"""
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

IN, OUT, N = sys.argv[1], sys.argv[2], int(sys.argv[3])
WORKERS = int(sys.argv[4]) if len(sys.argv) > 4 else 8
EXT = os.environ.get('EXT', 'png')


def to_lin(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def to_srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055) * 255.0


def job(f):
    name = f'f{f:05d}'
    dst = os.path.join(OUT, name + '.png')
    if os.path.exists(dst):
        return
    single = os.path.join(IN, f'{name}.{EXT}')
    if os.path.exists(single):
        im = Image.open(single).convert('RGB')
    else:
        subs = []
        s = 0
        while os.path.exists(os.path.join(IN, f'{name}_s{s}.{EXT}')):
            subs.append(os.path.join(IN, f'{name}_s{s}.{EXT}'))
            s += 1
        if not subs:
            print('missing', name, flush=True)
            return
        acc = None
        for p in subs:
            a = to_lin(np.asarray(Image.open(p).convert('RGB'), dtype=np.float32))
            acc = a if acc is None else acc + a
        im = Image.fromarray(to_srgb(acc / len(subs)).round().astype(np.uint8))
    if im.width != 1920:
        im = im.resize((1920, 1080), Image.LANCZOS)
    im.save(dst, compress_level=1)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with Pool(WORKERS) as pool:
        for i, _ in enumerate(pool.imap_unordered(job, range(N), chunksize=8)):
            if i % 500 == 0:
                print('blend', i, flush=True)
