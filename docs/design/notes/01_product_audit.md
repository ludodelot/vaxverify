---
type: audit
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, audit]
---

# 01 · Product audit

Project: `PRJ_Hackathon_Zurich` · Brief: `PRJ_Hackathon_Zurich_UX_UI_Brief` · Index: `README`

Legend: **[code]** = checked in the local copy · **[context]** = project notes or README · **[hypothesis]** = design inference, not validated with users.

## What was inspected

- Local copy: `<local checkout of the repo>`, read-only.
- Active branch `feat/ocr-evaluation-foundation`, commit `887c381` («generate paired synthetic OCR stress cases»). Remote `origin` = `https://github.com/Shanboato/booklet-reader.git`. The local reference `origin/main` points to `6e46f33` (initial commit).
- **GitHub was not accessed** in this session, so it is not confirmed that the remote is still in that state. The previous brief recorded a 404. Whether the local copy is current with respect to the remote `main` is **not verified**.
- Files read: `README.md`, `app/main.py`, `app/extract.py`, `app/rules.py`, `app/vaccines.py` (partial), `app/sources.json` (header), `static/index.html`, `static/app.js`, `static/style.css`, `static/i18n.js`, `samples/sample_3_de_hard.expected.json` and one label from `.ocr-work/gsk/labels`. The images in the GSK package were not opened.

## User and tasks

- **Main user [context]:** pharmacist at the counter of a Swiss pharmacy, with the person in front of them and little time. Challenge goal: an answer in about 30 s, at most 1 min (to be measured; not promised).
- **Main tasks [code + context]:**
  1. photograph or upload the booklet;
  2. compare what was read with the booklet and correct it;
  3. enter the person's data that changes the result;
  4. see the status of each vaccine with calculation and source;
  5. explain it to the person (not implemented);
  6. in the live test, change a fact or switch to French and understand the recalculation [context, slide 14 of the GSK package].

## Actual architecture

| Piece | Fact | Source |
|---|---|---|
| Backend | FastAPI, a single module; no database; the image only in memory | [code] `app/main.py` |
| Reading | **Local** vision model via Ollama (`qwen3-vl:8b` by default); rejects non-local hosts and `*-cloud` models | [code] `app/extract.py` |
| Normalisation | Neutral dictionary of brands and diseases → antigens, with fuzzy match and deduction from the section title | [code] `app/vaccines.py` |
| Rules | Deterministic Python, no LLM. **6 vaccines**: influenza, covid19, tbe, zoster, dt, pneumococcal | [code] `app/rules.py` |
| Axes | **Clinical axis only.** Cantonal permission and coverage are **not implemented** («not in this part» in the README) | [code + context] |
| Sources | `sources.json` with DE and FR citation, version, URL, `verified_by_human: false` and `*_is_summary` flags | [code] |
| Frontend | HTML/CSS/JS without a framework, 4 languages (DE/FR/IT/EN), a single page with 4 sections | [code] `static/` |
| Chat | **Does not exist** in this repo. The README mentions a «counter-assistant» from the team | [code + context] |

### Data contracts (the ones the design can use)

- `GET /api/health` → `{model, mock, ollama, model_installed}`.
- `POST /api/extract` (image, `mock`) → `{model, seconds, unreadable_notes, entries[]}`. Each entry: `row, page_ref (section), raw_text, product_name, antigens[], date (ISO|null), date_text (as is), date_precision (day|month|year|null), dose, batch, confidence, field_confidence{vaccine,date,dose,batch}, flags[]`.
  - Flags: `vaccine_not_recognised`, `vaccine_from_page_heading`, `date_unreadable`, `date_precision_month`, `date_precision_year`, `low_confidence`.
  - Errors: 400 (privacy), 404 (demo without a known image), 502 (invalid JSON from the model), 503 (Ollama not available).
- `GET /api/match?q=&section=` → `{canonical, antigens[], score, from_section?}`.
- `POST /api/evaluate` `{entries, person, ref_date}` → `{ref_date, age, out_of_scope, results[], skipped_entries[]}`. Each result: `vaccine, status (up_to_date|booster_due|catch_up|info_missing|not_indicated), next_due, steps[{code,…}], citations[], follow_up[], notes[], doses_found[]`.
- `person`: `birth_date` (required) and the three-valued facts `pregnant, chronic_condition, close_contact_risk, tick_exposure, covid_infection_6m`, plus `canton` (only used for a note about TI in FSME).

> **There are no image coordinates** in the model schema or in the response [code: `SCHEMA` in `extract.py`]. The labels in `.ocr-work` have `entries: []` and `reviewed: false`. Any precise highlighting on the photo is today a **proposal**, not a capability.

## Current flow (observed in the code)

1. **Photo:** `<input type=file capture=environment>`, buttons «Ausweis lesen», «Manuell erfassen» and a «Demo-Modus» checkbox. While reading: spinner and elapsed seconds (no percentage: correct).
2. **Review:** fixed photo on the left and a 9-column table (written, recognised, written date, date, dose, batch, reliability %, OK, ✕). Orange rows must be confirmed.
3. **Person:** date of birth, canton, reference date and five Ja/Nein/Unbekannt questions.
4. **Results:** cards per vaccine with a status chip, «Berechnung zeigen» and «Quellen», with DE and FR always together and the "not verified" notice.

## Observable frictions

| # | Observation | Type | Consequence |
|---|---|---|---|
| F1 | Entries without flags and with confidence ≥ 0.75 are marked **automatically confirmed** (`confirmed: !needsReview(e)` in `app.js`) | [code] | Conflicts with "no automatic confirmation"; a model error with high confidence passes without a human look |
| F2 | Reliability is shown as a **percentage** (e.g. "62 %") | [code] | Invites reading it as measured accuracy; it is the model's self-assessment [hypothesis about perception] |
| F3 | Correcting the date with `<input type=date>` forces `date_precision = "day"` | [code] | A date "3/2019" that is corrected loses the fact that only the month was known |
| F4 | No link between row ↔ place on the photo | [code] | The user has to search the booklet by eye every time |
| F5 | 9-column table with `overflow-x`; at ≤ 900 px the photo is stacked above the same table | [code] | On mobile the table is shrunk instead of reorganising the task |
| F6 | After changing an entry or a fact, the previous results stay visible without a warning | [code] | Risk of reading a stale result in the "change a fact" test |
| F7 | The missing questions are only highlighted **after** calculating | [code] | All 5 facts are asked before knowing which ones matter |
| F8 | The delete ✕ button and the table checkboxes have no accessible name; Ja/Nein/Unbekannt are loose buttons, not a radio group | [code] | Screen readers: controls without name or state |
| F9 | «Alles löschen» deletes without confirmation; validation errors are shown as `JSON.stringify(detail)` | [code] | Accidental loss of work; technical messages |
| F10 | Cantonal permission and coverage do not exist, but the challenge asks for them | [context] | The UI must reserve their place without inventing results |

What already works well: data only in memory, language switch without losing state, DE and FR citations together, "info_missing" status with the missing question, the notice «Information, keine Diagnose», unverified citation marker.

## Existing states

| State | Exists? | Where |
|---|---|---|
| Empty | Yes, minimal | Section 1 without an image |
| Reading in progress | Yes (seconds, no %) | `#progress` |
| Model / service error | Yes, as red text | `#error` (502/503) |
| Partial reading | Partial: `unreadable_notes` in one grey line | `#modelmeta` |
| Unreadable date | Yes (flag + empty field) | Table |
| Service unavailable | Health chip «Ollama läuft nicht» | Header |
| Corrected vs. confirmed | **Not distinguished** | — |
| Stale result | **Does not exist** | — |

## Observed · proposed · dependency

| Capability | Today | Proposal (prototype) | Depends on the backend |
|---|---|---|---|
| Compare photo and entry | Photo and table side by side | Viewer with zoom; synchronised selection; contextual crop | **Yes:** coordinates per entry (`bbox`, page). Without them: section + row as a guide (implemented) |
| Review states | OK yes/no; auto-confirmation | Pending / no anomaly / corrected / confirmed / not counted, without auto-confirmation | No |
| Date precision | Lost on correction | Day / month / year / unknown selector | No (the field already exists) |
| Confidence | % | High / medium / low bands with "self-assessment" | No |
| Missing facts | 5 questions always | Questions with "affects…"; the assistant asks only for what changes something | Partial: today `follow_up` arrives after calculating. Ideal: "required facts" endpoint |
| Staleness | No | Signature of entries + facts per result → «Veraltet / Neu berechnen» | No (client side) |
| Cantonal permission, coverage | No | Explicit gap «Nicht im aktuellen Backend» | **Yes:** new evaluators |
| Assistant / chat | No | Panel that answers **only** from the result object and asks for facts | **Yes:** chat endpoint over `assessment` |
| Explanation to the patient | No | Neutral template from the same results | **Yes:** reviewed `explanation_templates` |
| Pharmacy context | Canton as a person fact | Canton of the pharmacy and of the person; map | Partial (`pharmacy_context` proposed) |
| Several photos per session | One image | Not addressed; one double page per photo | Yes |
