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
ollama pull gemma4:12b       # reads the booklet photos (Java service) and answers free questions
ollama pull bge-m3           # search in the official documents

# Install uv once: https://docs.astral.sh/uv/getting-started/installation/
# run-demo.sh creates a Python 3.12 .venv and installs missing requirements automatically.

# Official documents for the assistant's search (from the GSK data pack, not in the repo)
mkdir -p model/data && cp /path/to/GSK_Data_Pack/01_Official_documents/*.pdf model/data/

# Artem's Java reader service: the only booklet reader (gemma4:12b)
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
| `BOOKLET_JAVA_MODEL` | `gemma4:12b` | Model that reads the photos |
| `STEP1_MODEL` | `gemma4:12b` | Model for free questions (typical questions are answered by the rules in <1 s) |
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

The team model is `gemma4:12b`. Earlier numbers were measured on `gemma4:26b-a4b` and do not apply; re-measure before quoting any figure:

```bash
.venv/bin/python tools/eval_booklets.py <booklet folder> --json                                            # reader (Java, gemma4:12b)
STEP1_MODEL=gemma4:12b .venv/bin/python tools/ask_eval.py                                                  # counter assistant
```

Model-independent: typical questions (may the pharmacy, who pays, is it recommended, together?) are answered by the rules in code, without a model, with a word-for-word quote and identical in DE and FR.

"Explain more" asks the model for any question. Results also show on the Quality page.

## How it works

| Step | File | Notes |
|---|---|---|
| Read photo | `backend/` (Java, `PromptService`) | Local Ollama `gemma4:12b`, one page per call (`app/main.py` forwards uploads to `:8080/api/booklet`). Model gives a confidence per field; `app/extract.py` lowers it if the date doesn't parse or the name isn't in the dictionary. Unreadable → `null` + flag, never a guess. There is no second reader: Java down → 503, rows can be entered by hand. |
| Brand → antigen | `app/vaccines.py` | One neutral table (brands, abbreviations, DE/FR/IT/EN disease names), fuzzy matching, falls back to the page heading ("Grippe"). Add names here. |
| Review | `static/app.js` | Orange rows must be confirmed or fixed before status can be computed. |
| Status rules | `app/rules.py` | Pure Python, no LLM. `evaluate(doses, person, ref_date)`. Statuses: `up_to_date`, `booster_due`, `catch_up`, `info_missing`, `not_indicated`. Unknown facts → `info_missing` + the question to ask. |
| Sources | `app/sources.json` | Every rule cites ids from here. |

**Shared format** (agreed with the counter-assistant / rules-engine): each entry is
`{row, page_ref, raw_text, product_name, antigens[], date (ISO or null), date_precision, dose, batch, confidence 0-1, field_confidence{}, flags[]}`.
If the team's shared engine owns the status logic, call it instead of `rules.evaluate` in `app/main.py` (`/api/evaluate`).

## The reading model

The booklet is read only by the Java service with `gemma4:12b` (`backend/src/main/resources/application.properties`).
To measure it on hand-checked scans (keep the data-pack photos outside the repo):

```bash
.venv/bin/python tools/eval_booklets.py <folder with name.jpg + name.expected.json> --json
```

## Before the demo – TODO

- [ ] **Sources (Alberto):** open each PDF/page in `app/sources.json`, check every quote word for word,
      replace the ones marked `de_is_summary`/`fr_is_summary` with the exact wording, then set
      `verified_by_human: true`. Swap in the organisers' frozen documents (2 Dec 2026) and their version/date.
- [ ] Run `tools/eval_booklets.py` on the organisers' scans; tune `PROMPT` in `backend/.../PromptService.java` if a column is often missed.
- [ ] Have the rules checked against the official plan by the mentors (edge cases: dT milestones 25/45/65, TBE dose-3 interval per product, pneumococcal after PCV15).
- [ ] Cantonal permission + insurance rules: not in this part – plug in the shared cantonal table.
- [ ] Pre-load the model before judging (`ollama run gemma4:12b ""`), keep demo mode as a fallback.

## Known limits (say them in the pitch – "honest limits")

- Risk-group rules below 65 (COVID-19, shingles, pneumococcal) are not coded: the app says
  "information missing" and points to the plan chapter. Under 16 → out of pharmacy scope.
- Year-only/month-only dates are set to the earliest possible day (a booster shows as due sooner, never later) and flagged.
- Sample booklets in `samples/` are generated with fake "handwriting"; real handwriting is harder.
  `python tools/generate_samples.py` regenerates them.
- All people, doctors and batch numbers in the samples are fictional.
