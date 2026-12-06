"""Map what is written in a booklet (brand names, abbreviations, disease names in
DE/FR/IT/EN) to the antigens it protects against.

Neutral by design: brands are only used to *recognise* an entry. The app never
recommends a product, only antigens/diseases from the Swiss schedule.
Add missing names here - this table is the single place to extend coverage.
"""
from __future__ import annotations

import difflib
import re
import unicodedata

# Antigen keys used by the rules engine
D, T, P, POLIO, HIB, HEPB, HEPA = "diphtheria", "tetanus", "pertussis", "polio", "hib", "hepb", "hepa"
MMR, VAR, HPV, FLU, COVID, RSV, TBE, MEN = "mmr", "varicella", "hpv", "influenza", "covid19", "rsv", "tbe", "meningococcal"
PCV13, PCV15, PCV20, PCV21, PPSV23 = "pcv13", "pcv15", "pcv20", "pcv21", "ppsv23"
ZOSTER_RZV, ZOSTER_LIVE = "zoster_rzv", "zoster_live"
MEN_ACWY, MEN_B = "men_acwy", "men_b"  # serogroup detail; MEN alone = serogroup unknown

# name -> antigens. Keys are matched after normalisation (lowercase, no accents,
# no spaces/punctuation). Alphabetical inside each group: no brand is favoured.
NAMES: dict[str, list[str]] = {
    # --- Diphtheria / tetanus / pertussis / polio combinations ---
    "Adacel": [D, T, P], "Adacel Polio": [D, T, P, POLIO], "Boostrix": [D, T, P],
    "Boostrix Polio": [D, T, P, POLIO], "Ditanrix": [D, T], "Hexyon": [D, T, P, POLIO, HIB, HEPB],
    "Infanrix": [D, T, P], "Infanrix hexa": [D, T, P, POLIO, HIB, HEPB], "Infanrix IPV": [D, T, P, POLIO],
    "Infanrix IPV Hib": [D, T, P, POLIO, HIB], "Pentavac": [D, T, P, POLIO, HIB], "Repevax": [D, T, P, POLIO],
    "Revaxis": [D, T, POLIO],
    "Td-pur": [D, T], "Tetanol": [T], "Tetravac": [D, T, P, POLIO], "Vaxelis": [D, T, P, POLIO, HIB, HEPB],
    "dT": [D, T], "Td": [D, T], "DT": [D, T], "dTpa": [D, T, P], "Tdap": [D, T, P], "dTp": [D, T, P],
    "dTpa-IPV": [D, T, P, POLIO], "DTPa": [D, T, P], "DTPa-IPV": [D, T, P, POLIO],
    "DTPa-IPV-Hib": [D, T, P, POLIO, HIB], "DTPa-IPV-Hib-HBV": [D, T, P, POLIO, HIB, HEPB],
    "dT-IPV": [D, T, POLIO], "Tetanus": [T], "Tetanos": [T], "Tetano": [T], "Starrkrampf": [T],
    # older Swiss handwritten abbreviations ("DiTePer + Polio", "DTP-Polio", "DiTe Polio")
    "Di-Per-Te-Anatoxal": [D, P, T], "Di-Te-Anatoxal": [D, T], "Di-Per-Te-Anatoxal Berna": [D, P, T],
    "Diph": [D], "Diph Tetanus": [D, T], "Diph. Tetanus": [D, T],
    "Poloral": [POLIO], "Poloral Trivalent": [POLIO], "Polio oral": [POLIO],
    "DiTe": [D, T], "DiTePer": [D, T, P], "DiTePol": [D, T, POLIO], "DiTePerPol": [D, T, P, POLIO],
    "DiTePer + Polio": [D, T, P, POLIO], "DiTe + Polio": [D, T, POLIO],
    "DTPa-HBV-IPV-Hib": [D, T, P, POLIO, HIB, HEPB], "Infanrix DTPa-IPV": [D, T, P, POLIO],
    "DTP": [D, T, P], "DTC": [D, T, P],
    "Diphtherie": [D], "Diphterie": [D], "Diphtheria": [D], "Difterite": [D],
    "Pertussis": [P], "Keuchhusten": [P], "Coqueluche": [P], "Polio": [POLIO], "IPV": [POLIO],
    "Kinderlahmung": [POLIO], "Poliomyelite": [POLIO], "Hib": [HIB],
    # --- MMR / varicella ---
    "M-M-RVaxPro": [MMR], "MMR II": [MMR], "MMR-Vax": [MMR], "MMR Vax": [MMR], "Priorix": [MMR], "Priorix-Tetra": [MMR, VAR], "ProQuad": [MMR, VAR],
    "MMR": [MMR], "MMRV": [MMR, VAR], "ROR": [MMR], "RORV": [MMR, VAR], "MPR": [MMR], "MPRV": [MMR, VAR],
    "Masern": [MMR], "Rougeole": [MMR], "Morbillo": [MMR], "Measles": [MMR],
    "Varilrix": [VAR], "Varivax": [VAR], "Varizellen": [VAR], "Windpocken": [VAR], "Varicelle": [VAR],
    "Varicella": [VAR], "VZV": [VAR],
    # --- HPV ---
    "Cervarix": [HPV], "Gardasil": [HPV], "Gardasil 9": [HPV], "HPV": [HPV],
    # --- Hepatitis ---
    "Engerix-B": [HEPB], "HBVaxPro": [HEPB], "Heplisav B": [HEPB], "Hepatitis B": [HEPB], "Hepatite B": [HEPB],
    "Epatite B": [HEPB], "HBV": [HEPB], "Twinrix": [HEPA, HEPB], "Havrix": [HEPA], "Vaqta": [HEPA],
    "Epaxal": [HEPA], "Hepatitis A": [HEPA], "Hepatite A": [HEPA],
    # --- Pneumococcal (the generation matters for the 65+ rule) ---
    "Capvaxive": [PCV21], "PCV21": [PCV21], "Prevenar 13": [PCV13], "Prevnar 13": [PCV13], "PCV13": [PCV13],
    "Prevenar 20": [PCV20], "Apexxnar": [PCV20], "PCV20": [PCV20], "Vaxneuvance": [PCV15], "PCV15": [PCV15],
    "Pneumovax 23": [PPSV23], "PPV23": [PPSV23], "PPSV23": [PPSV23],
    # --- Herpes zoster ---
    "Shingrix": [ZOSTER_RZV], "Zostavax": [ZOSTER_LIVE],
    # --- Influenza (all seasonal flu vaccines count the same here) ---
    "Agrippal": [FLU], "Efluelda": [FLU], "Fluad": [FLU], "Fluarix": [FLU], "Fluarix Tetra": [FLU],
    "Flucelvax": [FLU], "Fluenz": [FLU], "Inflexal": [FLU], "Influvac": [FLU], "Influvac Tetra": [FLU],
    "Vaxigrip": [FLU], "Vaxigrip Tetra": [FLU], "Grippe": [FLU], "Influenza": [FLU], "Flu": [FLU],
    "Grippeimpfung": [FLU], "Vaccin grippe": [FLU], "Influenza vaccine": [FLU],
    # --- Others (recognised, not evaluated) ---
    "Comirnaty": [COVID], "Spikevax": [COVID], "Nuvaxovid": [COVID], "Covid-19": [COVID], "Covid": [COVID],
    "Abrysvo": [RSV], "Arexvy": [RSV], "mResvia": [RSV], "RSV": [RSV], "VRS": [RSV],
    "Encepur": [TBE], "FSME-Immun": [TBE], "FSME": [TBE], "TBE": [TBE], "Zecken": [TBE],
    "Bexsero": [MEN, MEN_B], "MenQuadfi": [MEN, MEN_ACWY], "Menveo": [MEN, MEN_ACWY],
    "Nimenrix": [MEN, MEN_ACWY], "Trumenba": [MEN, MEN_B], "MenACWY": [MEN, MEN_ACWY], "MCV-ACWY": [MEN, MEN_ACWY],
    "MenB": [MEN, MEN_B], "4CMenB": [MEN, MEN_B], "Mencevax": [MEN, MEN_ACWY], "ACWY": [MEN, MEN_ACWY],
    "Menjugate": [MEN], "NeisVac-C": [MEN],  # serogroup C only
    "Dukoral": ["cholera"], "Vivotif": ["typhoid"], "Typhim": ["typhoid"], "Stamaril": ["yellow_fever"],
    "Ixiaro": ["japanese_encephalitis"], "Rabipur": ["rabies"], "Verorab": ["rabies"],
    "Meningokokken": [MEN], "Meningocoques": [MEN],  # serogroup unknown
    "Pneumokokken": [PCV13],  # generation unknown -> treated as "older/unknown" PCV
    "Pneumocoques": [PCV13],
    "Herpes Zoster": [ZOSTER_RZV], "Gurtelrose": [ZOSTER_RZV], "Zona": [ZOSTER_RZV],
}

# Review screen picker: the Swiss booklet shorthand and common brands first (in this order), then
# every other name above. Every label is a key of NAMES, so picking one maps exactly like the reader.
CATALOG_FIRST = [
    "DiTePer + Polio", "DiTePer", "DiTe", "DiTe + Polio", "DT", "dT", "dTpa", "dTpa-IPV", "dT-IPV",
    "DTPa-IPV", "DTPa-IPV-Hib", "DTPa-HBV-IPV-Hib", "IPV", "Polio",
    "Boostrix", "Boostrix Polio", "Revaxis", "Repevax", "Td-pur", "Infanrix hexa", "Infanrix DTPa-IPV",
    "Priorix", "Priorix-Tetra", "M-M-RVaxPro", "ProQuad", "Varilrix", "FSME-Immun", "Encepur",
    "Engerix-B", "Twinrix", "Havrix", "Comirnaty", "Spikevax", "Shingrix", "Abrysvo",
    "Prevenar 13", "Prevenar 20", "Vaxneuvance", "Pneumovax 23", "Menveo", "Bexsero", "Gardasil 9",
]


def catalog() -> list[dict]:
    """[{label, antigens, common}] for the review picker; one entry per spelling."""
    seen, out = set(), []
    for label in CATALOG_FIRST + sorted(NAMES, key=str.lower):
        if label in seen:
            continue
        seen.add(label)
        out.append({"label": label, "antigens": NAMES[label], "common": label in CATALOG_FIRST})
    return out


# Section headings on booklet pages often name the disease, e.g. "Tetanus / Diphtherie"
SECTION_HINTS: dict[str, list[str]] = {k: v for k, v in NAMES.items() if not any(c.isdigit() for c in k)}


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


_INDEX = {_norm(k): (k, v) for k, v in NAMES.items()}

# Short codes (Td, dTp, Tdap, DTPa, MMR, Hib...) change meaning with one letter: "Td-pur" has no
# pertussis, "Tdap" has. So a short code only counts as a whole word of the text (never inside a
# longer, misread word like "Td-apli"), and it is never the target of a fuzzy guess.
SHORT_CODE = 5


def _word_bounds(text: str) -> set[int]:
    """Positions in _norm(text) where a word starts or ends (words = runs of letters/digits)."""
    bounds, pos = {0}, 0
    for word in re.split(r"[^a-z0-9]+", unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()):
        pos += len(word)
        bounds.add(pos)
    return bounds


def match_vaccine(text: str, section: str | None = None) -> dict:
    """Return {'canonical', 'antigens', 'score'} for free text from the booklet.

    score 1.0 = exact name, <1 = fuzzy match, 0 = not recognised.
    Falls back to the page section heading (e.g. a page titled 'Grippe')."""
    n = _norm(text)
    if n in _INDEX:
        k, v = _INDEX[n]
        return {"canonical": k, "antigens": v, "score": 1.0}
    # known names contained in the text, e.g. "Boostrix Ch.-B. AC37B..." or "DiTePer + Polio":
    # take the longest first, then every other name that does not overlap it, and join their antigens
    bounds = _word_bounds(text)

    def whole_words(key: str, start: int) -> bool:
        return len(key) > SHORT_CODE or (start in bounds and start + len(key) in bounds)

    contained = sorted((key for key in _INDEX if len(key) >= 3 and key in n
                        and any(whole_words(key, m.start()) for m in re.finditer(re.escape(key), n))),
                       key=len, reverse=True)
    if contained:
        taken: list[tuple[int, int]] = []
        antigens: list[str] = []
        for key in contained:
            for start in (m.start() for m in re.finditer(re.escape(key), n)):
                span = (start, start + len(key))
                if not whole_words(key, start) or any(span[0] < b and a < span[1] for a, b in taken):
                    continue
                taken.append(span)
                antigens += [x for x in _INDEX[key][1] if x not in antigens]
                break
        return {"canonical": _INDEX[contained[0]][0], "antigens": antigens, "score": 0.9}
    # fuzzy only towards full names: a typo in "Boostrix" is still Boostrix, but "Td-apli" is not "Tdap"
    close = difflib.get_close_matches(n, [k for k in _INDEX if len(k) > SHORT_CODE], n=1, cutoff=0.75) if n else []
    if close:
        k, v = _INDEX[close[0]]
        ratio = difflib.SequenceMatcher(None, n, close[0]).ratio()
        return {"canonical": k, "antigens": v, "score": round(ratio * 0.9, 2)}
    if section:
        res = match_vaccine(section)
        if res["score"] > 0:
            return {**res, "score": min(res["score"], 0.6), "from_section": True}
    return {"canonical": None, "antigens": [], "score": 0.0}
