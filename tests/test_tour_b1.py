"""Keep the offline training exchange aligned with the decision and Dosi engines."""
import json
from pathlib import Path

from app.fast_answer import answer_fast
from app.main import DecisionIn, decision


def test_training_snapshot_matches_product_rules():
    path = Path(__file__).resolve().parents[1] / "static/vv/data/tour-b1.json"
    fixture = json.loads(path.read_text(encoding="utf-8"))
    result = decision(DecisionIn(**fixture["request"]))
    assert json.loads(json.dumps(result, default=str)) == fixture["response"]
    for lang, exchange in fixture["dosi"].items():
        actual = answer_fast(exchange["question"], fixture["request"]["person"]["canton"], lang)
        assert actual["age"] == result["age"]
        answer = exchange["answer"]
        assert answer["mode"] == actual["mode"] == "rules"
        point = actual["points"][0]
        assert answer["short_answer"] == point["text"]
        source = point["quote_source"]
        assert answer["points"][0]["quote"] == point["quote"]
        assert answer["sources"][str(source)] == actual["sources"][source]
