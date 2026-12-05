"""app/fast_answer.py: instant answers computed by code, identical in DE and FR, with verbatim citations."""
import time

import pytest

pytest.importorskip("pandas")
from app import fast_answer as F  # noqa: E402

Q_DE = "Patient 55, Grippe und Gürtelrose heute im Kanton NE? Zusammen erlaubt? Bezahlt?"
Q_FR = "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de NE ? Ensemble ? Remboursé ?"
Q_RSV = "Patient de 75 ans, le vaccin contre le RSV est-il possible en pharmacie dans le canton de VD ?"


def signature(res):
    """What must be identical across languages: vaccines, source documents, cited quotes, flags."""
    return {
        "vaccines": res["vaccines"], "canton": res["canton"], "age": res["age"], "refer": res["refer_to_doctor"],
        "sources": {n: (s["title"], s["url"], s["version"], s["text"]) for n, s in res["sources"].items()},
        "points": [(p["sources"], [(q["source"], q["quote"]) for q in p["quotes"]]) for p in res["points"]],
        "okp": [c["okp"] for c in res["coverage"]], "pharmacy": [c["pharmacy"] for c in res["coverage"]],
    }


def point_for(res, vaccine_word, needle):
    return next(p for p in res["points"] if vaccine_word in p["text"] and needle in p["text"])


def test_ne_flu_and_zoster_at_55():
    res = F.answer_fast(Q_DE)
    assert res["mode"] == "rules" and res["language"] == "German" and res["canton"] == "NE" and res["age"] == 55
    assert res["vaccines"] == ["Influenza", "Herpes zoster (shingles)"]
    flu_ph = point_for(res, "Grippe", "Apotheke im Kanton NE darf impfen (ab 16 Jahren)")
    flu_pay = point_for(res, "Grippe", "OKP bezahlt nur mit einer aufgeführten Risikoerkrankung")
    flu_rec = point_for(res, "Grippe", "nur bei Risikofaktor")
    hz_ph = point_for(res, "Gürtelrose", "erst ab 65 Jahren in der Apotheke: an Arzt/Ärztin verweisen")
    hz_pay = point_for(res, "Gürtelrose", "OKP bezahlt nicht")
    hz_rec = point_for(res, "Gürtelrose", "für Alter 55 nicht empfohlen")
    assert res["refer_to_doctor"] is True  # shingles in NE only from 65
    assert all(p["sources"] and p["quote"] and p["quotes"] for p in res["points"])
    for p in (flu_ph, flu_pay, flu_rec, hz_ph, hz_pay, hz_rec):
        for q in p["quotes"]:  # every quote is the verbatim text of the numbered source it names
            assert q["quote"] == res["sources"][q["source"]]["text"]
    # the flu "recommended" quote comes from the Impfplan, with version and url
    src = res["sources"][flu_rec["quote_source"]]
    assert "Impfplan" in src["title"] and src["url"].startswith("http") and src["version"]
    # "together?" has no rule for flu + shingles: said plainly, not guessed
    assert res["not_in_sources"] is None  # "Zusammen erlaubt?" answered from the vaccination plan, p. 43
    for key in ("short_answer", "points", "sources", "refer_to_doctor", "not_in_sources", "questions", "language"):
        assert key in res


def test_de_and_fr_give_same_points_and_sources():
    de, fr = F.answer_fast(Q_DE), F.answer_fast(Q_FR)
    assert fr["language"] == "French" and de["language"] == "German"
    assert signature(de) == signature(fr)
    assert len(de["points"]) == len(fr["points"]) == 7
    assert de["points"][0]["text"] != fr["points"][0]["text"]  # texts differ (language), content does not
    assert "pharmacie" in fr["points"][0]["text"].lower()
    for lang, q in (("it", "Paziente di 55 anni, influenza e zoster oggi nel cantone NE? Insieme? Rimborsato?"),
                    ("en", "Patient 55 years old, flu and shingles today in canton NE? Together? Who pays?")):
        other = F.answer_fast(q, lang=lang)
        assert signature(other) == signature(de), lang


def test_lang_argument_overrides_detection():
    res = F.answer_fast(Q_DE, lang="fr")
    assert res["language"] == "French" and "pharmacie" in res["points"][0]["text"].lower()


def test_rsv_in_vaud_not_listed_and_not_paid():
    res = F.answer_fast(Q_RSV)
    assert res["vaccines"] == ["RSV"] and res["refer_to_doctor"] is True and res["not_in_sources"] is None
    assert any("pas sur la liste" in p["text"] for p in res["points"])
    assert any("ne paie pas" in p["text"] for p in res["points"])
    assert any("recommandé" in p["text"] and "75" in p["text"] for p in res["points"])


def test_flu_65_in_zurich_is_paid_and_recommended():
    res = F.answer_fast("Patient 70, Grippe im Kanton ZH, bezahlt?")
    assert [p["text"] for p in res["points"] if "OKP bezahlt (ab" in p["text"]]
    assert any("für Alter 70 empfohlen" in p["text"] for p in res["points"])
    assert res["refer_to_doctor"] is False


def test_pregnancy_adds_doctor_rule():
    res = F.answer_fast("Schwangere Patientin, 30 Jahre, Grippe im Kanton ZH, erlaubt?")
    assert res["refer_to_doctor"] is True
    assert any("Schwangerschaft" in p["text"] and p["sources"] for p in res["points"])


def test_missing_age_and_canton_ask_instead_of_guess():
    res = F.answer_fast("Wird die Gürtelrose-Impfung bezahlt?")
    assert res and res["questions"] and not any("Apotheke im Kanton" in p["text"] for p in res["points"])


@pytest.mark.parametrize("question", [
    "Grippe?",                                                   # no topic
    "Ist das bezahlt?",                                          # no vaccine
    "Wie wird die Apotheke bezahlt?",                            # no vaccine
    "Welche Nebenwirkungen hat die Gürtelrose-Impfung?",         # side effects: not covered
    "Quels sont les effets secondaires du vaccin contre le zona dans le canton NE ?",
    "Welcher Abstand zwischen den Dosen der Gürtelrose-Impfung im Kanton NE?",
    "Wie lange schützt die Grippeimpfung, bezahlt?",
    "Wie ist das Wetter?",
])
def test_not_covered_returns_none(question):
    assert F.answer_fast(question) is None


def test_is_instant():
    F.answer_fast(Q_DE)  # first call loads the rule sheet and the cantonal table
    t0 = time.time()
    for q in (Q_DE, Q_FR, Q_RSV):
        F.answer_fast(q)
    assert (time.time() - t0) / 3 < 0.5


def test_flu_and_shingles_together_is_answered_with_the_vaccination_plan():
    from app import fast_answer as F
    for q in ("Patient 55, Grippe und Gürtelrose heute im Kanton NE? Zusammen erlaubt? Bezahlt?",
              "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de NE ? Ensemble ? Remboursé ?"):
        r = F.answer_fast(q)
        assert r["not_in_sources"] is None
        assert any("S. 43" in r["sources"][n]["title"] for p in r["points"] for n in p["sources"])


def test_covid_with_shingles_together_is_not_guessed():
    from app import fast_answer as F
    r = F.answer_fast("Patient 70, COVID und Gürtelrose zusammen im Kanton ZH?")
    assert r is None or r["not_in_sources"]


def test_zoster_coadmin_quote_is_word_for_word_in_the_plan():
    import json
    from pathlib import Path
    import pytest
    chunks = Path(__file__).resolve().parents[1] / "model" / "chunks.jsonl"
    if not chunks.exists():
        pytest.skip("source index not built")
    import sys
    sys.path.insert(0, str(chunks.parent))
    import step1
    from app import fast_answer as F
    text = " ".join(json.loads(line)["text"] for line in chunks.read_text(encoding="utf-8").splitlines())
    assert step1.quote_found(F.ZOSTER_COADMIN["text"], text)


@pytest.mark.parametrize("q", ["Wann kann man nach einer COVID-19-Infektion wieder impfen?",
                               "Quand peut-on se faire vacciner après une infection au COVID-19 ?",
                               "When is the flu vaccine due again?"])
def test_timing_and_infection_questions_go_to_the_model(q):
    assert F.answer_fast(q) is None
