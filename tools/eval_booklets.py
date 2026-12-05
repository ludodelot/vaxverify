"""Measure the booklet readers on hand-checked photos (accuracy per field + time).

Usage:
  python tools/eval_booklets.py <folder> [--python MODEL ...] [--java URL]

<folder> holds <name>.jpg + <name>.expected.json (same format as samples/*.expected.json).
Keep the organisers' booklets and their expected files OUTSIDE the repo: the data pack is internal.

--python MODEL  reads each photo with app/extract.py and that Ollama model (repeatable)
--json PATH     merge aggregate totals into PATH (quality.json) under the key 'reader'
--java URL      reads each photo with the Java service, e.g. http://127.0.0.1:8080/api/booklet
"""
import argparse
import json
from datetime import date
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import extract as X  # noqa: E402
from app.vaccines import match_vaccine  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from quality_json import DEFAULT as QUALITY_JSON, merge_quality  # noqa: E402


def truth_rows(expected: dict) -> list[dict]:
    return X.postprocess(expected)


def score(pred: list[dict], truth: list[dict]) -> dict:
    """Pair each true row with one predicted row (same date, else same product)."""
    used, hit_v, hit_d, hit_b, missed = set(), 0, 0, 0, 0
    for t in truth:
        best = None
        for j, p in enumerate(pred):
            if j in used:
                continue
            if t["date"] and p.get("date") == t["date"]:
                best = j
                break
            if best is None and p.get("product_name") and p.get("product_name") == t["product_name"]:
                best = j
        if best is None:
            missed += 1
            continue
        used.add(best)
        p = pred[best]
        hit_v += bool(p.get("antigens")) and sorted(p.get("antigens") or []) == sorted(t.get("antigens") or [])
        hit_d += p.get("date") == t["date"]
        tb = (t.get("batch") or "").upper().replace(" ", "")
        pb = (p.get("batch") or "").upper().replace(" ", "")
        hit_b += bool(tb) and tb == pb
    n_b = sum(1 for t in truth if t.get("batch"))
    return {"rows": len(truth), "antigen": hit_v, "date": hit_d, "batch": hit_b, "batch_rows": n_b,
            "missed": missed, "extra": max(0, len(pred) - len(used))}


def java_read(url: str, img: Path) -> list[dict]:
    r = httpx.post(url, files=[("image", (img.name, img.read_bytes(), "image/jpeg"))], timeout=300)
    r.raise_for_status()
    out = []
    for e in r.json()["entries"]:
        m = match_vaccine(e.get("raw_text") or "", e.get("page_ref"))
        out.append({**e, "antigens": m.get("antigens", []), "product_name": m.get("product_name")})
    return out


def run(name: str, reader, files: list[Path]) -> dict:
    tot = {"rows": 0, "antigen": 0, "date": 0, "batch": 0, "batch_rows": 0, "missed": 0, "extra": 0}
    secs, done, names = 0.0, 0, []
    print(f"\n=== {name} ===")
    for img in files:
        truth = truth_rows(json.loads(img.with_suffix(".expected.json").read_text(encoding="utf-8")))
        t0 = time.time()
        try:
            pred = reader(img)
        except Exception as e:  # noqa: BLE001
            print(f"{img.name:24s} ERROR {e}")
            continue
        dt = time.time() - t0
        secs += dt
        done += 1
        names.append(img.name)
        s = score(pred, truth)
        for k in tot:
            tot[k] += s[k]
        print(f"{img.name:24s} antigen {s['antigen']:2d}/{s['rows']:<2d} date {s['date']:2d}/{s['rows']:<2d} "
              f"batch {s['batch']:2d}/{s['batch_rows']:<2d} missed {s['missed']} extra {s['extra']}  {dt:5.1f}s")
    n = max(1, tot["rows"])
    print(f"TOTAL  antigen {tot['antigen'] / n:5.0%}  date {tot['date'] / n:5.0%}  "
          f"batch {tot['batch'] / max(1, tot['batch_rows']):5.0%}  missed {tot['missed']}  extra {tot['extra']}  "
          f"{secs / max(1, len(files)):5.1f}s per photo")
    # aggregate numbers + file names only: the booklets themselves are internal data
    return {"reader": name, "photos": names, "rows": tot["rows"],
            "antigen_pct": round(100 * tot["antigen"] / n), "date_pct": round(100 * tot["date"] / n),
            "batch_pct": round(100 * tot["batch"] / max(1, tot["batch_rows"])),
            "missed_rows": tot["missed"], "extra_rows": tot["extra"],
            "seconds_per_photo": round(secs / max(1, done), 1)}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", type=Path)
    ap.add_argument("--python", action="append", default=[], metavar="MODEL")
    ap.add_argument("--java", metavar="URL")
    ap.add_argument("--json", type=Path, metavar="PATH", nargs="?", const=QUALITY_JSON,
                    help="merge the totals under the key 'reader' of this quality.json")
    a = ap.parse_args()
    files = sorted(f for f in a.folder.glob("*.jpg") if f.with_suffix(".expected.json").exists())
    if not files:
        sys.exit(f"No <name>.jpg + <name>.expected.json pairs in {a.folder}")
    results = []
    for m in a.python:
        def read_py(img, m=m):
            X.MODEL = m
            return X.extract(img.read_bytes())["entries"]
        res = run(f"python · {m}", read_py, files)
        results.append({**res, "model": m, "settings": {"max_side": X.MAX_SIDE, "temperature": 0, "num_ctx": 8192}})
    if a.java:
        res = run(f"java · {a.java}", lambda img: java_read(a.java, img), files)
        results.append({**res, "model": "java service", "settings": {}})
    if a.json and results:
        merge_quality("reader", {"date": date.today().isoformat(), "readers": results}, a.json)
        print(f"written to {a.json}")


if __name__ == "__main__":
    main()
