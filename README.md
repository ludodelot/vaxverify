# Booklet reader (offline) – START Hack 2026, GSK case, part B

**New default UI:** START Pharma's forest-green consultation workspace, with patient intake, booklet demo, home-page outcomes, learning mode and a printable QR ticket. [Preview and walkthrough](docs/emerald-ui.md). Open `/` after starting the server; the previous extraction UI is at `/legacy`. The new UI remains an explicitly labelled frontend prototype.

![START Pharma consultation workspace](docs/screenshots/emerald/01-home.jpg)

Photo of a Swiss vaccination booklet → entries read by a **local** vision model →
pharmacist reviews/corrects every uncertain row → **explicit coded rules** give a status
for the 6 core vaccines (flu, COVID-19, TBE/FSME, shingles, dT/dTpa, pneumococcal) with
"Show calculation" and the exact cited passage (DE + FR, document, version, page, link, date).

Nothing is stored: no database, no files written, the image stays in memory and only goes
to Ollama on `localhost`. The code refuses a non-local Ollama host or a `*-cloud` model.

## Setup (10 min + model download)

```bash
# 1. Ollama  (https://ollama.com/download) then pull a vision model (~6 GB, do it on good wifi)
ollama pull qwen3-vl:8b          # default. Low on RAM? -> qwen3-vl:2b or qwen2.5vl:3b

# 2. App
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
# open http://localhost:8000
```

Other model: `BOOKLET_MODEL=qwen2.5vl:7b uvicorn app.main:app --port 8000`
No Ollama yet / demo safety net: `BOOKLET_MOCK=1 uvicorn app.main:app --port 8000`
(or tick "Demo mode" in the page) – returns the pre-recorded answer for the sample images.

Tests: `pytest -q` (rules, date parsing, citations exist in DE+FR, DE/FR identical, privacy guard).

## How it works

| Step | File | Notes |
|---|---|---|
| Read photo | `app/extract.py` | Ollama `/api/chat` with JSON schema, temperature 0, image downscaled to 1600 px. Model gives a confidence per field; we lower it if the date doesn't parse or the name isn't in the dictionary. Unreadable → `null` + flag, never a guess. |
| Brand → antigen | `app/vaccines.py` | One neutral table (brands, abbreviations, DE/FR/IT/EN disease names), fuzzy matching, falls back to the page heading ("Grippe"). Add names here. |
| Review | `static/app.js` | Orange rows must be confirmed or fixed before status can be computed. |
| Status rules | `app/rules.py` | Pure Python, no LLM. `evaluate(doses, person, ref_date)`. Statuses: `up_to_date`, `booster_due`, `catch_up`, `info_missing`, `not_indicated`. Unknown facts → `info_missing` + the question to ask. |
| Sources | `app/sources.json` | Every rule cites ids from here. |

**Shared format** (agreed with the counter-assistant / rules-engine): each entry is
`{row, page_ref, raw_text, product_name, antigens[], date (ISO or null), date_precision, dose, batch, confidence 0-1, field_confidence{}, flags[]}`.
If the team's shared engine owns the status logic, call it instead of `rules.evaluate` in `app/main.py` (`/api/evaluate`).

## Choosing the model

Tesseract (classic OCR) is fast but poor on handwriting and stamps, so the reader uses a
vision-language model. Measure on your laptops and on the organisers' fictional scans:

```bash
ollama pull qwen2.5vl:7b gemma3:12b
python tools/eval.py qwen3-vl:8b qwen2.5vl:7b gemma3:12b
```
For each organiser scan, add `samples/<same-name>.expected.json` (copy the format of the
generated ones) so the script can score it. Pick the best accuracy that stays < 30 s.

## Before the demo – TODO

- [ ] **Sources (Alberto):** open each PDF/page in `app/sources.json`, check every quote word for word,
      replace the ones marked `de_is_summary`/`fr_is_summary` with the exact wording, then set
      `verified_by_human: true`. Swap in the organisers' frozen documents (2 Dec 2026) and their version/date.
- [ ] Run `tools/eval.py` on the organisers' scans; tune `PROMPT` in `app/extract.py` if a column is often missed.
- [ ] Have the rules checked against the official plan by the mentors (edge cases: dT milestones 25/45/65, TBE dose-3 interval per product, pneumococcal after PCV15).
- [ ] Cantonal permission + insurance rules: not in this part – plug in the shared cantonal table.
- [ ] Pre-load the model before judging (`ollama run qwen3-vl:8b ""`), keep demo mode as a fallback.

## Known limits (say them in the pitch – "honest limits")

- Risk-group rules below 65 (COVID-19, shingles, pneumococcal) are not coded: the app says
  "information missing" and points to the plan chapter. Under 16 → out of pharmacy scope.
- Year-only/month-only dates are set to the earliest possible day (a booster shows as due sooner, never later) and flagged.
- Sample booklets in `samples/` are generated with fake "handwriting"; real handwriting is harder.
  `python tools/generate_samples.py` regenerates them.
- All people, doctors and batch numbers in the samples are fictional.
