# Booklet reader (offline) – START Hack 2026, GSK case, part B

**New default UI:** START Pharma's forest-green consultation workspace, with patient intake, booklet demo, home-page outcomes, learning mode and a printable QR ticket. [Preview and walkthrough](docs/emerald-ui.md). Open `/` after starting the server; the previous extraction UI is at `/legacy`. The new UI remains an explicitly labelled frontend prototype.

![START Pharma consultation workspace](docs/screenshots/emerald/01-home.jpg)

Photo of a Swiss vaccination booklet → entries read by a **local** vision model →
pharmacist reviews/corrects every uncertain row → **explicit coded rules** give a status
for the 6 core vaccines (flu, COVID-19, TBE/FSME, shingles, dT/dTpa, pneumococcal) with
"Show calculation" and the exact cited passage (DE + FR, document, version, page, link, date).

Patient records and images are not persisted: there is no patient database, and images stay in memory
and only go to local services on `localhost` (the optional Java reader and Ollama). The app stores
non-identifying aggregate analytics in `data/analytics-summary.json`; an existing `data/analytics.csv`
is kept as a read-only archive. The code refuses non-local reader or Ollama hosts and `*-cloud` models.

## Start the app

Everything runs on one laptop. Tested on an Apple M1 Max with 64 GB.

### 1. One-time setup (about 30 minutes, mostly model downloads)

```bash
# Ollama: https://ollama.com/download, then the two local models (~9 GB in total)
ollama pull gemma4:12b       # reads the booklet photos and answers free questions (~8 GB)
ollama pull bge-m3           # search in the official documents (~1.2 GB)
# Optional, bigger and measured more accurate (~19 GB, needs a 32 GB+ Mac):
#   ollama pull gemma4:26b-a4b, then BOOKLET_JAVA_MODEL=gemma4:26b-a4b STEP1_MODEL=gemma4:26b-a4b ./run-demo.sh

# Install uv once: https://docs.astral.sh/uv/getting-started/installation/
# run-demo.sh creates a Python 3.12 .venv and installs missing requirements automatically.

# Official documents for the assistant's search (from the GSK data pack, not in the repo)
mkdir -p model/data && cp /path/to/GSK_Data_Pack/01_Official_documents/*.pdf model/data/

# Optional: Artem's Java reader service (the app falls back to the Python reader without it)
brew install openjdk@21
(cd backend && ./mvnw -q package -DskipTests)
```

### 2. Every time: one command

```bash
./run-demo.sh
```

On the first run, the launcher creates `.venv` with Python 3.12 (if needed) and syncs
`requirements.txt`, including Uvicorn. Later runs check for missing or incompatible packages
and install only what is needed. You can still point `BOOKLET_PY` at an existing environment.

The script checks Ollama and the models and preloads them, so the first answer is not slow. It also:

- builds the search index if it is missing;
- starts the Java reader on `:8080`;
- starts the app on `:8791` and opens the browser;
- prints `/api/health`.

Ctrl-C stops everything it started.

| Open | What it is |
|---|---|
| `http://127.0.0.1:8791/` | Counter workspace: scan the booklet, review uncertain rows, status with "Show calculation", counter questions, patient view, **Learning mode with Dosi** |
| `http://127.0.0.1:8791/kiosk?station=A` | Patient kiosk (totem) A. Open `?station=B` on a second screen for the two-kiosk demo. The kiosk does not scan: it asks for the vaccines and safety questions and tells the patient to bring the booklet to the counter |
| `http://127.0.0.1:8791/legacy` | The first extraction UI |

The workspace also has a **Run demo** button that plays two fictional kiosk check-ins and a booklet scan without any model.

### Options

| Variable | Default | Use |
|---|---|---|
| `APP_PORT` | `8791` | Port of the app, e.g. `APP_PORT=8792 ./run-demo.sh` if 8791 is busy |
| `BOOKLET_JAVA_MODEL` | `gemma4:12b` | Model that reads the photos (`gemma4:26b-a4b` = bigger option) |
| `STEP1_MODEL` | `gemma4:12b` | Model for free questions (`gemma4:26b-a4b` = bigger option) (typical questions are answered by the rules in <1 s) |
| `STEP1_CRITIC` | `0` | `1` adds a second check of every answer (+10–15 s) |
| `ASK_TIMEOUT` | `45` | Seconds before the assistant gives up and the UI keeps the rule-based answer |
| `BOOKLET_MOCK` | off | `1` = pre-recorded answers for the sample images, no model needed |
| `ELEVENLABS_API_KEY`, `BOOKLET_VOICE_ID` | unset | Dosi's voice; without them the browser's own voice is used |
| `BOOKLET_KIOSK_VOICE_ID` | unset | Voice of the kiosk instructions |
| `BOOKLET_KIOSK_OPERATOR_KEY` | unset | Required when the kiosks reach the server over the network |

When server credentials are configured, ElevenLabs can synthesize the fixed kiosk instructions and the pre-approved learning-mode greeting, quiz and feedback phrases, including in demo mode. Answers to typed questions use the browser's local speech. No photo, patient answer, or typed question is sent to ElevenLabs; without credentials the app falls back to the browser's voice.

### Tests

```bash
.venv/bin/python -m pytest -q
for f in tests/*.cjs; do node "$f"; done
git checkout -- static/vv/data/team-data.js   # one test regenerates this file
```

### Measured accuracy

Measured on the five data-pack booklets (68 rows, transcription checked by hand) with `tools/eval_booklets.py`. Reading one page per call with `gemma4:26b-a4b` (the bigger option; the default `gemma4:12b` has not been re-measured with one page per call):

- vaccine 93 %, date 93 %, batch 90 %;
- 2 rows missed, one of them a blurred entry that should not be guessed;
- about 25 s per photo.

Counter assistant, 14 questions asked in German and in French (28 answers, `tools/ask_eval.py`):

- typical questions (may the pharmacy, who pays, is it recommended, together?) are answered by the rules in code: 22 of 22 in under 0.1 s, every point with a word-for-word quote, identical in DE and FR;
- free questions go to `gemma4:26b-a4b` with the quote filter: median 11.7 s, at most 15.5 s;
- in total 93 % of the answers have a verified quote. The rest are answers that honestly say "not in the sources" (side effects are in the product information, which is not in the data pack).

"Explain more" asks the model for any question. Results also show on the Quality page.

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
