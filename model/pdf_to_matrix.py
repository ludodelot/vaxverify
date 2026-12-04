"""Read the pharmaSuisse vaccination table (PDF) -> matrix (CSV) -> detailed JSON.

The PDF is vector-based, so nothing is guessed by a model:
  - column / row positions come from the header and canton labels in the text layer,
  - "erlaubt" / "nicht erlaubt" comes from the fill colour of each cell (green / red),
  - "*" (nur Folgeimpfungen) and notes like ">27 Jahre" are the text inside a cell.

Usage:
  python model/pdf_to_matrix.py                 # newest PDF in samples/materials/
  python model/pdf_to_matrix.py path/to/file.pdf
Writes model/impfmatrix.csv (1 = erlaubt, 0 = nicht erlaubt) and model/impfmatrix.json.
"""
import json
import re
import sys
from pathlib import Path

import pandas as pd
import pymupdf

HERE = Path(__file__).resolve().parent
MATERIALS = HERE.parent / "samples" / "materials"
OUT_CSV = HERE / "impfmatrix.csv"
OUT_JSON = HERE / "impfmatrix.json"

CANTON_RE = re.compile(r"^[A-Z]{2}$")
# Header text as printed -> clean column name (same names as vacApproval.py)
HEADER_FIX = {"Meningo- kokken": "Meningokokken", "Pneumo- kokken": "Pneumokokken",
              "Tollwut1": "Tollwut", "Alter [Jahre]": "Alter"}


def find_columns(words, header_top, header_bottom):
    """Group header words into columns: words whose x-ranges overlap (or nearly touch)
    belong to the same column, e.g. 'Hep.' + 'A' or 'Meningo-' over 'kokken'."""
    hw = sorted((w for w in words if header_top <= w[1] and w[3] <= header_bottom),
                key=lambda w: w[0])
    cols = []  # [x0, x1, [words]]
    for w in hw:
        if cols and w[0] <= cols[-1][1] + 6:
            cols[-1][1] = max(cols[-1][1], w[2])
            cols[-1][2].append(w)
        else:
            cols.append([w[0], w[2], [w]])
    result = []
    for x0, x1, ws in cols:
        ws.sort(key=lambda w: (round(w[1]), w[0]))  # reading order: line by line
        name = " ".join(w[4] for w in ws)
        result.append((HEADER_FIX.get(name, name), (x0 + x1) / 2))
    return result


def cell_colour(drawings, x, y):
    """'erlaubt' if the filled rectangle under (x, y) is green, 'nicht erlaubt' if red."""
    for d in drawings:
        fill = d.get("fill")
        if fill and d["rect"].contains(pymupdf.Point(x, y)):
            r, g, b = fill
            if g > r + 0.05:
                return "erlaubt"
            if r > g + 0.05:
                return "nicht erlaubt"
    return None


def read_pdf(path: Path):
    page = pymupdf.open(path)[0]
    words = page.get_text("words")  # (x0, y0, x1, y1, text, ...)
    drawings = [d for d in page.get_drawings() if d.get("fill")]
    drawings.sort(key=lambda d: d["rect"].width * d["rect"].height)  # smallest (=cell) first

    kanton_hdr = next(w for w in words if w[4] == "Kanton")
    rows = [w for w in words if CANTON_RE.match(w[4]) and abs(w[0] - kanton_hdr[0]) < 5
            and w[1] > kanton_hdr[3]]
    first_row_top = min(w[1] for w in rows)
    header_top = min(w[1] for w in words if w[3] > kanton_hdr[1] - 15 and w[1] < first_row_top
                     and w[4] in ("Alter", "Meningo-", "Pneumo-", "Herpes"))
    columns = find_columns(words, header_top - 1, first_row_top - 1)
    vaccines = [(n, x) for n, x in columns if n not in ("Kanton", "Alter")]
    alter_x = next(x for n, x in columns if n == "Alter")
    col_w = min(b[1] - a[1] for a, b in zip(columns, columns[1:]))
    row_h = min(b[1] - a[1] for a, b in zip(rows, rows[1:]))

    def text_in_cell(x, y):
        return " ".join(w[4] for w in words if abs((w[0] + w[2]) / 2 - x) < col_w / 2
                        and abs((w[1] + w[3]) / 2 - y) < row_h / 2).strip()

    table = {}
    for rw in rows:
        kanton, y = rw[4], (rw[1] + rw[3]) / 2
        alter = int(text_in_cell(alter_x, y))
        cells = {}
        for name, x in vaccines:
            # sample colour left of centre so the '*' text does not matter
            status = cell_colour(drawings, x - col_w * 0.3, y)
            if status is None:
                raise ValueError(f"no colour found for {kanton} / {name}")
            cells[name] = (status, text_in_cell(x, y))
        table[kanton] = (alter, cells)

    title = next((l for l in page.get_text().splitlines() if "Stand:" in l), "").strip()
    stand = re.search(r"Stand:\s*(\d{2})\.(\d{2})\.(\d{4})", title)
    stand = f"{stand[3]}-{stand[2]}-{stand[1]}" if stand else None
    return title, stand, [n for n, _ in vaccines], table


def to_matrix(vaccines, table) -> pd.DataFrame:
    df = pd.DataFrame.from_dict(
        {k: [int(cells[v][0] == "erlaubt") for v in vaccines] for k, (_, cells) in table.items()},
        orient="index", columns=vaccines)
    df.index.name = "Kanton"
    df.insert(0, "Alter", [alter for alter, _ in table.values()])
    return df


def to_json(path, title, stand, vaccines, table) -> dict:
    kantone = {}
    for k, (alter, cells) in table.items():
        detail = {}
        for v in vaccines:
            status, mark = cells[v]
            allowed = status == "erlaubt"
            only_follow_up = allowed and mark == "*"
            note = mark if mark and mark != "*" else None
            detail[v] = {
                "erlaubt": allowed,
                "nur_folgeimpfungen": only_follow_up,
                "hinweis": note,
                "status": ("nicht erlaubt" if not allowed else
                           "nur Folgeimpfungen" if only_follow_up else "erlaubt"),
            }
        kantone[k] = {
            "mindestalter": alter,
            "impfungen": detail,
            "erlaubt": [v for v in vaccines if detail[v]["status"] == "erlaubt"],
            "nur_folgeimpfungen": [v for v in vaccines if detail[v]["nur_folgeimpfungen"]],
            "nicht_erlaubt": [v for v in vaccines if not detail[v]["erlaubt"]],
        }
    return {
        "quelle": "pharmaSuisse",
        "titel": title,
        "stand": stand,
        "datei": path.name,
        "legende": {
            "*": "Nur Folgeimpfungen erlaubt",
            "Tollwut": "Nur die präexpositionelle Impfung ist erlaubt",
            "hinweis": "Es gelten übergeordnet immer die kantonalen Bestimmungen.",
        },
        "impfungen": vaccines,
        "kantone": kantone,
    }


def main():
    if len(sys.argv) > 1:
        path = Path(sys.argv[1])
    else:
        pdfs = sorted(MATERIALS.glob("*.pdf"), key=lambda p: p.stat().st_mtime)
        if not pdfs:
            sys.exit(f"No PDF in {MATERIALS}")
        path = pdfs[-1]

    title, stand, vaccines, table = read_pdf(path)

    df = to_matrix(vaccines, table)
    pd.set_option("display.width", 250)
    pd.set_option("display.max_columns", None)
    print(df, "\n")
    df.to_csv(OUT_CSV)

    data = to_json(path, title, stand, vaccines, table)
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(table)} Kantone x {len(vaccines)} Impfungen -> {OUT_CSV.name}, {OUT_JSON.name}")


if __name__ == "__main__":
    main()
