"""Spellings seen in Swiss booklets map to the right antigens (no missing, no invented antigen)."""
import pytest

from app import vaccines as V

DTP_POLIO = [V.D, V.T, V.P, V.POLIO]


@pytest.mark.parametrize("text, antigens", [
    ("DiTePer + Polio", DTP_POLIO),        # older handwritten abbreviation: was read as polio only
    ("DiTe Per Polio", DTP_POLIO),
    ("DTP-Polio", DTP_POLIO),
    ("DiTe Polio", [V.D, V.T, V.POLIO]),
    ("Infanrix DTPa-IPV", DTP_POLIO),      # brand + composition: the polio part must not be lost
    ("Mencevax ACWY (Reise)", [V.MEN, V.MEN_ACWY]),  # was not recognised at all
    ("MMR-vax", [V.MMR]),                  # was read as MMRV (invented varicella)
    ("Covid Comirnaty Booster", [V.COVID]),
    ("Boostrix dTpa", [V.D, V.T, V.P]),
])
def test_booklet_spellings(text, antigens):
    assert sorted(V.match_vaccine(text)["antigens"]) == sorted(antigens)


def test_unknown_text_stays_unknown():
    assert V.match_vaccine("Super vaccine")["antigens"] == []


# ---- QA regression: "Td-pur" has no pertussis component; a misread must never invent one ----
@pytest.mark.parametrize("text", ["Td-pur", "Td pur", "TD-PUR", "Td-pur Ch. 39811", "Td-pur Ch 39811"])
def test_td_pur_is_diphtheria_tetanus_only(text):
    assert sorted(V.match_vaccine(text)["antigens"]) == sorted([V.D, V.T])


@pytest.mark.parametrize("misread", ["Td-apli", "Td-Per", "Td-Pol", "Tdapli", "Td-a"])
def test_misread_td_never_gets_pertussis(misread):
    # "tdap" inside a longer misread word used to give Tdap (+ pertussis) at score 0.9, unflagged
    assert V.P not in V.match_vaccine(misread)["antigens"]


@pytest.mark.parametrize("text, antigens", [
    ("Tdap", [V.D, V.T, V.P]), ("Boostrix", [V.D, V.T, V.P]), ("Repevax", [V.D, V.T, V.P, V.POLIO]),
    ("Tdap-IPV", [V.D, V.T, V.P, V.POLIO]), ("Boostrlx", [V.D, V.T, V.P]),  # typo in a full brand name still read
])
def test_real_pertussis_vaccines_still_recognised(text, antigens):
    assert sorted(V.match_vaccine(text)["antigens"]) == sorted(antigens)
