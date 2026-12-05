"""Who pays, and may the pharmacy give it? Computed in code for the person in the question.

Two separate questions with two separate sources:
  1. Does basic insurance (OKP) pay?  -> FEDERAL rule (Art. 12a KLV, reference document D02):
     depends on age (and risk group), the same in every canton. The decision is taken by the team's
     engine (app/tree.py, _insurance), so the counter answer and the decision tree never disagree.
  2. May a pharmacy in this canton give it? -> CANTONAL rule: data/decision_tree/cantons.csv
     (allowed / not listed / follow-up doses only, minimum age) + canton_conditions.csv
     (general conditions, e.g. "healthy persons from 16, no pregnant women").

What the person pays if OKP pays: no deductible (franchise), 10% co-payment (Selbstbehalt).
Until 31.12.2026 OKP pays nothing for a pharmacy vaccination without a prescription (team config,
rules.json "insurance"), so before that date a warning is added.

No language model is involved. Unknown facts (age, canton, risk group) are asked, never guessed.
"""
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app import tree as T  # noqa: E402  (the team's decision engine)

import rulesheet  # noqa: E402

# model/cantons.py vaccine names -> app/tree.py keys
KEY = {"Influenza": "influenza", "COVID-19": "covid19", "TBE (FSME)": "tbe",
       "Herpes zoster (shingles)": "zoster", "Diphtheria-tetanus-pertussis booster (± polio)": "dt",
       "Pneumococcal": "pneumococcal", "Meningococcal": "meningococcal", "RSV": "rsv"}
SAMPLE_AGES = (16, 18, 20, 30, 50, 64, 65, 75, 90)  # to see whether the OKP answer depends on age

TEXT = {
    "German": {
        "okp": "OKP bezahlt (ab 01.01.2027): ohne Franchise, 10 % Selbstbehalt.",
        "okp_if_risk": "OKP bezahlt nur mit einer aufgeführten Risikoerkrankung (ohne Franchise, 10 % Selbstbehalt); sonst selbst bezahlen.",
        "self_pay": "OKP bezahlt nicht: selbst bezahlen.",
        "ask_age": "Ob die OKP bezahlt, hängt vom Alter ab: Alter der Person?",
        "doctor_order": "OKP bezahlt nur mit ärztlicher Verordnung.",
        "ph_allowed": "Apotheke im Kanton {c} darf impfen (ab {a} Jahren).",
        "ph_not_listed": "Im Kanton {c} nicht auf der Apothekenliste: an Arzt/Ärztin verweisen.",
        "ph_follow_up_only": "Im Kanton {c} nur Folgedosen in der Apotheke; erste Dosis beim Arzt/bei der Ärztin.",
        "ph_below_age": "Im Kanton {c} erst ab {a} Jahren in der Apotheke: an Arzt/Ärztin verweisen.",
        "ph_under_16": "Unter 16 Jahren: keine Impfung in der Apotheke, an Arzt/Ärztin verweisen.",
        "ph_conflict": "Kanton {c}: Quellen widersprechen sich (Kantonstext vs. pharmaSuisse), bitte prüfen.",
        "ph_ask_canton": "Ob die Apotheke impfen darf, hängt vom Kanton ab: welcher Kanton?",
        "always": "Schwangerschaft, Immunschwäche, unbekannter Impfstatus: OKP nur mit ärztlicher Verordnung. Reise- und Berufsimpfungen: nie OKP.",
        "before_switch": "Achtung: Bis 31.12.2026 bezahlt die OKP Impfungen in der Apotheke ohne Rezept nicht (mit Rezept: nur den Impfstoff).",
    },
    "French": {
        "okp": "L'AOS paie (dès le 01.01.2027) : sans franchise, quote-part de 10 %.",
        "okp_if_risk": "L'AOS ne paie qu'avec une maladie à risque listée (sans franchise, quote-part de 10 %) ; sinon à la charge de la personne.",
        "self_pay": "L'AOS ne paie pas : à la charge de la personne.",
        "ask_age": "Le remboursement par l'AOS dépend de l'âge : quel âge a la personne ?",
        "doctor_order": "L'AOS ne paie qu'avec une prescription médicale.",
        "ph_allowed": "La pharmacie du canton {c} peut vacciner (dès {a} ans).",
        "ph_not_listed": "Canton {c} : pas sur la liste des pharmacies, adresser au médecin.",
        "ph_follow_up_only": "Canton {c} : seulement les doses suivantes en pharmacie ; première dose chez le médecin.",
        "ph_below_age": "Canton {c} : en pharmacie seulement dès {a} ans, adresser au médecin.",
        "ph_under_16": "Moins de 16 ans : pas de vaccination en pharmacie, adresser au médecin.",
        "ph_conflict": "Canton {c} : les sources se contredisent (texte cantonal / pharmaSuisse), à vérifier.",
        "ph_ask_canton": "L'autorisation de la pharmacie dépend du canton : quel canton ?",
        "always": "Grossesse, immunodéficience, statut vaccinal inconnu : AOS seulement avec prescription médicale. Vaccins de voyage et professionnels : jamais AOS.",
        "before_switch": "Attention : jusqu'au 31.12.2026, l'AOS ne paie pas les vaccinations en pharmacie sans ordonnance (avec ordonnance : seulement le vaccin).",
    },
    "Italian": {
        "okp": "L'AOMS paga (dal 01.01.2027): senza franchigia, aliquota del 10 %.",
        "okp_if_risk": "L'AOMS paga solo con una malattia a rischio elencata (senza franchigia, aliquota 10 %); altrimenti a carico della persona.",
        "self_pay": "L'AOMS non paga: a carico della persona.",
        "ask_age": "Il rimborso AOMS dipende dall'età: quanti anni ha la persona?",
        "doctor_order": "L'AOMS paga solo con prescrizione medica.",
        "ph_allowed": "La farmacia nel cantone {c} può vaccinare (dai {a} anni).",
        "ph_not_listed": "Cantone {c}: non nella lista delle farmacie, inviare dal medico.",
        "ph_follow_up_only": "Cantone {c}: in farmacia solo le dosi successive; prima dose dal medico.",
        "ph_below_age": "Cantone {c}: in farmacia solo dai {a} anni, inviare dal medico.",
        "ph_under_16": "Sotto i 16 anni: nessuna vaccinazione in farmacia, inviare dal medico.",
        "ph_conflict": "Cantone {c}: le fonti si contraddicono (testo cantonale / pharmaSuisse), da verificare.",
        "ph_ask_canton": "L'autorizzazione della farmacia dipende dal cantone: quale cantone?",
        "always": "Gravidanza, immunodeficienza, stato vaccinale sconosciuto: AOMS solo con prescrizione medica. Vaccini di viaggio e professionali: mai AOMS.",
        "before_switch": "Attenzione: fino al 31.12.2026 l'AOMS non paga le vaccinazioni in farmacia senza ricetta (con ricetta: solo il vaccino).",
    },
    "English": {
        "okp": "Basic insurance (OKP) pays (from 01.01.2027): no deductible, 10% co-payment.",
        "okp_if_risk": "OKP pays only with a listed risk condition (no deductible, 10% co-payment); otherwise self-pay.",
        "self_pay": "OKP does not pay: self-pay.",
        "ask_age": "Whether OKP pays depends on age: how old is the person?",
        "doctor_order": "OKP pays only with a doctor's order.",
        "ph_allowed": "A pharmacy in canton {c} may vaccinate (from age {a}).",
        "ph_not_listed": "Canton {c}: not on the pharmacy list, refer to a doctor.",
        "ph_follow_up_only": "Canton {c}: follow-up doses only in the pharmacy; first dose at the doctor's.",
        "ph_below_age": "Canton {c}: in the pharmacy only from age {a}, refer to a doctor.",
        "ph_under_16": "Under 16: no vaccination in the pharmacy, refer to a doctor.",
        "ph_conflict": "Canton {c}: sources disagree (cantonal text vs. pharmaSuisse), please check.",
        "ph_ask_canton": "Whether the pharmacy may vaccinate depends on the canton: which canton?",
        "always": "Pregnancy, immunodeficiency, unknown vaccination status: OKP only with a doctor's order. Travel and occupational vaccines: never OKP.",
        "before_switch": "Note: until 31.12.2026 OKP does not pay for pharmacy vaccinations without a prescription (with a prescription: vaccine only).",
    },
}


def okp_status(key: str, age: int, pregnant: bool = False, immunodeficiency: bool = False) -> str:
    """okp | okp_if_risk | self_pay | doctor_order, from the team's engine (risk unknown -> both cases).
    Pregnancy / immunodeficiency named in the question are facts, not unknowns: the engine then
    answers "OKP pays with a doctor's order" (GEN-03 / GEN-05; e.g. HZ-06, RSV-04 weeks 32-36)."""
    def run(risk: bool) -> str | None:
        p = T.Facts(birth_date=date(2000, 1, 1), canton="ZH", risk={key: risk},
                    pregnant=True if pregnant else None, immunodeficiency=True if immunodeficiency else None)
        return T._insurance(key, p, age, T.Medical("due_now", "on_request"), [])
    without, with_risk = run(False), run(True)
    if without == "okp":
        return "okp"
    if with_risk == "okp":
        return "okp_if_risk"
    return without or "self_pay"


def pharmacy_status(key: str, canton: str, age: int | None) -> tuple[str, dict]:
    """(status, canton row) from cantons.csv; age below the federal 16 or the cantonal minimum -> refer."""
    row = T.CANTON[(canton, key)]
    min_age = int(row["min_age"] or T.CONFIG["pharmacy_min_age"])
    if age is not None and age < T.CONFIG["pharmacy_min_age"]:
        return "under_16", row
    if row["status"] == "not_listed":
        return "not_listed", row
    if age is not None and age < min_age:
        return "below_age", row
    if row["status"] == "follow_up_only":
        return "follow_up_only", row
    # team decision (app/tree.py _canton): where pharmaSuisse says "Allowed", follow it, keep the note
    if row["status"] == "conflict" and row["pharmasuisse"] != "Allowed":
        return "conflict", row
    return "allowed", row


def _rule(rid: str) -> dict | None:
    r = rulesheet.rule_by_id(rid)
    if not r:
        return None
    return {"id": rid, "quote": r["quote"], "title": f"{r['doc_title']}, {r['section']}, S. {r['page']}",
            "version": r["version"], "date": r["date"], "url": r["url"]}


def coverage(vaccines: list[str], age: int | None, canton: str | None, lang: str,
             today: date | None = None, pregnant: bool = False, immunodeficiency: bool = False) -> list[dict]:
    """One entry per vaccine asked about: OKP, pharmacy in the canton, what to ask, sources."""
    t = TEXT.get(lang, TEXT["German"])
    today = today or date.today()
    switch = date.fromisoformat(T.CONFIG["insurance"]["switch_date"])
    out = []
    for name in vaccines:
        key = KEY.get(name)
        if not key:
            continue
        ask = []
        # 1. OKP (federal): if the answer is not the same at every age, the age is needed
        facts = {"pregnant": pregnant, "immunodeficiency": immunodeficiency}
        by_age = {okp_status(key, a, **facts) for a in SAMPLE_AGES}
        if age is None and len(by_age) > 1:
            okp = "ask_age"
            ask.append(t["ask_age"])
        else:
            okp = okp_status(key, age if age is not None else SAMPLE_AGES[-1], **facts)
        # 2. pharmacy (cantonal)
        if canton and (canton, key) in T.CANTON:
            ph, row = pharmacy_status(key, canton, age)
            min_age = row["min_age"] or T.CONFIG["pharmacy_min_age"]
            pharmacy = t["ph_" + ph].format(c=canton, a=min_age)
            cond = T.CONDITIONS.get(canton, {})
            canton_src = {"title": row["source"], "url": row["source_url"], "date": row["source_date"],
                          "conditions": cond.get("general_conditions", ""), "note": row["note"]}
        else:
            ph, pharmacy, canton_src = "ask_canton", t["ph_ask_canton"], None
            ask.append(t["ph_ask_canton"])
        rules = [r for r in map(_rule, T.OKP_RULES.get(key, []) + ["GEN-10"]) if r]
        out.append({
            "vaccine": name, "lang": lang if lang in TEXT else "German", "okp": okp, "okp_text": t[okp], "pharmacy": ph, "pharmacy_text": pharmacy,
            "notes": [t["always"]] + ([t["before_switch"]] if today < switch else []),
            "ask": ask, "rules": rules, "canton_source": canton_src,
        })
    return out


SHORT = {
    "German": {"okp": "OKP bezahlt", "okp_if_risk": "OKP nur mit Risikoerkrankung", "self_pay": "selbst bezahlen",
               "ask_age": "OKP: Alter nötig", "doctor_order": "OKP nur mit ärztlicher Verordnung",
               "allowed": "Apotheke darf impfen", "ask_canton": "Kanton nötig", "other": "an Arzt/Ärztin verweisen"},
    "French": {"okp": "AOS paie", "okp_if_risk": "AOS seulement avec maladie à risque", "self_pay": "à la charge de la personne",
               "ask_age": "AOS : âge nécessaire", "doctor_order": "AOS seulement avec prescription médicale",
               "allowed": "la pharmacie peut vacciner", "ask_canton": "canton nécessaire", "other": "adresser au médecin"},
    "Italian": {"okp": "AOMS paga", "okp_if_risk": "AOMS solo con malattia a rischio", "self_pay": "a carico della persona",
                "ask_age": "AOMS: età necessaria", "doctor_order": "AOMS solo con prescrizione medica",
                "allowed": "la farmacia può vaccinare", "ask_canton": "cantone necessario", "other": "inviare dal medico"},
    "English": {"okp": "OKP pays", "okp_if_risk": "OKP only with a risk condition", "self_pay": "self-pay",
                "ask_age": "OKP: age needed", "doctor_order": "OKP only with a doctor's order",
                "allowed": "pharmacy may vaccinate", "ask_canton": "canton needed", "other": "refer to a doctor"},
}


def short_summary(cov: list[dict], refer_all: bool = False) -> str:
    """One line for the short answer, e.g. "Influenza: OKP nur mit Risikoerkrankung, Apotheke darf
    impfen | Herpes zoster (shingles): selbst bezahlen, Apotheke darf impfen".
    refer_all: pregnancy / immunodeficiency stated, so never "pharmacy may vaccinate" (GEN-03 / GEN-05)."""
    lang = cov[0].get("lang", "German")
    s = SHORT.get(lang, SHORT["German"])
    parts = []
    for c in cov:
        ph = "other" if refer_all else c["pharmacy"] if c["pharmacy"] in ("allowed", "ask_canton") else "other"
        parts.append(f"{c['vaccine']}: {s[c['okp']]}, {s[ph]}")
    return " | ".join(parts)


def prompt_summary(cov: list[dict]) -> str:
    """One line per vaccine for the answer model: computed facts it must not contradict."""
    return "\n".join(f"- {c['vaccine']}: {c['okp_text']} {c['pharmacy_text']}" for c in cov)
