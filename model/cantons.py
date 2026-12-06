"""Explicit canton + federal rules from the organisers' table (data/gsk-pack/02_Cantonal_table.xlsx).

What a pharmacy may do in a canton is NEVER left to the language model: this module looks it up
and hands it over as numbered, citable sources (with source title, URL and date per row).

Usage: python model/cantons.py NE   -> prints the facts for Neuchâtel
"""
import re
import sys
from functools import lru_cache
from pathlib import Path

import pandas as pd

import team_decisions

HERE = Path(__file__).resolve().parent
TABLE = HERE.parent / "data" / "gsk-pack" / "02_Cantonal_table.xlsx"
TABLE_TITLE = "Cantonal table, START/GSK data pack (frozen 02.12.2026)"

# Canton names in DE / FR / IT / EN (lowercase) -> code
CANTON_NAMES = {
    "aargau": "AG", "argovie": "AG", "argovia": "AG",
    "appenzell innerrhoden": "AI", "appenzell rhodes-intérieures": "AI",
    "appenzell ausserrhoden": "AR", "appenzell rhodes-extérieures": "AR",
    "bern": "BE", "berne": "BE", "berna": "BE",
    "basel-landschaft": "BL", "baselland": "BL", "bâle-campagne": "BL",
    "basel-stadt": "BS", "bâle-ville": "BS", "basel": "BS", "bâle": "BS",
    "freiburg": "FR", "fribourg": "FR", "friburgo": "FR",
    "genf": "GE", "genève": "GE", "geneve": "GE", "geneva": "GE", "ginevra": "GE",
    "glarus": "GL", "glaris": "GL",
    "graubünden": "GR", "graubuenden": "GR", "grisons": "GR", "grigioni": "GR",
    "jura": "JU", "giura": "JU",
    "luzern": "LU", "lucerne": "LU", "lucerna": "LU",
    "neuenburg": "NE", "neuchâtel": "NE", "neuchatel": "NE",
    "nidwalden": "NW", "nidwald": "NW", "obwalden": "OW", "obwald": "OW",
    "st. gallen": "SG", "st.gallen": "SG", "sankt gallen": "SG", "saint-gall": "SG", "san gallo": "SG",
    "schaffhausen": "SH", "schaffhouse": "SH", "solothurn": "SO", "soleure": "SO", "soletta": "SO",
    "schwyz": "SZ", "schwytz": "SZ", "svitto": "SZ", "thurgau": "TG", "thurgovie": "TG", "turgovia": "TG",
    "tessin": "TI", "ticino": "TI", "uri": "UR",
    "waadt": "VD", "vaud": "VD", "wallis": "VS", "valais": "VS", "vallese": "VS",
    "zug": "ZG", "zoug": "ZG", "zugo": "ZG", "zürich": "ZH", "zuerich": "ZH", "zurich": "ZH", "zurigo": "ZH",
}
CODES = set(CANTON_NAMES.values())

# Words in a question (DE / FR / IT / EN, lowercase) -> vaccine name as in the table
VACCINE_WORDS = {
    "Influenza": ["grippe", "influenza", "flu"],
    "COVID-19": ["covid", "corona", "sars-cov"],
    "TBE (FSME)": ["fsme", "tbe", "zecke", "tique", "encéphalite à tiques", "tick", "zecca"],
    "Herpes zoster (shingles)": ["zoster", "gürtelrose", "zona", "shingles", "fuoco di sant"],
    "Diphtheria-tetanus-pertussis booster (± polio)": [
        "tetanus", "tétanos", "starrkrampf", "diphther", "diphtér", "difter", "pertussis",
        "keuchhusten", "coqueluche", "pertosse", "dtpa", "dtp", "polio"],
    "Pneumococcal": ["pneumokok", "pneumocoq", "pneumococ"],
    "Meningococcal": ["meningokok", "méningocoq", "meningococ"],
    "RSV": ["rsv", "vrs", "synzyt", "syncyt", "sinciz"],
}


@lru_cache(maxsize=1)
def _sheets():
    if not TABLE.exists():
        raise FileNotFoundError(f"Cantonal table not found: {TABLE}")
    x = pd.read_excel(TABLE, sheet_name=["Rules", "Cantons", "National_2027"])
    return x["Rules"], x["Cantons"], x["National_2027"]


def find_canton(text: str) -> str | None:
    """Canton code from a question: 'ZH', 'Kanton Zürich', 'canton de Vaud' ..."""
    for code in re.findall(r"\b([A-Z]{2})\b", text):
        if code in CODES:
            return code
    low = text.lower()
    for name in sorted(CANTON_NAMES, key=len, reverse=True):  # longest first: "basel-stadt" before "basel"
        if re.search(rf"(?<!\w){re.escape(name)}(?!\w)", low):
            return CANTON_NAMES[name]
    return None


def find_vaccines(text: str) -> list[str]:
    low = text.lower()
    return [v for v, words in VACCINE_WORDS.items()
            if any(re.search(rf"(?<!\w){re.escape(w)}", low) for w in words)]


def _clean(value) -> str:
    return "" if pd.isna(value) else str(value).strip()


def canton_facts(canton: str, vaccines: list[str] | None = None) -> list[dict]:
    """One source per (canton, vaccine) row + one for the canton's general conditions."""
    rules, cantons, _ = _sheets()
    rows = rules[rules["Canton"] == canton]
    if vaccines:
        rows = rows[rows["Vaccine"].isin(vaccines)]
    facts = []
    for _, r in rows.iterrows():
        age = _clean(r["Min. age"])
        parts = [f"Kanton {canton} ({_clean(r['Canton name'])}), {r['Vaccine']}: "
                 f"pharmacist may vaccinate = {r['Pharmacist may vaccinate']}"]
        if age:
            parts.append(f"minimum age {int(float(age))}")
        parts.append(f"prescription needed: {_clean(r['Prescription needed'])}")
        if _clean(r["Vaccine-specific note"]):
            parts.append(f"note: {_clean(r['Vaccine-specific note'])}")
        decision = team_decisions.decision_line(canton, r["Vaccine"])
        if decision:
            parts.append(decision)
        facts.append({
            "title": f"{_clean(r['Source'])} [{TABLE_TITLE}, row {r['Key']}]",
            "date": _clean(r["Source date"]),
            "url": _clean(r["Source URL"]),
            "text": "; ".join(parts) + ".",
        })
    c = cantons[cantons["Canton"] == canton]
    if not c.empty:
        c = c.iloc[0]
        facts.append({
            "title": f"{_clean(c['Source'])} [{TABLE_TITLE}, sheet Cantons]",
            "date": _clean(c["Source date"]),
            "url": _clean(c["Source URL"]),
            "text": f"Kanton {canton}, general conditions for pharmacy vaccination: "
                    f"{_clean(c['General conditions'])}",
        })
    return facts


def national_facts() -> list[dict]:
    """Federal rules for OKP-covered pharmacy vaccination from 01.01.2027."""
    _, _, nat = _sheets()
    facts = []
    for _, r in nat.iterrows():
        source = _clean(r["Source"])
        url = re.search(r"https?://\S+", source)
        title = source[: url.start()].rstrip(": ").strip() if url else source
        facts.append({
            "title": f"{title or 'BAG'} [{TABLE_TITLE}, sheet National_2027]",
            "date": "valid from 01.01.2027",
            "url": url.group(0) if url else "",
            "text": f"Federal rule from 01.01.2027 – {_clean(r['Topic'])}: {_clean(r['Rule from 01.01.2027'])}",
        })
    return facts


if __name__ == "__main__":
    code = sys.argv[1] if len(sys.argv) > 1 else "NE"
    for f in canton_facts(code) + national_facts():
        print(f"- {f['text']}\n  ({f['title']}, {f['date']}, {f['url']})")
