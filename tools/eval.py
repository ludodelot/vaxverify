"""Compare local vision models on the sample booklets (accuracy + speed).

Usage:  python tools/eval.py qwen3-vl:8b qwen2.5vl:7b gemma3:12b
Put the organisers' fictional scans in samples/ with a matching <name>.expected.json
(same format as the generated ones) to measure on real handwriting.
"""
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import extract as X  # noqa: E402

SAMPLES = Path(__file__).resolve().parent.parent / "samples"


def score(pred, truth):
    t = X.postprocess(truth)
    hits_v = hits_d = 0
    used = set()
    for te in t:
        # find best predicted row with same date or same product
        for j, pe in enumerate(pred):
            if j in used:
                continue
            if pe["date"] == te["date"] or (pe["product_name"] and pe["product_name"] == te["product_name"]):
                used.add(j)
                hits_v += pe["product_name"] == te["product_name"]
                hits_d += pe["date"] == te["date"]
                break
    n = len(t)
    return hits_v / n, hits_d / n, len(pred) - n


def main(models):
    for m in models:
        X.MODEL = m
        tot_v = tot_d = tot_t = 0
        files = sorted(SAMPLES.glob("*.jpg")) + sorted(SAMPLES.glob("*.png"))
        print(f"\n=== {m} ===")
        for img in files:
            gt = img.with_suffix(".expected.json")
            if not gt.exists():
                continue
            t0 = time.time()
            try:
                pred = X.extract(img.read_bytes())["entries"]
            except Exception as e:  # noqa: BLE001
                print(f"{img.name}: ERROR {e}")
                continue
            dt = time.time() - t0
            v, d, extra = score(pred, json.loads(gt.read_text()))
            tot_v += v; tot_d += d; tot_t += dt
            print(f"{img.name:32s} vaccine {v:5.0%}  date {d:5.0%}  extra rows {extra:+d}  {dt:5.1f}s")
        k = max(1, len([f for f in files if f.with_suffix('.expected.json').exists()]))
        print(f"AVERAGE  vaccine {tot_v/k:5.0%}  date {tot_d/k:5.0%}  {tot_t/k:5.1f}s per booklet")


if __name__ == "__main__":
    main(sys.argv[1:] or [os.environ.get("BOOKLET_MODEL", "qwen3-vl:8b")])
