"""Regressions found while testing the Spicher tri-fold booklet (GSK jury sample, 2026-12-06)."""
from app import extract as X
from app.vaccines import match_vaccine


def _rows(*pairs, conf=0.9):
    return X.postprocess({"entries": [
        {"vaccine_text": v, "date_text": d, "confidence_vaccine": conf, "confidence_date": conf}
        for v, d in pairs]})


def test_printed_heading_is_not_a_vaccine():
    row = _rows(("Diphtherie, Keuchhusten, Starrkrampf, Typhus usw.", "1.9.61"))[0]
    assert row["antigens"] == []
    assert "vaccine_is_printed_heading" in row["flags"]
    assert row["confidence"] < X.LOW_CONFIDENCE


def test_row_without_date_or_vaccine_is_dropped():
    assert _rows(("kombinierte Impfungen / simples ou combinés", None)) == []


def test_spelling_guess_is_flagged_not_trusted():
    row = _rows(("Infantrix", "14.7.61"))[0]
    assert row["product_name"] == "Infanrix"
    assert "vaccine_name_guessed" in row["flags"] and "low_confidence" in row["flags"]


def test_exact_name_is_not_flagged():
    row = _rows(("Boostrix", "18.6.04"))[0]
    assert row["flags"] == []


def test_old_swiss_products_are_known():
    assert match_vaccine("Poloral Trivalent")["antigens"] == ["polio"]
    assert set(match_vaccine("Di-Te-Anatoxal Berna")["antigens"]) == {"diphtheria", "tetanus"}
    assert set(match_vaccine("Di-Per-Te-Anatoxal")["antigens"]) == {"diphtheria", "tetanus", "pertussis"}


def test_slash_separated_heading_is_not_a_vaccine():
    row = _rows(("Polio/Diph/Tetanus", "14.7.61"))[0]
    assert row["antigens"] == [] and "vaccine_is_printed_heading" in row["flags"]


def test_single_slash_product_is_still_read():
    assert _rows(("DiTe/Polio", "28.7.78"))[0]["antigens"] != []


def test_java_path_shares_the_same_rules():
    """The live reader enriches rows in app.main; it must apply the same heading/guess/ghost rules."""
    from app import main as M
    head = M._enrich_java_entry({"raw_text": "Andere, einfache oder kombinierte (Diphtherie, Keuchhusten, Starpkrampf)",
                                 "date": "1978-07-28", "confidence": 0.9, "field_confidence": {"vaccine": 0.9}})
    assert head["antigens"] == [] and "vaccine_is_printed_heading" in head["flags"] and head["confidence"] <= 0.5
    guess = M._enrich_java_entry({"raw_text": "Infantrix", "date": "1961-07-14", "confidence": 0.9, "field_confidence": {"vaccine": 0.9}})
    assert "vaccine_name_guessed" in guess["flags"] and guess["confidence"] <= 0.5
    ok = M._enrich_java_entry({"raw_text": "Boostrix", "date": "2004-06-18", "confidence": 1.0, "field_confidence": {"vaccine": 1.0}})
    assert ok["flags"] == [] and ok["antigens"]
    assert X.is_empty_row(None, [], None) and not X.is_empty_row("2004-06-18", [], None)
