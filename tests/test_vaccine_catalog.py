"""Review picker catalog (GET /api/vaccines): Swiss shorthand + brands, each mapping exactly like the reader,
and a picked combination credits its antigens in the assessment engine."""
import pytest
from fastapi.testclient import TestClient

from app import vaccines as V
from app.main import app

DTP_POLIO = [V.D, V.T, V.P, V.POLIO]

REQUIRED = {
    "DiTePer + Polio": DTP_POLIO, "DiTePer": [V.D, V.T, V.P], "DiTe": [V.D, V.T], "DT": [V.D, V.T], "dT": [V.D, V.T],
    "dTpa": [V.D, V.T, V.P], "dTpa-IPV": DTP_POLIO, "DTPa-IPV-Hib": DTP_POLIO + [V.HIB],
    "DTPa-HBV-IPV-Hib": DTP_POLIO + [V.HIB, V.HEPB],
    "Boostrix": [V.D, V.T, V.P], "Boostrix Polio": DTP_POLIO, "Revaxis": [V.D, V.T, V.POLIO], "Repevax": DTP_POLIO,
    "Td-pur": [V.D, V.T], "Infanrix hexa": DTP_POLIO + [V.HIB, V.HEPB], "Infanrix DTPa-IPV": DTP_POLIO,
    "Priorix": [V.MMR], "Priorix-Tetra": [V.MMR, V.VAR], "M-M-RVaxPro": [V.MMR], "ProQuad": [V.MMR, V.VAR],
    "Varilrix": [V.VAR], "FSME-Immun": [V.TBE], "Encepur": [V.TBE], "Engerix-B": [V.HEPB], "Twinrix": [V.HEPA, V.HEPB],
    "Havrix": [V.HEPA], "Comirnaty": [V.COVID], "Spikevax": [V.COVID], "Shingrix": [V.ZOSTER_RZV], "Abrysvo": [V.RSV],
    "Prevenar 13": [V.PCV13], "Prevenar 20": [V.PCV20], "Vaxneuvance": [V.PCV15], "Pneumovax 23": [V.PPSV23],
    "Menveo": [V.MEN, V.MEN_ACWY], "Bexsero": [V.MEN, V.MEN_B], "Gardasil 9": [V.HPV], "IPV": [V.POLIO], "Polio": [V.POLIO],
}


def test_catalog_offers_swiss_shorthand_and_brands_with_their_antigens():
    items = {x["label"]: x for x in V.catalog()}
    for label, antigens in REQUIRED.items():
        assert label in items, label
        assert sorted(items[label]["antigens"]) == sorted(antigens), label
        assert items[label]["common"], label


@pytest.mark.parametrize("label", [x["label"] for x in V.catalog()])
def test_every_catalog_label_maps_exactly_like_the_reader(label):
    item = next(x for x in V.catalog() if x["label"] == label)
    m = V.match_vaccine(label)
    assert m["score"] == 1.0 and sorted(m["antigens"]) == sorted(item["antigens"])


def test_diteper_polio_is_one_exact_name_with_all_four_antigens():
    m = V.match_vaccine("DiTePer + Polio")
    assert m == {"canonical": "DiTePer + Polio", "antigens": DTP_POLIO, "score": 1.0}
    assert V.match_vaccine("«5xTePer + Potion»")["antigens"] == []  # the garbled reading stays unrecognised


def test_api_lists_the_catalog_common_names_first():
    items = TestClient(app).get("/api/vaccines").json()["items"]
    assert items[0] == {"label": "DiTePer + Polio", "antigens": DTP_POLIO, "common": True}
    first_rest = next(i for i, x in enumerate(items) if not x["common"])
    assert all(x["common"] for x in items[:first_rest]) and not any(x["common"] for x in items[first_rest:])


def _dt(last_dose_antigens):
    """dT result for an infant contact: basic series 1977/78 + one dose in 2020 with the given antigens."""
    entries = [{"date": "1977-01-01", "antigens": [V.D, V.T]}, {"date": "1978-01-01", "antigens": [V.D, V.T]},
               {"date": "2020-03-01", "antigens": last_dose_antigens, "raw_text": "row 3"}]
    body = {"entries": entries, "ref_date": "2026-12-05",
            "person": {"birth_date": "1960-01-01", "canton": "ZH", "infant_contact_under_6m": True}}
    r = TestClient(app).post("/api/decision", json=body)
    assert r.status_code == 200
    return next(x for x in r.json()["results"] if x["vaccine"] == "dt")["layers"]["medical"]


@pytest.mark.parametrize("label", ["DiTePer + Polio", "DiTePer", "dTpa-IPV", "Boostrix Polio", "Repevax"])
def test_picked_combination_credits_diphtheria_tetanus_and_pertussis(label):
    med = _dt(V.match_vaccine(label)["antigens"])
    assert med["status"] == "up_to_date" and med["reason"] == "booster_from_last_dose"
    assert med["next_due"] == "2030-03-01"


def test_without_pertussis_the_infant_contact_booster_is_still_due():
    for label in ("DiTe", "dT", "Td-pur"):
        assert _dt(V.match_vaccine(label)["antigens"])["reason"] == "pertussis_infant_contact", label


def test_unrecognised_row_credits_nothing():
    assert _dt([])["reason"] == "basic_series_not_documented"
