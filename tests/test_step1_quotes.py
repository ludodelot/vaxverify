"""Code guardrail of the counter assistant: a point is only shown if its quote is in a cited source.
No Ollama needed: only the checking functions of model/step1.py are tested."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "model"))

import step1  # noqa: E402

SRC = [
    {"text": "Die Impfung gegen Herpes zoster wird allen Personen ab 65 Jahren empfohlen. "
             "Sie besteht aus zwei Dosen im Abstand von 2 Mo-\nnaten."},
    {"text": "Kanton ZH; Influenza: allowed in pharmacies; minimum age 16."},
]


def point(quote, sources=(1,), quote_source=1):
    return {"text": "x", "sources": list(sources), "quote": quote,
            "quote_source": quote_source, "reasoning": "r"}


def test_exact_quote_is_accepted():
    assert step1.verify_point(point("allen Personen ab 65 Jahren empfohlen"), SRC) is None


def test_spacing_hyphenation_case_and_quote_marks_do_not_matter():
    pt = point("«zwei Dosen im Abstand von 2 Monaten»")
    assert step1.verify_point(pt, SRC) is None
    assert pt["quote"] == "zwei Dosen im Abstand von 2 Monaten"


def test_ellipsis_skips_words_but_order_must_hold():
    assert step1.verify_point(point("Herpes zoster ... ab 65 Jahren empfohlen"), SRC) is None
    assert step1.verify_point(point("ab 65 Jahren empfohlen ... Herpes zoster"), SRC) is not None


def test_paraphrase_or_translation_is_rejected():
    assert step1.verify_point(point("allen Personen ab 50 Jahren empfohlen"), SRC) is not None
    assert step1.verify_point(point("recommandé à toutes les personnes dès 65 ans"), SRC) is not None


def test_too_short_quote_is_rejected():
    assert step1.verify_point(point("ab 65"), SRC) is not None


def test_quote_must_come_from_a_cited_source():
    # the text is in source 2, but the point only cites source 1
    assert step1.verify_point(point("allowed in pharmacies; minimum age 16"), SRC) is not None
    # wrong quote_source is corrected when another cited source contains it
    pt = point("allowed in pharmacies; minimum age 16", sources=(1, 2), quote_source=1)
    assert step1.verify_point(pt, SRC) is None and pt["quote_source"] == 2


def test_nonexistent_source_number_is_rejected():
    assert step1.verify_point(point("allen Personen ab 65 Jahren empfohlen", sources=(3,)), SRC) is not None
