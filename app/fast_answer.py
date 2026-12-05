"""Instant answer for the typical counter questions, computed in code (no language model).

"Can the pharmacy in canton X vaccinate this person against Y, who pays, is it recommended at this
age?" is decided by the team's engine (model/coverage.py, app/tree.py) with verbatim quotes from the
rule sheet (model/rulesheet.py) and the cantonal table (model/cantons.py). So the answer takes
milliseconds, cites its sources and is IDENTICAL in German and French: the point texts are templates
per language, the quotes stay in their original (German) wording and the sources are the same.

answer_fast() returns the same JSON shape as model/step1.py ask() plus "mode": "rules", or None when
the question is not one the code covers (no vaccine, or side effects / intervals / ...): the caller
then asks the language model.

Detection is reused from step1 / cantons (find_canton, find_vaccines, question_age, TOPIC_QUERY).
"""
from __future__ import annotations

import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = str(ROOT / "model")
if MODEL_DIR not in sys.path:
    sys.path.insert(0, MODEL_DIR)

import cantons  # noqa: E402
import coverage as cov  # noqa: E402
import rulesheet  # noqa: E402
import step1  # noqa: E402  (language / age / topic detection and REFERENCE_DATE; Ollama is not called here)
from app import tree as T  # noqa: E402

LANGS = {"de": "German", "fr": "French", "it": "Italian", "en": "English"}
PERMIT_RE, PAY_RE, TOGETHER_RE = (re.compile(step1.TOPIC_QUERY[i][0]) for i in (0, 1, 2))
RECOMMEND_RE = re.compile(r"empfohl|empfehl|recommand|recommend|raccomand|indiqu|indicat|\bsoll|\bdoit|\bfaut|"
                          r"\bshould|dovrebbe|geimpft werden|\bimpfen\b|vacciner|vaccinare|vaccinat", re.I)
# Topics the code does NOT cover: the language model answers these.
UNSUPPORTED_RE = re.compile(r"nebenwirk|effets? (?:secondaires?|ind[ée]sirables?)|side effect|effett\w* (?:collaterali|indesiderat\w*)|"
                            r"intervall|abstand|d[ée]lai|intervalle|intervallo|wie viele dosen|combien de doses|"
                            r"quante dosi|how many doses|kontraindik|contre-indic|controindic|contraindic|"
                            r"inhaltsstoff|ingr[ée]dient|zusammensetzung|wirksamkeit|efficacit|efficacy|"
                            r"schutzdauer|dur[ée]e|wie lange|combien de temps|how long|auffrisch|rappel|booster|"
                            r"nachhol|rattrap|catch-?up|"
                            # timing and earlier illness ("when after an infection?"): not in the rules
                            r"\bwann\b|\bquand\b|\bwhen\b|\bquando\b|infekt|infection|infezion|erkrankung|"
                            r"nach einer|apr[eè]s une|after an?\b|dopo un", re.I)
PREGNANT_RE = re.compile(r"schwanger|enceinte|incinta|gravidanza|grossesse|pregnan", re.I)
IMMUNO_RE = re.compile(r"immunschw|immunsuppr|immunod[ée]fici|immunodepr|immunocompromis|hiv|leuk[äae]m|chemo", re.I)

DT = rulesheet.DT  # "Diphtheria-tetanus-pertussis booster (± polio)"
# vaccine -> localized name for the point texts
VNAME = {
    "German": {"Influenza": "Grippe", "COVID-19": "COVID-19", "TBE (FSME)": "FSME", "Herpes zoster (shingles)": "Gürtelrose",
               DT: "Tetanus/Diphtherie/Keuchhusten (dT/dTpa)",
               "Pneumococcal": "Pneumokokken", "Meningococcal": "Meningokokken", "RSV": "RSV"},
    "French": {"Influenza": "Grippe", "COVID-19": "COVID-19", "TBE (FSME)": "FSME", "Herpes zoster (shingles)": "Zona",
               DT: "Tétanos/diphtérie/coqueluche (dT/dTpa)", "Pneumococcal": "Pneumocoque",
               "Meningococcal": "Méningocoque", "RSV": "VRS"},
    "Italian": {"Influenza": "Influenza", "COVID-19": "COVID-19", "TBE (FSME)": "TBE", "Herpes zoster (shingles)": "Herpes zoster",
                DT: "Tetano/difterite/pertosse (dT/dTpa)", "Pneumococcal": "Pneumococco",
                "Meningococcal": "Meningococco", "RSV": "RSV"},
    "English": {"Influenza": "Influenza", "COVID-19": "COVID-19", "TBE (FSME)": "TBE", "Herpes zoster (shingles)": "Shingles",
                DT: "Tetanus/diphtheria/pertussis (dT/dTpa)", "Pneumococcal": "Pneumococcal",
                "Meningococcal": "Meningococcal", "RSV": "RSV"},
}

TEXT = {
    "German": {
        "rec_yes": "{v}: für Alter {a} empfohlen.",
        "rec_risk": "{v}: für Alter {a} nur bei Risikofaktor/Risikogruppe empfohlen, sonst nicht.",
        "rec_no": "{v}: für Alter {a} nicht empfohlen.",
        "rec_see": "{v}: Empfehlung (Alter, Risiko) laut Zitat.",
        "facts": "Kanton {c} · Alter {a} · {v}", "no_canton": "kein Kanton", "no_age": "Alter unbekannt",
        "safety": "Schwangerschaft/Immunschwäche: Impfung nur nach ärztlicher Verordnung, an Arzt/Ärztin verweisen.",
        "together_yes": "Gleichzeitige Gabe: laut Quelle möglich.",
        "together_missing": "Ob diese Impfungen am selben Tag zusammen gegeben werden dürfen, steht nicht in den Regeln des Teams: im Schweizerischen Impfplan oder beim Kantonsapotheker nachsehen.",
        "ask_age": "Alter der Person?",
    },
    "French": {
        "rec_yes": "{v} : recommandé à l'âge de {a} ans.",
        "rec_risk": "{v} : à l'âge de {a} ans, recommandé seulement avec un facteur de risque / groupe à risque, sinon non.",
        "rec_no": "{v} : non recommandé à l'âge de {a} ans.",
        "rec_see": "{v} : recommandation (âge, risque) selon la citation.",
        "facts": "Canton {c} · âge {a} · {v}", "no_canton": "aucun canton", "no_age": "âge inconnu",
        "safety": "Grossesse / immunodéficience : vaccination seulement sur prescription médicale, adresser au médecin.",
        "together_yes": "Administration simultanée : possible selon la source.",
        "together_missing": "Les règles de l'équipe ne disent pas si ces vaccins peuvent être donnés le même jour : consulter le Plan de vaccination suisse ou le pharmacien cantonal.",
        "ask_age": "Quel âge a la personne ?",
    },
    "Italian": {
        "rec_yes": "{v}: raccomandato all'età di {a} anni.",
        "rec_risk": "{v}: all'età di {a} anni raccomandato solo con fattore di rischio / gruppo a rischio, altrimenti no.",
        "rec_no": "{v}: non raccomandato all'età di {a} anni.",
        "rec_see": "{v}: raccomandazione (età, rischio) secondo la citazione.",
        "facts": "Cantone {c} · età {a} · {v}", "no_canton": "nessun cantone", "no_age": "età sconosciuta",
        "safety": "Gravidanza / immunodeficienza: vaccinazione solo con prescrizione medica, inviare dal medico.",
        "together_yes": "Somministrazione simultanea: possibile secondo la fonte.",
        "together_missing": "Le regole del team non dicono se questi vaccini possono essere dati lo stesso giorno: consultare il Calendario vaccinale svizzero o il farmacista cantonale.",
        "ask_age": "Quanti anni ha la persona?",
    },
    "English": {
        "rec_yes": "{v}: recommended at age {a}.",
        "rec_risk": "{v}: at age {a} recommended only with a risk factor / risk group, otherwise not.",
        "rec_no": "{v}: not recommended at age {a}.",
        "rec_see": "{v}: recommendation (age, risk) as per the quote.",
        "facts": "Canton {c} · age {a} · {v}", "no_canton": "no canton", "no_age": "age unknown",
        "safety": "Pregnancy / immunodeficiency: vaccination only on a doctor's order, refer to a doctor.",
        "together_yes": "Given at the same time: possible according to the source.",
        "together_missing": "The team's rules do not say whether these vaccines may be given on the same day: check the Swiss vaccination plan or the cantonal pharmacist.",
        "ask_age": "How old is the person?",
    },
}

# The risk-group rule shown next to the headline rule when the answer depends on risk
RISK_RULE = {"influenza": "FLU-04", "pneumococcal": "PN-04", "zoster": "HZ-05", "covid19": "COV-03", "meningococcal": "MEN-03"}
# Vaccines whose "recommended at this age?" the team's engine decides from age + risk alone.
# For the others (history/exposure-driven) the headline rule is shown without a verdict.
AGE_DRIVEN = ("influenza", "zoster", "rsv", "pneumococcal")
DOCTOR_PH = {"not_listed", "follow_up_only", "below_age", "under_16", "conflict"}


# Co-administration of the shingles vaccine, word for word from the Swiss vaccination plan 2026, p. 43
# (checked against the PDF text in tests/test_fast_answer.py when the source index is built).
# "inactivated" vaccines only: COVID-19 (mRNA) and RSV are not covered by this sentence.
ZOSTER = "Herpes zoster (shingles)"
ZOSTER_PARTNERS = {"Influenza", "TBE (FSME)", "Diphtheria-tetanus-pertussis booster (± polio)",
                   "Pneumococcal", "Meningococcal"}
ZOSTER_COADMIN = {
    "title": "Schweizerischer Impfplan 2026 (BAG/EKIF), S. 43", "date": "02.2026", "version": "Stand Februar 2026",
    "url": "https://www.bag.admin.ch/dam/de/sd-web/Oj0BSN-w-Ggs/Schweizerischer%20Impfplan_2026_DE_Web_final%20(3).pdf",
    "text": "Die Impfung gegen Herpes Zoster mit dem adjuvantierten Subunit-Impfstoff kann gleichzeitig mit anderen "
            "inaktivierten Lebendimpfstoffen verabreicht werden, möglichst an unterschiedlichen Körperstellen.",
}


class _Sources:
    """Numbered source list, de-duplicated; same insertion order in every language."""

    def __init__(self):
        self.items: dict[int, dict] = {}

    def add(self, src: dict) -> int:
        for n, s in self.items.items():
            if s["title"] == src["title"] and s["text"] == src["text"]:
                return n
        n = len(self.items) + 1
        self.items[n] = src
        return n


def _rule_source(rid: str) -> dict | None:
    r = rulesheet.rule_by_id(rid)
    if not r:
        return None
    return {"title": f"{r['doc_title']}, {r['section']}, S. {r['page']} [rule sheet {rid}]", "date": r["date"],
            "version": r["version"], "url": r["url"], "text": r["quote"], "rule_id": rid}


def _make_point(text: str, reasoning: str, srcs: list[dict], reg: _Sources) -> dict | None:
    srcs = [s for s in srcs if s]
    if not srcs:
        return None
    nums = [reg.add(s) for s in srcs]
    quotes = [{"source": n, "quote": s["text"]} for n, s in zip(nums, srcs)]
    return {"text": text, "sources": list(dict.fromkeys(nums)), "quotes": quotes, "reasoning": reasoning,
            "quote": quotes[0]["quote"], "quote_source": quotes[0]["source"], "rejected_quotes": [],
            "check": "supported", "kind": "rules"}


def _recommendation(key: str, age: int | None) -> tuple[str, list[str]]:
    """(yes | risk | no | see, rule ids) for "is it recommended at this age", decided by the team's engine."""
    headline = rulesheet.headline_rule_id({v: k for k, v in cov.KEY.items()}[key])
    extra = RISK_RULE.get(key)
    if key not in AGE_DRIVEN or age is None:
        return "see", [i for i in (headline, extra) if i]
    ref = date.fromisoformat(step1.REFERENCE_DATE)

    def run(risk: bool):
        p = T.Facts(birth_date=date(2000, 1, 1), canton="ZH", risk={key: risk}, care_contact=False)
        return T.MEDICAL[key]([], p, age, ref).status
    without, with_risk = run(False), run(True)
    due = ("due_now", "catch_up")
    if without in due and with_risk in due:
        return "yes", [headline]
    if with_risk in due:
        return "risk", [i for i in (headline, extra) if i]
    if without == "not_indicated" and with_risk == "not_indicated":
        return "no", [i for i in (headline, extra) if i]
    return "see", [i for i in (headline, extra) if i]


def _canton_rule_ids(canton: str, key: str) -> list[str]:
    row = T.CANTON[(canton, key)]
    ids = ["CAN-03"] if canton == "NE" and key == "zoster" else []
    if row["status"] == "conflict":
        ids.append("GEN-14")
    if row["no_ipv"] == "yes":
        ids.append("CAN-05")
    return ids


def _short(coverage: list[dict], lang: str) -> str:
    """One line like cov.short_summary, with the vaccine named in the question's language."""
    sh = cov.SHORT[lang]
    sep = " : " if lang == "French" else ": "
    parts = []
    for c in coverage:
        ph = c["pharmacy"] if c["pharmacy"] in ("allowed", "ask_canton") else "other"
        parts.append(f"{VNAME[lang][c['vaccine']]}{sep}{sh[c['okp']]}, {sh[ph]}")
    return " | ".join(parts)


def answer_fast(question: str, canton: str | None = None, lang: str | None = None) -> dict | None:
    """Rules-only answer in step1's JSON shape (+ "mode": "rules"), or None if the code does not cover it."""
    lang = LANGS.get((lang or "").lower(), lang) if lang else None
    lang = lang if lang in TEXT else step1.detect_language(question)
    canton = (canton or cantons.find_canton(question) or None)
    vaccines = [v for v in cantons.find_vaccines(question) if v in cov.KEY]
    if not vaccines:
        return None
    low = question.lower()
    unsupported = bool(UNSUPPORTED_RE.search(low))
    together = bool(TOGETHER_RE.search(low))
    topic = bool(PERMIT_RE.search(low) or PAY_RE.search(low) or RECOMMEND_RE.search(low)) or bool(cantons.find_canton(question))
    if unsupported or not topic:
        return None

    age = step1.question_age(question)
    ref = date.fromisoformat(step1.REFERENCE_DATE)
    coverage = cov.coverage(vaccines, age, canton, lang, ref)
    if not coverage:
        return None
    t = TEXT[lang]
    names = VNAME[lang]
    sep = " : " if lang == "French" else ": "
    reg = _Sources()
    points: list[dict] = []
    refer = False
    age_s = str(age) if age is not None else t["no_age"]

    for c in coverage:
        name, key = c["vaccine"], cov.KEY[c["vaccine"]]
        vn = names[name]
        facts = t["facts"].format(c=canton or t["no_canton"], a=age_s, v=vn)
        # 1. may the pharmacy vaccinate in this canton (cantonal table row + cantonal rule-sheet rows)
        if canton and c["canton_source"]:
            row = next((f for f in cantons.canton_facts(canton, [name]) if f"{name}:" in f["text"]), None)
            srcs = []
            if row:
                srcs.append({"title": row["title"], "date": row["date"], "version": "", "url": row["url"], "text": row["text"]})
            srcs += [_rule_source(i) for i in _canton_rule_ids(canton, key)]
            pt = _make_point(f"{vn}{sep}{c['pharmacy_text']}", facts, srcs, reg)
            if pt:
                points.append(pt)
        # 2. who pays (federal rules, computed by the team's engine from age and risk)
        if c["okp"] != "ask_age" or c["rules"]:
            okp_rules = [r for r in c["rules"] if not r["id"].startswith("GEN-")][:2]
            gen10 = [r for r in c["rules"] if r["id"] == "GEN-10"] if c["okp"] in ("okp", "okp_if_risk") else []
            srcs = [{"title": f"{r['title']} [rule sheet {r['id']}]", "date": r["date"], "version": r["version"],
                     "url": r["url"], "text": r["quote"], "rule_id": r["id"]} for r in okp_rules + gen10]
            pt = _make_point(f"{vn}{sep}{c['okp_text']}", facts, srcs, reg)
            if pt:
                points.append(pt)
        # 3. is it recommended at this age, and why
        kind, ids = _recommendation(key, age)
        text = t["rec_" + kind].format(v=vn, a=age_s)
        pt = _make_point(text, facts, [_rule_source(i) for i in ids], reg)
        if pt:
            points.append(pt)
        if c["pharmacy"] in DOCTOR_PH or c["okp"] == "doctor_order":
            refer = True

    # pregnancy / immunodeficiency mentioned: the rule sheet says a doctor must order it
    gate_ids = (["GEN-05"] if PREGNANT_RE.search(low) else []) + (["GEN-03"] if IMMUNO_RE.search(low) else [])
    if gate_ids:
        pt = _make_point(t["safety"], "", [_rule_source(i) for i in gate_ids], reg)
        if pt:
            points.append(pt)
            refer = True

    # "together?": only answered where an official text says so; otherwise flagged, not guessed
    not_in_sources = None
    if together and len(vaccines) > 1:
        rules, _ = rulesheet.load()
        shared = [r for r in rules if "same time" in r["rule"].lower() and r["vaccine"] == "RSV"]
        if shared and "RSV" in vaccines and set(vaccines) <= {"RSV", "Influenza", "COVID-19"}:
            pt = _make_point(t["together_yes"], "", [_rule_source(shared[0]["id"])], reg)
            if pt:
                points.append(pt)
        elif ZOSTER in vaccines and set(vaccines) - {ZOSTER} <= ZOSTER_PARTNERS:
            pt = _make_point(t["together_yes"], "", [ZOSTER_COADMIN], reg)
            if pt:
                points.append(pt)
        else:
            not_in_sources = t["together_missing"]

    asks = list(dict.fromkeys(a for c in coverage for a in c["ask"]))[:2]
    return {
        "short_answer": _short(coverage, lang), "points": points, "not_in_sources": not_in_sources,
        "questions": asks, "refer_to_doctor": refer, "sources": reg.items, "caveats": [], "dropped_points": [],
        "critic": "off", "canton": canton, "vaccines": vaccines, "language": lang, "age": age,
        "coverage": coverage, "moved_to_coverage": [], "mode": "rules",
    }
