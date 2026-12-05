"""Stamped month names in booklet dates ("02. JUNI 1996") -> DD.MM.YYYY, never "no date"."""
from datetime import date

import pytest

from app.extract import normalize_month_names, parse_date, postprocess

TODAY = date(2026, 12, 5)

CASES = [
    ("02. JUNI 1996", "02.06.1996", "1996-06-02"),
    ("15. JULI 1998", "15.07.1998", "1998-07-15"),
    ("03. FEB. 1997", "03.02.1997", "1997-02-03"),
    ("11. NOV. 1996", "11.11.1996", "1996-11-11"),
    ("12. JUIN 2005", "12.06.2005", "2005-06-12"),
    ("08. LUG. 2010", "08.07.2010", "2010-07-08"),
    ("15. JULI 98", "15.07.98", "1998-07-15"),
    ("02. MÄRZ 1999", "02.03.1999", "1999-03-02"),
    ("1. Maerz 1999", "01.03.1999", "1999-03-01"),
    ("5 déc. 2001", "05.12.2001", "2001-12-05"),
    ("20. févr. 2003", "20.02.2003", "2003-02-20"),
    ("7 août 2004", "07.08.2004", "2004-08-07"),
    ("9. OKT. 2000", "09.10.2000", "2000-10-09"),
    ("30 settembre 2012", "30.09.2012", "2012-09-30"),
    ("3. Sept. 2012", "03.09.2012", "2012-09-03"),
    ("14-dic-2011", "14.12.2011", "2011-12-14"),
    ("21. gen. 2009", "21.01.2009", "2009-01-21"),
]


@pytest.mark.parametrize("text,normalized,iso", CASES)
def test_month_names_become_dd_mm_yyyy(text, normalized, iso):
    assert normalize_month_names(text) == normalized
    assert parse_date(text, TODAY) == (iso, "day")


def test_month_and_year_only():
    assert normalize_month_names("JUNI 1996") == "06.1996"
    assert parse_date("JUNI 1996", TODAY) == ("1996-06-01", "month")
    assert parse_date("Juli 98", TODAY) == ("1998-07-01", "month")


@pytest.mark.parametrize("text", ["12. JUI 2005", "02. JU 1996", "02. Booster 1996", "Rappel", "31. FEB. 1997",
                                  "02. JUNI 2030", "1?.1?.25", ""])
def test_ambiguous_impossible_or_future_stay_unreadable(text):
    assert parse_date(text, TODAY) == (None, None)


@pytest.mark.parametrize("text,iso", [("4.4.96", "1996-04-04"), ("14.06.2001", "2001-06-14"), ("3/2021", "2021-03-01"),
                                      ("2015", "2015-01-01")])
def test_numeric_dates_unchanged(text, iso):
    assert normalize_month_names(text) == text
    assert parse_date(text, TODAY)[0] == iso


def test_reader_rows_with_month_names_are_not_flagged_unreadable():
    rows = [{"row": i, "vaccine_text": "DiTePer", "date_text": t, "confidence_vaccine": 0.9, "confidence_date": 0.9}
            for i, (t, _, _) in enumerate(CASES[:6], 1)]
    out = postprocess({"entries": rows}, TODAY)
    assert [e["date"] for e in out] == [iso for _, _, iso in CASES[:6]]
    assert all(e["date_precision"] == "day" for e in out)
    assert not any(f.startswith("date_") for e in out for f in e["flags"])
