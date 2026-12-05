"""TI, born 12.03.1961, shingles: once every question is answered the engine decides (no endless "ASK").

Regression for the counter screen stuck on "Needs information": with autoimmune / active shingles and
the safety gates answered "No", the engine must not ask anything more. Canton TI is confirmed only by
the pharmaSuisse overview, so the outcome is CONFIRM (a pharmacist check), and the insurance layer says
OKP pays (HZ-06: from 65, adjuvanted subunit vaccine; GEN-10: no deductible, 10 % co-payment).
"""
from fastapi.testclient import TestClient

from app import main

BOOKLET = [  # 7 confirmed rows, none of them shingles
    {"date": d, "antigens": a, "product_name": n, "raw_text": n, "date_precision": "day", "documented": True}
    for d, a, n in [("1993-05-28", ["mmr"], "MMR"), ("1997-09-12", ["mmr"], "MMR"),
                    ("2015-04-03", ["tbe"], "FSME-Immun"), ("2015-05-08", ["tbe"], "FSME-Immun"),
                    ("2016-01-19", ["tbe"], "FSME-Immun"), ("2019-10-01", ["influenza"], "Fluarix"),
                    ("2021-06-01", ["diphtheria", "tetanus", "pertussis"], "Boostrix")]
]
ALL_NO = {"autoimmune": False, "active_shingles": False, "immunodeficiency": False, "pregnant": False,
          "severe_vaccine_allergy": False, "fever_today": False, "case_contact": False}


def zoster(person):
    body = {"ref_date": "2026-12-05", "entries": BOOKLET,
            "person": {"birth_date": "1961-03-12", "canton": "TI", "risk": {}, **person}}
    res = TestClient(main.app).post("/api/decision", json=body)
    assert res.status_code == 200, res.text
    return next(r for r in res.json()["results"] if r["vaccine"] == "zoster")


def test_all_answered_no_more_questions_and_okp_covered():
    r = zoster(ALL_NO)
    assert r["ask"] == []
    assert r["outcome"] == "CONFIRM" and r["reason"] == "pharmasuisse_only"   # a pharmacist check, not missing data
    assert r["layers"]["canton"]["status"] == "allowed"
    assert r["layers"]["medical"]["status"] == "due_now"
    assert r["layers"]["insurance"]["cover"] == "okp"


def test_open_question_is_asked_by_name_and_answered_ones_are_not():
    r = zoster({k: v for k, v in ALL_NO.items() if k != "case_contact"})
    assert r["outcome"] == "ASK" and r["ask"] == ["case_contact"]
    assert "autoimmune" not in r["ask"] and "active_shingles" not in r["ask"]


def test_same_patient_in_zurich_is_go():
    body = {"ref_date": "2026-12-05", "entries": BOOKLET,
            "person": {"birth_date": "1961-03-12", "canton": "ZH", "risk": {}, **ALL_NO}}
    r = next(x for x in TestClient(main.app).post("/api/decision", json=body).json()["results"] if x["vaccine"] == "zoster")
    assert r["outcome"] == "GO" and r["action_due"] and r["layers"]["insurance"]["cover"] == "okp"
