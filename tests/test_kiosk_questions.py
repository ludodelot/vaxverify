"""The kiosk asks what the counter asks, and the API accepts every key it sends."""
import re
from pathlib import Path
from typing import get_args

from app.kiosk import Question

VV = Path(__file__).resolve().parent.parent / "static/vv/features"


def keys(name, pattern):
    return set(re.findall(pattern, re.search(pattern_block[name], (VV / name).read_text(encoding="utf-8"), re.S).group(0)))


pattern_block = {"core-x.js": r"const Q = \[.*?\];", "kiosk.js": r"function questions\(\) \{.*?\n  \}"}


def test_kiosk_asks_every_counter_safety_question():
    counter = keys("core-x.js", r'\["(\w+)", "s_')
    kiosk = keys("kiosk.js", r'"(immuno|pregnant|postexp|basic_dt|wound)"')
    assert counter == kiosk
    assert counter <= set(get_args(Question))


def test_api_accepts_every_tree_question_the_kiosk_sends():
    tree = set(re.findall(r'kiosk: "(\w+)"', (VV / "tree-questions.js").read_text(encoding="utf-8")))
    assert tree and tree <= set(get_args(Question))


def test_tree_questions_use_facts_the_engine_reads():
    from dataclasses import fields
    from app.tree import CORE, Facts
    names = {f.name for f in fields(Facts)}
    for fact in re.findall(r'fact: "([\w.]+)"', (VV / "tree-questions.js").read_text(encoding="utf-8")):
        if fact.startswith("risk."):
            assert fact[5:] in CORE, fact
        else:
            assert fact in names, fact
