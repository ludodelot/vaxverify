"""Extract the team's data from the repo (branch main) into prototype/data/team-data.js.

Reads: data/rule-sheet/GSK_rule_sheet_draft.xlsx, data/rule-sheet/patient_texts.md, data/rule-sheet/brands.csv, model/vacApproval.py.
Usage: python3 -I tools/build_ui_teamdata.py . [git ref, default main]   (writes static/vv/data/team-data.js)
No network. Values are copied verbatim; nothing is invented.
"""
import ast, csv, io, json, re, subprocess, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

REPO, REF = Path(sys.argv[1]), (sys.argv[2] if len(sys.argv) > 2 else "main")
OUT = Path(__file__).resolve().parent.parent / "static/vv/data/team-data.js"

def show(path: str) -> bytes:
    return subprocess.run(["git", "-C", str(REPO), "show", f"{REF}:{path}"], check=True, capture_output=True).stdout

# ---------- rule sheet ----------
M = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
z = zipfile.ZipFile(io.BytesIO(show("data/rule-sheet/GSK_rule_sheet_draft.xlsx")))
names = [s.get("name") for s in ET.fromstring(z.read("xl/workbook.xml")).iter(M + "sheet")]
def sheet(name):
    sh = ET.fromstring(z.read(f"xl/worksheets/sheet{names.index(name) + 1}.xml"))
    rows = []
    for r in sh.iter(M + "row"):
        vals = []
        for c in r.iter(M + "c"):
            t = c.find(".//" + M + "t"); v = c.find(M + "v")
            vals.append((t.text if t is not None else (v.text if v is not None else "")) or "")
        rows.append(vals)
    head, body = rows[0], rows[1:]
    return [dict(zip(head, r + [""] * (len(head) - len(r)))) for r in body if any(x.strip() for x in r)]

VAC = {"Influenza": "influenza", "COVID-19": "covid19", "TBE (FSME)": "tbe", "Herpes zoster": "zoster", "dT(pa) ± polio": "dt", "dT(pa)": "dt",
       "Pneumococcal": "pneumococcal", "Meningococcal": "meningococcal", "RSV": "rsv", "All": "all", "Pneumococcal / Meningococcal": "pneumococcal"}
rules = []
for r in sheet("Rules"):
    if not r.get("Rule ID"):
        continue
    rules.append({
        "id": r["Rule ID"], "vaccine": VAC.get(r["Vaccine"], r["Vaccine"]), "layer": int(r["Layer"][:1]) if r["Layer"][:1].isdigit() else None,
        "rule": r["Rule (plain English)"], "output": r["Output"], "quote": r["Exact quote (DE, verbatim)"], "doc": r["Doc ID"],
        "section": r["Section"], "page": r["Page"], "version": r["Version"], "check": r["Quote check (auto)"],
        "verified": r["Verified by (initials, date)"], "flag": r["Conflict / flag"],
    })
docs = [{"id": d["ID"], "title": d["Title"], "version": d["Version"], "date": d["Date"]} for d in sheet("Documents") if d.get("ID")]
cc = [{"id": d["ID"], "canton": d["Canton"], "vaccine": d["Vaccine"], "table": d["Cantonal table says"], "pharmasuisse": d["pharmaSuisse 11.11.2026 says"],
       "type": d["Type"], "what": d["What is going on"], "engine": d["What the engine should do"]} for d in sheet("Cantonal_conflicts") if d.get("ID")]
sc = [{"id": d["ID"], "topic": d["Topic"], "a": d["Source A says"], "b": d["Source B says"], "handling": d["Suggested handling"]} for d in sheet("Source_conflicts") if d.get("ID")]
bk = [{k: v for k, v in d.items()} for d in sheet("Booklets") if d.get("Booklet")]

# ---------- cantonal table (pharmaSuisse) ----------
src = show("model/vacApproval.py").decode()
cols = ast.literal_eval(re.search(r"columns\s*=\s*(\[.*?\])", src, re.S).group(1))
data = {}
for m in re.finditer(r'"([A-Z]{2})":\s*\[([^\]]*)\]', src):
    data[m.group(1)] = [int(x) for x in m.group(2).split(",") if x.strip()]
COLMAP = {"Covid-19": "covid19", "Grippe": "influenza", "FSME": "tbe", "dTpa": "dt", "Pneumokokken": "pneumococcal",
          "Herpes Zoster": "zoster", "Meningokokken": "meningococcal", "RSV": "rsv"}
canton = {c: {COLMAP[col]: row[i] for i, col in enumerate(cols) if col in COLMAP} for c, row in data.items()}
canton_detail, cantonal_source = {}, "pharmaSuisse, Stand 11.11.2026 (model/vacApproval.py; footnoted cells flattened to 1)"
try:  # richer matrix from the PDF (Artem, model/impfmatrix.json): min age, follow-up only, cell notes
    im = json.loads(show("model/impfmatrix.json"))
    for c, row in im["kantone"].items():
        vac = {COLMAP[k]: {"allowed": bool(v.get("erlaubt")), "follow_up_only": bool(v.get("nur_folgeimpfungen")), "note": v.get("hinweis")}
               for k, v in row["impfungen"].items() if k in COLMAP}
        canton_detail[c] = {"min_age": row.get("mindestalter"), "vaccines": vac}
        canton[c] = {k: int(v["allowed"]) for k, v in vac.items()}
    cantonal_source = f'{im.get("titel")} (model/impfmatrix.json)'
except subprocess.CalledProcessError:
    pass

# ---------- patient texts ----------
md = show("data/rule-sheet/patient_texts.md").decode()
KEYS = [("influenza", r"Influenza"), ("covid19", r"COVID"), ("tbe", r"Tick-borne|FSME"), ("zoster", r"Shingles|zoster"),
        ("dt", r"Diphtheria|Tetanus|dT"), ("pneumococcal", r"Pneumococ"), ("meningococcal", r"Meningococ"), ("rsv", r"RSV")]
patient = {"safety": {}, "texts": {}}
for lang, code in (("DE", "de"), ("FR", "fr"), ("IT", "it"), ("EN", "en")):
    m = re.search(rf"^- {lang}: (.+)$", md, re.M)
    if m: patient["safety"][code] = m.group(1).strip()
for block in re.split(r"\n## ", md)[1:]:
    title = block.splitlines()[0]
    key = next((k for k, pat in KEYS if re.search(pat, title)), None)
    if not key or key in patient["texts"]:
        continue
    srcm = re.search(r"^Source: (.+)$", block, re.M)
    entry = {"title": title.split(". ", 1)[-1], "source": srcm.group(1).strip() if srcm else ""}
    for lang, code in (("DE", "de"), ("FR", "fr"), ("IT", "it"), ("EN", "en")):
        m = re.search(rf"^\*\*{lang}\.\*\* (.+)$", block, re.M)
        if m: entry[code] = m.group(1).strip()
    patient["texts"][key] = entry

# ---------- brands ----------
brands = [{"brand": r["brand"], "vaccine": r["in_scope_vaccine"], "type": r["vaccine_type_active_substance"]}
          for r in csv.DictReader(io.StringIO(show("data/rule-sheet/brands.csv").decode()))]

sha = subprocess.run(["git", "-C", str(REPO), "rev-parse", "--short", REF], capture_output=True, text=True).stdout.strip()
payload = {"source": {"ref": REF, "commit": sha, "files": ["data/rule-sheet/GSK_rule_sheet_draft.xlsx", "data/rule-sheet/patient_texts.md", "data/rule-sheet/brands.csv", "model/vacApproval.py"],
                      "cantonal_table": cantonal_source, "rule_sheet": "Entwurf 04.12.2026"},
           "rules": rules, "documents": docs, "cantonal_conflicts": cc, "source_conflicts": sc, "booklets": bk,
           "canton": canton, "canton_detail": canton_detail, "patient": patient, "brands": brands}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("// GENERATED by _tools/build_teamdata.py from the team's files (read-only). Do not edit.\nwindow.TEAM = "
               + json.dumps(payload, ensure_ascii=False) + ";\n", encoding="utf-8")
by_layer = {l: sum(1 for r in rules if r["layer"] == l) for l in range(4)}
print(f"commit {sha}: rules {len(rules)} {by_layer}, docs {len(docs)}, cc {len(cc)}, sc {len(sc)}, booklets {len(bk)}, cantons {len(canton)}, "
      f"canton detail {len(canton_detail)}, patient texts {len(patient['texts'])} {sorted(patient['texts'])}, safety langs {sorted(patient['safety'])}, brands {len(brands)}")
