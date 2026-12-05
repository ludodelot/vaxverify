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


# --- critic: the model only gives verdicts, the code decides -------------------------------

def _pts():
    return [point("allen Personen ab 65 Jahren empfohlen"),
            point("zwei Dosen im Abstand von 2 Monaten"),
            point("Herpes zoster wird allen Personen")]


def test_critic_removes_not_supported_and_flags_partly():
    review = {"verdicts": [{"point": 1, "verdict": "supported", "problem": ""},
                           {"point": 2, "verdict": "partly", "problem": "interval not for all"},
                           {"point": 3, "verdict": "not_supported", "problem": "says nothing about age"}],
              "short_answer": "supported", "omissions": []}
    kept, dropped, caveats, ok = step1.apply_critic(review, _pts(), SRC)
    assert [p["check"] for p in kept] == ["supported", "partly"]
    assert kept[1]["check_problem"] == "interval not for all"
    assert len(dropped) == 1 and dropped[0]["why"].startswith("critic:")
    assert caveats == [] and ok


def test_point_not_judged_by_critic_is_flagged_not_trusted():
    review = {"verdicts": [{"point": 1, "verdict": "supported", "problem": ""}],
              "short_answer": "not_supported", "omissions": []}
    kept, dropped, _, ok = step1.apply_critic(review, _pts(), SRC)
    assert [p["check"] for p in kept] == ["supported", "partly", "partly"] and not dropped and not ok


def test_omission_shown_only_with_verified_quote():
    review = {"verdicts": [], "short_answer": "supported", "omissions": [
        {"text": "only from 65", "quote": "allen Personen ab 65 Jahren empfohlen", "source": 1},
        {"text": "invented", "quote": "nur für Risikopersonen unter 65 bezahlt", "source": 1},
        {"text": "bad number", "quote": "allen Personen ab 65 Jahren empfohlen", "source": 9}]}
    _, _, caveats, _ = step1.apply_critic(review, _pts(), SRC)
    assert caveats == [{"text": "only from 65", "quote": "allen Personen ab 65 Jahren empfohlen", "source": 1}]


# --- several quotes per point, vaccine coverage, rule-sheet facts --------------------------

CANTON_SRC = [
    {"title": "zh.ch [Cantonal table, row ZH|Influenza]", "text": "Kanton ZH (Zürich), Influenza: pharmacist may vaccinate = Allowed"},
    {"title": "zh.ch [Cantonal table, row ZH|Herpes zoster (shingles)]",
     "text": "Kanton ZH (Zürich), Herpes zoster (shingles): pharmacist may vaccinate = Allowed"},
]


def test_bad_quote_removed_good_quote_kept():
    pt = {"text": "x", "sources": [1], "reasoning": "r", "quotes": [
        {"source": 1, "quote": "allen Personen ab 65 Jahren empfohlen"},
        {"source": 1, "quote": "nur für Personen mit Diabetes empfohlen"}]}
    assert step1.verify_point(pt, SRC) is None
    assert [q["quote"] for q in pt["quotes"]] == ["allen Personen ab 65 Jahren empfohlen"]
    assert pt["rejected_quotes"] == ["nur für Personen mit Diabetes empfohlen"]


def test_point_with_two_vaccines_but_one_quote_is_partly():
    pt = {"text": "Im Kanton ZH sind Grippe- und Gürtelrose-Impfung erlaubt.", "sources": [1, 2], "reasoning": "r",
          "quotes": [{"source": 1, "quote": "Kanton ZH (Zürich), Influenza: pharmacist may vaccinate = Allowed"}]}
    assert step1.verify_point(pt, CANTON_SRC) is None
    step1.code_checks(pt, CANTON_SRC)
    assert pt["check"] == "partly" and "Herpes zoster" in pt["check_problem"]


def test_point_with_two_vaccines_and_two_quotes_passes_code_check():
    pt = {"text": "Im Kanton ZH sind Grippe- und Gürtelrose-Impfung erlaubt.", "sources": [1, 2], "reasoning": "r",
          "quotes": [{"source": 1, "quote": "Kanton ZH (Zürich), Influenza: pharmacist may vaccinate = Allowed"},
                     {"source": 2, "quote": "Herpes zoster (shingles): pharmacist may vaccinate = Allowed"}]}
    assert step1.verify_point(pt, CANTON_SRC) is None
    step1.code_checks(pt, CANTON_SRC)
    assert "check" not in pt


def test_code_partly_is_not_overruled_by_critic_supported():
    pt = {"text": "a", "quote": "q", "check": "partly", "check_problem": "no quote for: RSV"}
    review = {"verdicts": [{"point": 1, "verdict": "supported", "problem": ""}], "short_answer": "supported", "omissions": []}
    kept, _, _, _ = step1.apply_critic(review, [pt], SRC)
    assert kept[0]["check"] == "partly" and kept[0]["check_problem"] == "no quote for: RSV"


def test_rule_sheet_facts_are_verbatim_and_filtered():
    import rulesheet
    if not rulesheet.SHEET.exists():
        return
    zh = rulesheet.rule_facts(["Herpes zoster (shingles)"], "ZH", about_pharmacy=False)
    ids = [f["rule_id"] for f in zh]
    assert "HZ-01" in ids                                    # the "from 65" rule is always there
    assert not any(i in ("GEN-01", "GEN-10") for i in ids)   # insurance rules only when asked
    assert all(f["version"] and f["text"] for f in zh)       # every fact has a version and a quote
    ne = [f["rule_id"] for f in rulesheet.rule_facts(["Pneumococcal"], "NE")]
    assert "CAN-04" in ne and "CAN-04" not in [f["rule_id"] for f in rulesheet.rule_facts(["Pneumococcal"], "ZH")]
    assert rulesheet.rule_facts([], "ZH") == []


def test_vaccine_without_any_point_gets_rule_sheet_fallback():
    import rulesheet
    if not rulesheet.SHEET.exists():
        return
    facts = rulesheet.rule_facts(["Influenza", "Herpes zoster (shingles)"], "ZH")
    flu_point = {"text": "Die Grippeimpfung wird ab 65 empfohlen.", "quotes": []}
    out = step1.missing_vaccine_caveats(["Influenza", "Herpes zoster (shingles)"], [flu_point], facts, "German")
    assert len(out) == 1 and out[0]["kind"] == "rule"
    assert facts[out[0]["source"] - 1]["rule_id"] == "HZ-01" and "65 Jahren" in out[0]["quote"]
    assert "Herpes zoster" in out[0]["text"]


# --- guard: a model that never stops or times out gives a safe "no answer", never half an answer

def _fake_client(behaviour):
    class R:  # minimal stand-in for an ollama ChatResponse
        def __init__(self, reason, content):
            self.done_reason, self.message = reason, type("M", (), {"content": content})()

    class C:
        def chat(self, **kw):
            if behaviour == "timeout":
                raise TimeoutError("read timed out")
            return R("length", '{"short_answer": "Ja, ab 65 ... ')
    return C()


def test_endless_or_timed_out_answer_becomes_safe_no_answer(monkeypatch):
    monkeypatch.setattr(step1, "build_sources", lambda q, c: ([], "ZH", ["Influenza"]))
    for behaviour in ("length", "timeout"):
        monkeypatch.setattr(step1, "client", _fake_client(behaviour))
        r = step1.ask("Grippeimpfung im Kanton ZH mit 39 Grad Fieber?")
        assert r["points"] == [] and r["short_answer"] == step1.MODEL_FAILED["German"]
        assert r["warning"].startswith("model failed")


# --- coverage block owns payment / permission; wrong-vaccine quotes are dropped -------------

def test_quote_about_another_vaccine_drops_the_point():
    src = [{"title": "Impfplan, S. 24", "text": "Personen mit einer Immunschwäche haben ein erhöhtes Risiko, an Herpes Zoster zu erkranken."}]
    pt = {"text": "Die Grippeimpfung wird für Personen mit Immunschwäche empfohlen.", "sources": [1], "reasoning": "r",
          "quotes": [{"source": 1, "quote": "Personen mit einer Immunschwäche haben ein erhöhtes Risiko"}]}
    assert step1.verify_point(pt, src) is None
    assert step1.code_checks(pt, src) == "quote is about a different vaccine than the point"


def test_payment_and_permission_points_belong_to_the_coverage_block():
    pay = {"text": "La vaccination contre les pneumocoques n'est pas remboursée.", "quotes": [{"source": 1, "quote": "x"}]}
    permit = {"text": "Im Kanton ZH dürfen Apotheken impfen.", "quotes": [{"source": 1, "quote": "x"}]}
    medical = {"text": "Die Grippeimpfung wird ab 65 Jahren empfohlen.", "quotes": [{"source": 1, "quote": "x"}]}
    src = [{"title": "Impfplan 2026, S. 12", "text": "..."}]
    assert step1.is_coverage_point(pay, src) and step1.is_coverage_point(permit, src)
    assert not step1.is_coverage_point(medical, src)
    canton_row = [{"title": "zh.ch [Cantonal table, row ZH|Influenza]", "text": "..."}]
    assert step1.is_coverage_point(medical, canton_row)   # only quotes the canton table -> permission
