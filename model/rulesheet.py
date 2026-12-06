"""Explicit rule facts for the counter assistant, from the team's rule sheet
(data/rule-sheet/GSK_rule_sheet_draft.xlsx, sheet "Rules": verbatim German quotes with document, section,
page, version and URL).

Why: the RAG search sometimes misses the passage that decides the answer (e.g. "shingles is
recommended from 65"). The rule sheet's quotes for the vaccines in the question are therefore
ALWAYS added as numbered sources, next to the RAG passages. The source text is the verbatim quote
only (the team's plain-English summary is not an official text, so it is never quotable).
"""
import re
from functools import lru_cache
from pathlib import Path

import pandas as pd

SHEET = Path(__file__).resolve().parent.parent / "data" / "rule-sheet" / "GSK_rule_sheet_draft.xlsx"

# rule-sheet vaccine names -> names used in model/cantons.py (VACCINE_WORDS keys)
DT = "Diphtheria-tetanus-pertussis booster (± polio)"
SHEET_VACCINES = {
    "Influenza": ["Influenza"], "COVID-19": ["COVID-19"], "TBE (FSME)": ["TBE (FSME)"],
    "Herpes zoster": ["Herpes zoster (shingles)"], "dT(pa) ± polio": [DT], "dT(pa)": [DT],
    "Pneumococcal": ["Pneumococcal"], "Meningococcal": ["Meningococcal"], "RSV": ["RSV"],
    "Pneumococcal / Meningococcal": ["Pneumococcal", "Meningococcal"],
}
# Canton names as they appear in rule texts, to skip rules about OTHER cantons
CANTON_IN_RULE = {"NE": "neuch", "VD": "vaud", "GE": "gen", "TI": "ticino|tessin", "GL": "glarus",
                  "ZH": "zürich|zurich", "BE": "bern", "VS": "valais|wallis", "FR": "fribourg",
                  "JU": "jura", "AG": "aargau", "SG": "gallen", "GR": "graubünden"}
QUALIFICATION_WORDS = ("qualifi", "diplom", "fph", "weiterbildung", "formation")


def _s(v) -> str:
    return "" if pd.isna(v) else str(v).strip()


@lru_cache(maxsize=1)
def load() -> tuple[list[dict], dict]:
    """(rules, documents by id). Empty if the sheet is missing (the assistant then uses RAG only)."""
    if not SHEET.exists():
        return [], {}
    x = pd.read_excel(SHEET, sheet_name=["Rules", "Documents"])
    docs = {_s(d["ID"]): {"title": _s(d["Title"]), "file": _s(d["File"]), "version": _s(d["Version"]),
                          "date": _s(d["Date"]), "url": _s(d["URL / note"])}
            for _, d in x["Documents"].iterrows()}
    rules = []
    for _, r in x["Rules"].iterrows():
        quote = _s(r["Exact quote (DE, verbatim)"])
        if not quote or _s(r["Quote check (auto)"]) not in ("exact", "hyphenation"):
            continue  # only quotes the sheet's own check found in the document
        rules.append({
            "id": _s(r["Rule ID"]), "vaccine": _s(r["Vaccine"]), "layer": _s(r["Layer"])[:1],
            "rule": _s(r["Rule (plain English)"]), "quote": quote, "doc": _s(r["Doc ID"]),
            "document": _s(r["Document"]), "section": _s(r["Section"]),
            "page": _s(r["Page"]).removesuffix(".0"), "version": _s(r["Version"]),
            "date": _s(r["Doc date"]), "url": _s(r["URL"]),
        })
    return rules, docs


def version_of_file(file: str) -> str:
    """Document version for a PDF file name (used to give RAG passages a version too)."""
    for d in load()[1].values():
        if d["file"] and d["file"] == Path(file).name:
            return d["version"]
    return ""


def rule_by_id(rule_id: str) -> dict | None:
    """One rule-sheet row (with its verbatim quote and the document's title) or None."""
    rules, docs = load()
    for r in rules:
        if r["id"] == rule_id:
            return {**r, "doc_title": docs.get(r["doc"], {}).get("title") or r["document"]}
    return None


def headline_rule_id(vaccine: str) -> str | None:
    """The vaccine's main recommendation: its first medical (layer 1) rule in the sheet
    (FLU-01 "everyone 65+", HZ-01 "immunocompetent 65+", ...)."""
    for r in load()[0]:
        if r["layer"] == "1" and vaccine in SHEET_VACCINES.get(r["vaccine"], []):
            return r["id"]
    return None


def vaccines_of_rule(rule_id: str) -> list[str]:
    """Vaccines a rule-sheet rule is about (cantons.py names); [] for general or unknown rules."""
    for r in load()[0]:
        if r["id"] == rule_id:
            return SHEET_VACCINES.get(r["vaccine"], [])
    return []


def _other_canton(rule_text: str, canton: str | None) -> bool:
    low = rule_text.lower()
    return any(re.search(pat, low) for code, pat in CANTON_IN_RULE.items() if code != canton)


def rule_facts(vaccines: list[str], canton: str | None = None, about_pharmacy: bool = False,
               has_age: bool = False, question: str = "", layers: tuple | None = None) -> list[dict]:
    """Rule-sheet quotes relevant to the question, as numbered-source dicts.

    - every rule for the vaccines asked about (medical, cantonal, insurance, safety),
      except cantonal rules about another canton,
    - the general safety / refer-to-doctor rules (layer 0) whenever a vaccine is asked about,
    - general insurance rules only for questions about pharmacy / payment,
    - the age definition only when the question gives an age.
    """
    rules, docs = load()
    if not vaccines:
        return []
    q = question.lower()
    picked = []
    for r in rules:
        names = SHEET_VACCINES.get(r["vaccine"], [])
        if names:
            if not set(names) & set(vaccines):
                continue
            if r["layer"] == "2" and _other_canton(r["rule"], canton):
                continue
        elif r["vaccine"] == "All":
            if r["id"] == "GEN-09" and not any(w in q for w in QUALIFICATION_WORDS):
                continue
            keep = (r["layer"] == "0"
                    or (r["layer"] == "3" and about_pharmacy)
                    or (r["id"] == "GEN-15" and has_age))
            if not keep:
                continue
        else:
            continue
        if layers and r["layer"] not in layers:
            continue  # e.g. insurance / canton rows when the code computes those itself
        picked.append(r)
    return [{
        "title": f"{docs.get(r['doc'], {}).get('title') or r['document']}, {r['section']}, "
                 f"S. {r['page']} [rule sheet {r['id']}]",
        "date": r["date"],
        "version": r["version"],
        "url": r["url"],
        "text": r["quote"],
        "rule_id": r["id"],
    } for r in picked]
