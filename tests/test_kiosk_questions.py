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
