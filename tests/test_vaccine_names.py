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
