"""Italian/French questions must not fall back to German (answers came back in the wrong language)."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "model"))
import step1  # noqa: E402

CASES = [
    ("Vaccino COVID: quante dosi servono?", "Italian"),
    ("Quali effetti collaterali ha lo Shingrix?", "Italian"),
    ("Si può vaccinare in farmacia senza ricetta?", "Italian"),
    ("Mi può dire se la vaccinazione FSME è coperta?", "Italian"),
    ("Chi paga il vaccino antinfluenzale?", "Italian"),
    ("Le persone di 70 anni devono fare il richiamo del tetano?", "Italian"),
    ("Combien de doses faut-il pour le vaccin contre les tiques?", "French"),
    ("Qui paie le rappel du tétanos?", "French"),
    ("Quels sont les effets secondaires du Shingrix?", "French"),
    ("Une femme enceinte peut-elle se faire vacciner contre le RSV?", "French"),
    ("Darf die Apotheke in Bern gegen Grippe impfen?", "German"),
    ("Can the pharmacy give the shingles vaccine to a 55 year old?", "English"),
]


@pytest.mark.parametrize("question,lang", CASES)
def test_detect_language(question, lang):
    assert step1.detect_language(question) == lang


def test_word_lists_do_not_overlap():
    langs = list(step1.LANG_WORDS)
    for i, a in enumerate(langs):
        for b in langs[i + 1:]:
            assert not (step1.LANG_WORDS[a] & step1.LANG_WORDS[b]), (a, b)
