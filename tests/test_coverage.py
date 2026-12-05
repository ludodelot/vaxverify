"""Who pays / may the pharmacy give it (model/coverage.py): computed in code from the team's engine
(app/tree.py) and data/decision_tree/*.csv. No Ollama needed."""
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "model"))

import coverage as C  # noqa: E402

BEFORE, AFTER = date(2026, 12, 5), date(2027, 1, 4)


def one(v, age, canton, today=AFTER, lang="German"):
    return C.coverage([v], age, canton, lang, today)[0]


def test_okp_depends_on_age_not_on_canton():
    for canton in ("ZH", "VD", "NE", "TI"):
        assert one("Influenza", 70, canton)["okp"] == "okp"
        assert one("Influenza", 55, canton)["okp"] == "okp_if_risk"   # only with a listed condition
        assert one("Herpes zoster (shingles)", 55, canton)["okp"] == "self_pay"
        assert one("Herpes zoster (shingles)", 65, canton)["okp"] == "okp"


def test_rsv_never_and_meningococcal_only_16_to_19():
    assert one("RSV", 80, "ZH")["okp"] == "self_pay"
    assert one("Meningococcal", 18, "ZH")["okp"] == "okp"
    assert one("Meningococcal", 25, "ZH")["okp"] == "self_pay"


def test_tbe_and_dt_paid_at_any_adult_age_so_no_age_question():
    r = one("TBE (FSME)", None, "ZH")
    assert r["okp"] == "okp" and not any("Alter" in a for a in r["ask"])


def test_unknown_age_is_asked_when_it_changes_the_answer():
    r = one("Influenza", None, "ZH")
    assert r["okp"] == "ask_age" and r["ask"]


def test_pharmacy_part_comes_from_the_canton_table():
    assert one("Herpes zoster (shingles)", 55, "NE")["pharmacy"] == "below_age"   # NE: shingles from 65
    assert one("Herpes zoster (shingles)", 70, "NE")["pharmacy"] == "allowed"
    assert one("Influenza", 15, "ZH")["pharmacy"] == "under_16"
    assert one("Pneumococcal", 70, "NE")["pharmacy"] == "allowed"   # team decision: follow pharmaSuisse
    r = one("Influenza", 40, None)
    assert r["pharmacy"] == "ask_canton" and r["canton_source"] is None
    assert one("Influenza", 40, "ZH")["canton_source"]["url"].startswith("http")


def test_copayment_and_2026_warning():
    paid = one("Influenza", 70, "ZH", today=BEFORE)
    assert "10 %" in paid["okp_text"] and "Franchise" in paid["okp_text"]   # not "free": 10 % co-pay
    assert any("31.12.2026" in n for n in paid["notes"])                    # before the switch date
    assert not any("31.12.2026" in n for n in one("Influenza", 70, "ZH", today=AFTER)["notes"])


def test_every_okp_answer_cites_verbatim_rule_sheet_quotes():
    r = one("Herpes zoster (shingles)", 70, "ZH")
    ids = [x["id"] for x in r["rules"]]
    assert "HZ-06" in ids and "GEN-10" in ids
    assert all(x["quote"] and x["version"] for x in r["rules"])


def test_french_text():
    assert "AOS" in one("Influenza", 70, "VD", lang="French")["okp_text"]
