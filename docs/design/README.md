# UX/UI exploration – Booklet Reader

Two design directions, a working local prototype of the recommended one, a small design system and assets for the pharmacist-facing frontend. **Design only: no change to `app/`, `static/`, `model/` or `data/rule-sheet/`.**

![Review screen, concept A](previews/A_review_DE_1440.png)

## Run it

Open `prototype/index.html` in a browser (double-click). No server, no install, no network.

1. «Fiktives Beispiel laden» → «Ausweis lesen».
2. Review the 9 entries: ↑/↓ to move, Enter to confirm, E to edit the date. Or click the rows on the photo.
3. «Weiter zu den Angaben» → «Fiktive Beispielwerte einsetzen» (or click a canton on the map) → «Status anzeigen».
4. «Fragen» opens the assistant panel.

- The language switch (DE · FR · IT · EN) keeps the session.
- «Prototyp-Steuerung» (top ribbon) shows the rare states: empty, reading, partial read, invalid model answer, service down, with or without image coordinates.

## What is real and what is simulated

| Simulated (labelled «Simulation» / «Demo» on screen) | Shaped like the real backend |
|---|---|
| Model answer for the fictional booklet image | `entries[]` has exactly the fields of `/api/extract` (`row, page_ref, raw_text, product_name, antigens, date, date_text, date_precision, confidence, field_confidence, flags`) |
| Highlight boxes on the photo: **the backend returns no image coordinates today** | Fallback without coordinates: "section X, row n" + manual zoom (switch in Prototyp-Steuerung) |
| Result statuses, dates and source text (demo table, not a clinical calculation) | Status values = `rules.py` (`up_to_date, booster_due, catch_up, info_missing, not_indicated`); facts = `PersonIn` |
| Assistant answers (templates) | Answers built only from the session's result object |

All people, practices and lot numbers are fictional. No GSK pack images are used.

## How this fits what the team just pushed

| Team work (on `main`) | Where it plugs into the design |
|---|---|
| `data/rule-sheet/patient_texts.md`: 8 vaccines, DE/FR/IT/EN, with the safety line | "Explanation for the person" (assistant + concept B panel). It replaces the prototype's generic template; eligibility still comes from the rules engine. |
| `data/rule-sheet/GSK_rule_sheet_draft.xlsx`: 77 rules with exact German quotes and pages | Fills the «Quellen» placeholders (quote, document, page) and gives rule IDs for «Berechnung zeigen». |
| `data/rule-sheet/brands.csv`: 50 brands → 8 vaccines | «Erkannt als» in the review card. The result list should grow from 6 to **8 vaccines** (meningococcal, RSV) once rules exist. |
| `model/vacApproval.py`: pharmaSuisse canton table (11.11.2026) | The «Kantonale Zulassung» axis is a placeholder today ("not in the current backend"). This table can fill it. Proposal: keep the footnotes (`*` follow-up doses only, `>27 Jahre`) as **conditional** instead of 1, so the UI can say "allowed with condition". The canton map could also show where each vaccine is allowed. |
| `model/rag.py`: local Chroma + `bge-m3` | Assistant: use retrieval **to fetch passages**, and let the rules plus the result object decide the answer. The RAG never decides status (see `docs/architecture-proposal.md`, PR #1). |

## Backend fields the design needs

1. `entries[].region = {page, x, y, w, h}` in pixels of the image sent to the model → highlight, crop and zoom-to-entry (the demo's strongest moment).
2. A permission result per vaccine and canton, plus coverage (with `missing_facts`).
3. `POST /api/assist {assessment, question, lang}` → answer blocks + rows and sources cited. It answers "I don't know" when the result object does not contain the answer.
4. Optional: `required_facts` before evaluating, so the UI asks only questions that change a result.

## Design decisions to confirm (open)

- **No auto-confirmation.** `static/app.js` currently marks entries without flags as confirmed. The design requires an explicit «n unauffällige bestätigen» after looking at the photo.
- Show confidence as high/medium/low ("model's self-assessment"), not as %.
- Keep the date precision (day/month/year/unknown) when correcting. Today a corrected date becomes "day".
- Mark results **stale** when an entry or fact changes, with «Neu berechnen».
- Swiss identity (red bar, Swiss cross mark, canton arms, dotted map): fine for a local prototype. **Check before publishing:** the Swiss coat-of-arms law (WSchG) restricts use of the cross and cantonal arms, and the map data (BFS GEOSTAT via `swiss-maps`) needs attribution and is described as non-commercial. Details: `notes/LICENSES.md`.
- Footer says "Prototyp für die GSK-Challenge". Please don't use "powered by GSK" without the organisers' OK.

## Folder

| Path | What |
|---|---|
| `prototype/` | Working prototype (concept A, "Leuchttisch"): HTML/CSS/vanilla JS, data in memory |
| `concepts/concept-b-fokus/` | Concept B ("Fokus"): static review and results screens (`?lang=fr`) |
| `design-system/` | `tokens.json` (source) → `tokens.css` (generated), contrast report |
| `assets/` | 46 SVG icons (42 Lucide ISC + 4 own) and catalogue, Inter and IBM Plex Mono (OFL), 26 canton arms (Wikimedia Commons, public domain) |
| `previews/` | Selected verified screenshots |
| `notes/` | Full notes in Spanish: audit, UX flow, A vs B decision, handoff, validation, licences |
| `_tools/` | Generators (icons, tokens, fictional booklet, dotted map) and checks (screenshots, axe, keyboard) |

## Checked

These are automated checks only; they do not establish WCAG conformance:
- axe-core finds 0 WCAG 2.x A/AA violations in 14 states.
- A keyboard-only walkthrough passes 14/14 steps.
- 43 colour pairs, including glass over the worst-case background, meet their contrast targets.
- Touch targets are ≥ 44 px at 390 px width.
- There is no horizontal scroll at 1440, 1100, 768 or 390 px, or at 200 % browser zoom.

Not yet tested: real screen readers, Safari/Firefox, or sessions with pharmacists.

| Concept A results | Concept B results (FR) | Phone review |
|---|---|---|
| ![](previews/A_results_DE_1440.png) | ![](previews/B_results_FR_1440.png) | ![](previews/proto_mobile_review_focus_390.png) |
