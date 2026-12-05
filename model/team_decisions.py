"""Source conflicts the team has already decided, read from the data files (not written in code).

- data/decision_tree/cantons.csv: which (canton, vaccine) rows are in status "conflict" and what
  pharmaSuisse says for them;
- docs/source-conflicts.md, table "Resolved": the conflict id (CC-xx) and the decision text.
decision_line() returns one citable line for the language model, or "" if nothing was decided.
"""
import csv
import re
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV = ROOT / "data" / "decision_tree" / "cantons.csv"
DOC = ROOT / "docs" / "source-conflicts.md"
# vaccine names of the organisers' table -> keys of cantons.csv
VACCINE_KEYS = {"Pneumococcal": "pneumococcal", "Meningococcal": "meningococcal"}


@lru_cache(maxsize=1)
def _decisions() -> dict[tuple[str, str], str]:
    out: dict[tuple[str, str], str] = {}
    if not CSV.exists() or not DOC.exists():
        return out
    with CSV.open(encoding="utf-8") as f:
        conflicts = [r for r in csv.DictReader(f) if r["status"] == "conflict" and r["pharmasuisse"] == "Allowed"]
    rows = []
    for line in DOC.read_text(encoding="utf-8").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 3 and re.match(r"CC-\d+", cells[0]) and "Team decision" in cells[2]:
            rows.append(cells)
    for r in conflicts:
        key = r["vaccine"]
        for ids, what, applied in ((c[0], c[1], c[2]) for c in rows):
            if not what.startswith(r["canton"] + " ") or key not in what.lower():
                continue
            order = [k for k in sorted({k for k in VACCINE_KEYS.values() if k in what.lower()},
                                       key=lambda k: what.lower().index(k))]
            id_list = [i.strip() for i in ids.split(",")]
            cid = id_list[order.index(key)] if len(id_list) == len(order) else ", ".join(id_list)
            applied = re.sub(r"\*\*|`", "", applied).replace("Team decision: ", "")
            out[(r["canton"], key)] = (
                f"Team decision (source conflict {cid}): {applied.strip().rstrip('.')}. "
                f"Reason: the cantonal order ({r['source_date']}) does not list this vaccine, "
                f"the pharmaSuisse overview shows it as allowed; the team follows pharmaSuisse")
    return out


def decision_line(canton: str, vaccine: str) -> str:
    return _decisions().get((canton, VACCINE_KEYS.get(vaccine, vaccine)), "")
