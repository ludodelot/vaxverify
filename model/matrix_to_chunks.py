"""Turn the pharmaSuisse vaccination matrix into text chunks for the RAG database.

Usage: python matrix_to_chunks.py   -> writes matrix_chunks.jsonl
"""
import json
from pathlib import Path

from vacApproval import df

HERE = Path(__file__).resolve().parent  # paths work from any working directory
OUT_FILE = HERE / "matrix_chunks.jsonl"

# Same metadata fields as in chunks.jsonl, so format_context() works unchanged
META = {
    "doc": "pharmasuisse_impfmatrix",
    "title": "Erlaubte Impfungen in der Apotheke nach Kantonen (pharmaSuisse)",
    "page_start": 1,
    "page_end": 1,
    "published": "2026-11-11",
    "valid_from": "2026-11-11",
    "file": "pharmasuisse_impfungen_kantone.pdf",
}

# Full names, so the search also finds "Gürtelrose", "Keuchhusten", "Polio" etc.
NAMES = {
    "Covid-19": "Covid-19",
    "Grippe": "Grippe (Influenza)",
    "FSME": "FSME (Frühsommer-Meningoenzephalitis, Zeckenimpfung)",
    "Hep. A": "Hepatitis A",
    "Hep. B": "Hepatitis B",
    "Hep. AB": "Hepatitis A und B (Kombinationsimpfung)",
    "MMR": "MMR (Masern, Mumps, Röteln)",
    "dTpa": "dTpa (Diphtherie, Tetanus/Starrkrampf, Pertussis/Keuchhusten)",
    "IPV": "IPV (Poliomyelitis/Kinderlähmung)",
    "HPV": "HPV (humane Papillomaviren)",
    "Meningokokken": "Meningokokken",
    "Pneumokokken": "Pneumokokken",
    "Herpes Zoster": "Herpes Zoster (Gürtelrose)",
    "Varizellen": "Varizellen (Windpocken)",
    "RSV": "RSV (Respiratorisches Synzytial-Virus)",
    "Tollwut": "Tollwut (nur präexpositionelle Impfung)",
}

# Cells marked * in the matrix: green, but only follow-up vaccinations
FOLGE = {
    "GL": ["Hep. A", "Hep. B", "Hep. AB"],
    "GR": ["Hep. A", "Hep. B", "Hep. AB", "MMR", "dTpa", "IPV", "HPV",
           "Meningokokken", "Pneumokokken", "Varizellen", "Tollwut"],
    "JU": ["MMR"],
    "TI": ["Varizellen"],
    "UR": ["Hep. A", "Hep. B", "Hep. AB"],
    "VD": ["Hep. A", "Hep. B", "Hep. AB", "dTpa", "Herpes Zoster"],
}
# Other special notes on green cells
NOTES = {("VD", "HPV"): "nur für Personen über 27 Jahre"}

VACCINES = [c for c in df.columns if c != "Alter"]


def status(kanton: str, vac: str) -> str:
    """'erlaubt', 'nur Folgeimpfungen' or 'nicht erlaubt' (+ special note)."""
    if df.at[kanton, vac] == 0:
        return "nicht erlaubt"
    s = "nur Folgeimpfungen" if vac in FOLGE.get(kanton, []) else "erlaubt"
    note = NOTES.get((kanton, vac))
    return f"{s} ({note})" if note else s


def canton_chunks() -> list[dict]:
    """One chunk per canton: what can/can't be vaccinated there."""
    chunks = []
    for k in df.index:
        groups = {"erlaubt": [], "nur Folgeimpfungen": [], "nicht erlaubt": []}
        for v in VACCINES:
            s = status(k, v)
            key = s.split(" (")[0]
            extra = s[len(key):]  # e.g. " (nur für Personen über 27 Jahre)"
            groups[key].append(NAMES[v] + extra)
        text = (
            f"Impfungen in der Apotheke im Kanton {k} (ab {df.at[k, 'Alter']} Jahren).\n"
            f"Erlaubt: {', '.join(groups['erlaubt']) or 'keine'}.\n"
            f"Nur Folgeimpfungen erlaubt: {', '.join(groups['nur Folgeimpfungen']) or 'keine'}.\n"
            f"Nicht erlaubt: {', '.join(groups['nicht erlaubt']) or 'keine'}."
        )
        chunks.append({"id": f"impfmatrix_kanton_{k}",
                       "section": f"Kanton {k}", "text": text, **META})
    return chunks


def vaccine_chunks() -> list[dict]:
    """One chunk per vaccine: in which cantons it is allowed.
    Needed for questions like 'In welchen Kantonen darf man RSV impfen?',
    which canton chunks (top 5 of 26) can't answer."""
    chunks = []
    for v in VACCINES:
        groups = {"erlaubt": [], "nur Folgeimpfungen": [], "nicht erlaubt": []}
        for k in df.index:
            s = status(k, v)
            key = s.split(" (")[0]
            groups[key].append(k + s[len(key):])
        text = (
            f"Impfung {NAMES[v]} in der Apotheke nach Kantonen (ab 16 Jahren).\n"
            f"Erlaubt in: {', '.join(groups['erlaubt']) or 'keinem Kanton'}.\n"
            f"Nur Folgeimpfungen in: {', '.join(groups['nur Folgeimpfungen']) or 'keinem Kanton'}.\n"
            f"Nicht erlaubt in: {', '.join(groups['nicht erlaubt']) or 'keinem Kanton'}."
        )
        slug = v.replace(". ", "").replace(" ", "_").replace("-", "")
        chunks.append({"id": f"impfmatrix_impfung_{slug}",
                       "section": f"Impfung {v}", "text": text, **META})
    return chunks


if __name__ == "__main__":
    chunks = canton_chunks() + vaccine_chunks()
    with OUT_FILE.open("w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    print(f"{len(chunks)} chunks -> {OUT_FILE}")