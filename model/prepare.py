import json
import re
from collections import Counter
from pathlib import Path

import pymupdf

HERE = Path(__file__).resolve().parent  # paths work from any working directory
DATA_DIR = HERE / "data"
OUT_JSONL = HERE / "chunks.jsonl"
OUT_PREVIEW = HERE / "chunks_preview.md"

MAX_CHARS = 2200
MIN_CHARS = 400
OVERLAP_LINES = 2

DOCS = [
    {
        "match": "Schweizerischer_Impfplan_2026",
        "title": "Schweizerischer Impfplan 2026 (BAG/EKIF)",
        "short": "Impfplan 2026",
        "published": "2026-02-01",
        "valid_from": "2026-02-01",
        "skip_pages": [3, 4, 5, 33, 34, 37, 46, 47, 48, 49, 50],
    },
    {
        "match": "KLV_Art12a_Referenzdokument",
        "title": "Art. 12a KLV Referenzdokument Prophylaktische Impfungen (Version 1.1.2027)",
        "short": "KLV Art. 12a Referenzdokument",
        "published": "2026-06-24",
        "valid_from": "2027-01-01",
        "skip_pages": [1],
    },
    {
        "match": "Bulletin_2026_RSV",
        "title": "BAG Bulletin: Empfehlungen zur Impfung und Immunisierung gegen RSV, Update 2026",
        "short": "BAG Bulletin RSV 2026",
        "published": "2026-09-29",
        "valid_from": "2026-09-29",
        "skip_pages": [12],
    },
    {
        "match": "Kommentar_KLV_Aenderungen",
        "title": "Kommentar zu den Änderungen der KLV vom 9. Juni 2026 (per 1.7.2026 und 1.1.2027)",
        "short": "Kommentar KLV-Änderungen",
        "published": "2026-06-24",
        "valid_from": "2026-07-01",
        "skip_pages": [1, 2],
    },
]

# Some PDF extractors turn German umlauts into odd symbols. Fix them if they appear.
UMLAUT_FIXES = {"¸": "ü", "‰": "ä", "ˆ": "ö", "ƒ": "Ä", "÷": "Ö", "‹": "Ü", "ﬂ": "ß", "´": "«", "ª": "»"}

# Lines that look like section headings: "4.6. Impfung gegen ...", "c) Hepatitis-B ...",
# "1.1 Alter 0–3 Jahre", "Tabelle 2", "Abbildung 1"
HEADING_RE = re.compile(
    r"^(\d+(\.\d+)+\.?\s+[A-ZÄÖÜ].{3,}"   # 1.1 Alter ..., 4.6. Impfung gegen ...
    r"|\d\.\s+[A-ZÄÖÜ].{3,}"                # 2. Nachholimpfung ...
    r"|[a-z]\)\s+[A-ZÄÖÜ].{3,}"              # c) Hepatitis-B ...
    r"|Tabelle \d+.*|Abbildung \d+.*)$"
)
NUMBER_ONLY_RE = re.compile(r"^\d+\.(\d+\.?)?$")  # "4.6." alone on a line


def normalize(line: str) -> str:
    """Normalize a line so repeated headers/footers can be recognized across pages."""
    return re.sub(r"\d+", "#", line.strip())


def clean_text(text: str) -> str:
    if any(bad in text for bad in ("¸", "‰", "ˆ")):
        for bad, good in UMLAUT_FIXES.items():
            text = text.replace(bad, good)
    text = text.replace("\xad\n", "").replace("\xad", "")  # soft hyphens from line breaks
    text = text.replace("\t", " ")
    return text


def page_lines(doc) -> list[list[str]]:
    """Extract lines per page and drop repeated headers/footers."""
    pages = []
    for page in doc:
        lines = [l.strip() for l in clean_text(page.get_text()).split("\n")]
        pages.append([l for l in lines if l])

    # A line in the first 6 or last 4 lines of a page that repeats on >= 40% of pages
    # is a header or footer (e.g. "Schweizerischer Impfplan 2026", "6/21", timestamps).
    edge_counts = Counter()
    for lines in pages:
        edge = set(normalize(l) for l in lines[:6] + lines[-4:])
        edge_counts.update(edge)
    threshold = max(2, int(0.4 * len(pages)))
    repeated = {n for n, c in edge_counts.items() if c >= threshold}

    cleaned = []
    for lines in pages:
        keep = []
        for i, l in enumerate(lines):
            at_edge = i < 6 or i >= len(lines) - 4
            if at_edge and normalize(l) in repeated:
                continue
            keep.append(l)
        cleaned.append(keep)
    return cleaned


def chunk_document(path: Path, meta: dict) -> list[dict]:
    doc = pymupdf.open(path)
    pages = page_lines(doc)
    chunks, current, start_page, last_page, section = [], [], None, None, ""

    def flush(keep_overlap=True):
        nonlocal current, start_page
        end_page = last_page
        body = "\n".join(current).strip()
        if len(body) > 80:
            chunks.append({
                "doc": meta["short"],
                "title": meta["title"],
                "section": section,
                "page_start": start_page,
                "page_end": end_page,
                "published": meta["published"],
                "valid_from": meta["valid_from"],
                "file": path.name,
                "text": body,
            })
        # overlap only when a long section is cut in the middle, not at a new heading
        current = current[-OVERLAP_LINES:] if (body and keep_overlap) else []
        start_page = end_page if current else None

    for page_no, lines in enumerate(pages, start=1):
        if page_no in meta["skip_pages"]:
            continue
        i = 0
        while i < len(lines):
            line = lines[i]
            if NUMBER_ONLY_RE.match(line) and i + 1 < len(lines):
                line = f"{line} {lines[i + 1]}"
                i += 1
            size = sum(len(l) + 1 for l in current)
            is_heading = (bool(HEADING_RE.match(line)) and len(line) < 140
                          and not line.endswith((".", ",", ";")))
            if is_heading and size >= MIN_CHARS:
                flush(keep_overlap=False)
            if is_heading:
                section = line
            if size + len(line) > MAX_CHARS:
                flush()
            if start_page is None:
                start_page = page_no
            current.append(line)
            last_page = page_no
            i += 1
    flush()
    return chunks


def main():
    all_chunks = []
    for meta in DOCS:
        matches = list(DATA_DIR.glob(f"*{meta['match']}*.pdf"))
        if not matches:
            print(f"!! not found: {meta['match']}")
            continue
        chunks = chunk_document(matches[0], meta)
        print(f"{meta['short']:32s} {len(chunks):4d} chunks")
        all_chunks.extend(chunks)

    for n, c in enumerate(all_chunks):
        c["id"] = f"c{n:04d}"

    with OUT_JSONL.open("w", encoding="utf-8") as f:
        for c in all_chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    with OUT_PREVIEW.open("w", encoding="utf-8") as f:
        for c in all_chunks:
            f.write(f"## {c['id']} | {c['doc']} | S. {c['page_start']}-{c['page_end']} | {c['section']}\n\n")
            f.write(c["text"] + "\n\n---\n\n")

    if not all_chunks:
        raise SystemExit(f"No source PDFs found in {DATA_DIR}. Copy the official documents of the GSK data pack "
                         "(01_Official_documents/*.pdf) into that folder, then run this again.")
    sizes = [len(c["text"]) for c in all_chunks]
    print(f"\nTotal: {len(all_chunks)} chunks, avg {sum(sizes) // len(sizes)} chars, "
          f"max {max(sizes)} chars -> {OUT_JSONL}, {OUT_PREVIEW}")


if __name__ == "__main__":
    main()
