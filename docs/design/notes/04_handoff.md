---
type: handoff
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, handoff]
---

# 04 · Handoff for integration

Index: `README` · Decision: `03_design_decision`

For whoever integrates into the repo's `static/` **after** Ludovic chooses a direction. In this phase the repository has not been touched.

## Components (prototype → app)

| Component | Where it lives in the prototype | Replaces in `static/` | Notes |
|---|---|---|---|
| Top bar + steps | `index.html` `.topbar`, `renderChrome()` | `<header>` + sections `#s1…#s4` | Steps as `<nav><ol>` with `aria-current="step"`; badge for pending items |
| Simulation ribbon | `.sim-ribbon` | — | **Remove** when connecting real data; keep `.sim-tag` only where simulation remains |
| Capture | `renderPhoto()` | `#s1` | Reuses `/api/extract`; the counter already exists in `app.js` |
| Viewer (light table) | `#stage`, `applyVT/fit/zoomAt/zoomToEntry` | `.photo img` | Zoom, pan, rotate. Regions are only enabled if there is a `bbox` |
| Review list + inspector | `renderLedger()`, `entryHtml()` | `#entries` table | State derived with `entryState()`; **no auto-confirmation** |
| Precision selector | `.prec-seg` | `input type=date` | Keeps `date_precision`; fixes F3 |
| Person data + map | `renderFacts()`, `swissMap()` | `#s3` | The `select` is the accessible control; the map is an enhancement for the mouse |
| Master-detail results | `renderResults()`, `detailHtml()`, `timelineHtml()` | `#results` | Same `steps`/`citations` keys; cantonal and coverage axes as a gap |
| Staleness | `demoResult().sig`, `isStale()` | — | Client only: signature of the entries and facts used per result |
| Assistant | `#assistant`, `botHtml()`, `intent()` | — | Local templates; see the proposed contract below |
| Canton coat of arms and name | `cantonBadge()`, `assets/cantons/` | `#canton` | Legal pending (WSchG) |
| Tokens | `tokens.css` (generated) | `style.css :root` | Prefix `--br-` to avoid collisions |
| Icons | `assets/icons.svg` (sprite) / `assets/icons/*.svg` | ✕ and text chips | `aria-hidden` and text in the button |

## UI contracts

Client state (all in memory):

```js
entry = { ...extractEntry,            // as it arrives from /api/extract
  review: "open" | "confirmed" | "excluded",   // NEW: human decision
  _dateText?, _dateErr? }              // UI only
original[row] = clone(extractEntry)   // for «korrigiert» and «restore»
state(entry) = excluded | confirmed | corrected (≠ original) | pending (flags) | plain
```

Submission to `/api/evaluate`: only entries with `review === "confirmed"`; excluded ones are not sent. Confirmed entries without a date are skipped by the backend and returned in `skipped_entries`, and the UI must show them as «nicht berücksichtigt».

### Fields the design needs that do not exist yet

| Field | Purpose | Priority |
|---|---|---|
| `entries[].region = {page, x, y, w, h}` (px of the submitted image, after `exif_transpose` and the rescale to 1600) | Highlighting, crop, zoom to the entry | High (it is the demo "moment") |
| `entries[].page_ref_index` (order of the row within its section) | Exact «Abschnitt X, Zeile n» fallback | Medium |
| `results[].applied_rule_ids`, `knowledge_version` | Traceability in «Berechnung zeigen» | Medium |
| `results[].permission`, `results[].coverage` (+ `missing_facts`) | Axes 2 and 3 | Depending on the team's scope |
| `POST /api/required-facts` `{entries, person}` → `[fact_key]` | Ask only for what changes something **before** calculating | Medium |
| `POST /api/assist` `{assessment, question, lang}` → `{answer_blocks[], asked_facts[], cited_rows[], citations[]}` | Grounded assistant: only rephrases the result object; if it is not there, it answers «weiss ich nicht» | If chat is wanted in the demo |
| `explanation_templates[message_key][lang]` | Text for the person | Medium |

None of these fields stores personal data: they are derived from the in-memory session.

## Gradual integration (proposal)

1. **Without a new backend (½ day):** tokens, bar and steps, review states without auto-confirmation, confidence bands, precision selector, staleness, confirmation for «Alles löschen», accessible names. Fixes F1–F3 and F6–F9.
2. **Coordinates:** add `region` to the Ollama schema (or with a line detector) and enable regions and crops. Without real data, the viewer stays in «Abschnitt + Zeile» mode.
3. **Assistant:** `assist` endpoint with answers limited to `assessment` + `sources.json`; the prototype's suggested questions serve as the acceptance test.
4. **Axes 2 and 3:** when the cantonal and coverage evaluators exist, replace the «Nicht im aktuellen Backend» gaps.

## Outside integration (optional, marked)

- **Pharmacy stock:** technically feasible via the ERP, but not in the MVP. Neutrality risk (brands are only used for recognition; GSK is a sponsor). If it is done: at antigen level, after the decision, without influencing the status, or with a manual checkbox.
- Export, accounts, persistent history: not proposed.
- Full concept B: static screens only.

## Dependencies and open items

- Coordinates per entry (do not exist).
- Cantonal and coverage evaluators (do not exist).
- Citations verified by people (`verified_by_human: false` in all).
- Real performance: the UI does not promise times; the recorded smoke test was 41.2 s per image [context].
- Legal review of the use of the cross, the coats of arms and the BFS data (`assets/LICENSES`).
- Use of the name «GSK»: the footer says «Prototyp für die GSK-Challenge»; confirm with the organisation. **Do not** use "powered by GSK".
