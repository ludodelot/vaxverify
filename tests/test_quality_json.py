"""quality.json: the reader and assistant blocks are merged without overwriting each other."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from quality_json import merge_quality  # noqa: E402


def test_merge_keeps_other_keys(tmp_path):
    p = tmp_path / "quality.json"
    merge_quality("assistant", {"summary": {"median_seconds": 30}}, p)
    merge_quality("reader", {"readers": [{"antigen_pct": 90}]}, p)
    d = json.loads(p.read_text())
    assert d["assistant"]["summary"]["median_seconds"] == 30 and d["reader"]["readers"][0]["antigen_pct"] == 90
    merge_quality("assistant", {"summary": {"median_seconds": 25}}, p)
    d = json.loads(p.read_text())
    assert d["assistant"]["summary"]["median_seconds"] == 25 and "reader" in d


def test_merge_survives_broken_file(tmp_path):
    p = tmp_path / "q.json"
    p.write_text("{nope")
    merge_quality("reader", {"x": 1}, p)
    assert json.loads(p.read_text()) == {"reader": {"x": 1}}


def test_summarise_and_percentile():
    import ask_eval
    rows = [{"seconds": s, "verified_points": v, "dropped_points": 1} for s, v in ((10, 1), (20, 0), (30, 2))]
    out = ask_eval.summarise(rows, [{"same_sources": True}, {"same_sources": False}])
    assert out["median_seconds"] == 20 and out["pct_with_verified_citation"] == 67
    assert out["pct_pairs_same_sources"] == 50 and out["dropped_points_total"] == 3
