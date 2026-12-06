# VaxVerify – pharmacist UI (frontend only)

The counter UI reads uploaded booklets through the loopback server when a local Ollama vision model is installed. The demo booklet and assessment dates are illustrative. The real consultation does not use the demo as a medical authorization. It is now the default at `/`; the previous extraction interface is at `/legacy`. [Emerald workspace walkthrough](../../docs/emerald-ui.md).

- **Open it:** `uvicorn app.main:app --port 8000`, then go to <http://localhost:8000/static/vv/index.html>. Double-clicking `static/vv/index.html` also works.
- **Languages:** DE, FR, IT, EN. All state lives in memory; there is no storage, telemetry or network.
- **Brand:** Vax Verify Switzerland / START Pharmacy, forest green and sage glass, IBM Plex Sans. The additive theme lives in `emerald-tokens.css` and `emerald.css`; original `tokens.css` remains intact.

## What is real and what is demo

| Part | Source | Status |
|---|---|---|
| Canton layer (may the pharmacy give it?) | `model/impfmatrix.json` (pharmaSuisse PDF, 11.11.2026: min age, follow-up only, cell notes), falling back to `model/vacApproval.py` | **Real data**, read-only |
| Cantonal conflicts, rules, quotes, documents, B1–B5 | `data/rule-sheet/GSK_rule_sheet_draft.xlsx` | **Real data**: quotes are copied verbatim; mapping a rule to a demo status is marked "example" |
| Patient texts (8 vaccines × 4 languages) and safety line | `data/rule-sheet/patient_texts.md` | **Real data** |
| Booklet reading (entries, confidence, flags) | `scenario.js`, shaped exactly like the `/api/extract` output | **Demo** (fictional booklet `assets/booklet-demo.jpg`) |
| Highlight regions on the photo | `assets/booklet-regions.js` | **Simulated**: the backend returns no image coordinates yet |
| Medical status per vaccine, OKP mapping | `scenario.js` + rule-sheet layer 3 | **Demo**, labelled on screen |
| Quick-question parsing | Keyword rules in `features/ask-x.js` | Stand-in for a local model that only fills the chips |

All real team data is bundled in `data/team-data.js`. To regenerate it after the team updates those files:

```bash
python3 -I tools/build_ui_teamdata.py . main
```

`tests/test_vaxverify_ui.py` fails if the bundle is stale.

## Screens

1. **Start**: two entry points, «Ausweis scannen» or «Frage stellen». Drag & drop, several pages per booklet, the pharmacy canton on the dotted map.
2. **Review**: the photo next to a digital booklet page. Confirmed entries get a simple reviewed status label, and nothing is auto-confirmed. Each reader trap has its own pattern:
   - two-digit years;
   - EXP dates on stickers;
   - «lt. Pat.» entries without a stamp (count / don't count / ask for proof);
   - «1/2» dose notation;
   - illegible entries ("don't guess");
   - «Stimmt das Datum?» with the photo crop.

   Also: undo, correction diff, a final «AUSWEIS GEPRÜFT» stamp, and "no entry ≠ not vaccinated".
3. **Details**: safety check first (GEN-03/05/07/08 → refer), then only the questions that change a result, plus the canton map picker.
4. **Result**:
   - 8 vaccines × 4 layers (Safety, Medical, Canton, OKP) with status labels;
   - grouped as to discuss / refer / missing / no action;
   - vaccination biography by age;
   - **evidence chain** (booklet crop → rule → verbatim quote → document and page);
   - conflicts shown;
   - **what-if** (canton, age, immunity) with the diff;
   - "where allowed" map;
   - patient view, referral note and documentation summary.
5. **Quick question**: shows what was understood as editable chips. Answers come from the canton table and the rule sheet, with the quote (e.g. NE pneumococcal → conflict CC-01 → refer).
6. **Rule pack and Quality** (menu): rules per layer, verification status (auto-checked vs human), documents, conflicts, an impact preview, and the B1–B5 expected outcomes (draft; app result not run yet).

Demo shortcuts (URL parameters) are listed in `app.js` → `applyScenario`. Examples: `?sc=partial&sel=8`, `?sc=partial&prep=confirmed&facts=sample&results=1&view=results`, `?view=ask&q=…`.

## Wiring it later (not in this PR)

- Replace `loadEntries()` with `POST /api/extract`. The fields already match; add `review: "open"`.
- Replace the demo `results` with `POST /api/evaluate` plus a `layers` object per vaccine. `features/results-x.js → layers()` shows the shape the UI expects.
- Coordinates: `entries[].region = {page, x, y, w, h}` turns the simulated highlight into a real one.
- Assistant / quick question: an endpoint that answers only from the assessment and the rule sheet.

## Accessibility and checks

These are automated checks on the prototype; they do not establish conformance:
- axe-core: 0 WCAG 2.x A/AA violations in 23 states.
- Keyboard walkthrough: 14/14 steps.
- Touch targets ≥ 44 px at 390 px.
- No horizontal scroll at 1440/1100/768/390 px or at 200 % zoom.
- Honours `prefers-reduced-motion` and reduced transparency.

Not tested: VoiceOver/NVDA, Safari/Firefox.

## Licences and legal notes

- Inter and IBM Plex Mono: OFL (`assets/fonts/`).
- Icons: Lucide (ISC) plus original pieces.
- Canton arms: Wikimedia Commons, public domain.
- Swiss map geometry: BFS GEOSTAT via `swiss-maps`. **Attribution required; non-commercial per the package README.**
- **Check before any public use:** the Swiss cross on the booklet icon and the canton arms are regulated by the Swiss coat-of-arms law (WSchG).
- Footer: "Prototyp für die GSK-Challenge" (not "powered by GSK").
