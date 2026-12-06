---
type: validation
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, accessibility, validation]
---

# 05 · Validation: what was measured, what was fixed, what is missing

Index: `README` · Raw results: `_tools/validation-results.json` · Contrast: `design-system/contrast-report`

Environment: macOS, Playwright 1.65.1 Chromium (local), local axe-core. Everything from `file://`, with the network blocked in the tests (0 requests). **Not** tested in Safari, Firefox or real devices.

## Checks performed

| Check | Method | Result |
|---|---|---|
| Automatable WCAG 2.0/2.1/2.2 A and AA rules | axe-core on 14 states: 11 of the prototype (empty, reading, FR error, no service, review DE/FR/IT/EN, no coordinates, facts, results + assistant, stale results FR), 2 screens of concept B and the catalogue; `<details>` open | **0 violations** |
| Keyboard-only walkthrough | Script: Tab to «Beispiel laden», Enter, reading, ↓ ↑, E, Enter confirms, focus to the next pending item, live region, `?` opens help, Escape returns focus, correct date, invalid date, switch to FR | **14/14 steps** |
| Visible focus | Outline ≥ 2 px measured on the selected entry; white + blue halo (and white + ink on red and on glass) | Pass |
| Contrast of solid colours | WCAG formula on `tokens.json` (text 4.5:1; control borders and indicators 3:1) | 38 solid pairs + 5 composited glass = 43, **0 failures** |
| Glass contrast over variable backgrounds | Glass composited over the worst background (white and paper), since the blur averages but does not darken | White on dark glass with white paper: **5.48:1**. On brand red: 4.64:1 |
| Touch targets | Measurement of all visible controls at 390 px with touch pointer in review, facts and results | **0 below 44 px** |
| Horizontal overflow | 1440, 1100, 768 and 390 px, and browser zoom at 200 % (half-width window at 2× density) in FR review and FR results | 0 px in all; top bar with no elements outside |
| Long French texts | FR captures at 1440 and 1100 px and at 200 % | No clipping after the bar fix |
| No hover | All information is in visible text; nothing depends on `title` | Pass (after fix 7) |
| Reduced motion | CSS `prefers-reduced-motion`: no scan or zoom animation | Implemented; not recorded on video |
| Reduced transparency | Menu switch (`data-transparency`) + `prefers-reduced-transparency` + `@supports not (backdrop-filter)` | Capture `proto_12_*`. The system media query could **not** be emulated in Chromium |
| Console and network errors | Captures with the network blocked | 0 errors and 0 requests. axe logged CORS warnings when trying to read CSS under `file://`; they come from the tool, not from the prototype |

## Defects found and fixed

1. **The viewer did not fit on screen:** the grid row grew with the list (1,910 px), so zooming to the entry aimed outside. Fixed with `grid-template-rows: minmax(0,1fr)`, a fixed-height page and internal scrolling.
2. **Mobile:** fixed viewer + 3-button bar = invisible card. Redesigned: crop in the card, «Ganzes Foto» full screen and a compact ‹ › bar.
3. **Touch targets:** 19 controls < 44 px (steps, languages, chips, precision). Now with a `pointer: coarse` rule at the end of the stylesheet; 0 remaining.
4. **Dark glass at 0.56:** 4.18:1 on white paper. Raised to 0.64 (5.48:1).
5. **200 % test done wrongly:** CSS `zoom` does not trigger media queries. It was replaced with the half-width window at 2× density, which is equivalent to real zoom.
6. **Top bar at 1100 px in FR:** the service status overlapped the steps. Between 1100 and 1360 px it is now a dot with an accessible label.
7. **Bulk confirmation note only in `title`** (depended on hover). It is now visible and linked with `aria-describedby`.
8. German text in the French UI («Antwort im Prototyp vorbereitet») and «1 Ergebnisse»: fixed.
9. Duplicated stale notice in the detail: it is now a compact line.
10. Timeline labels overlapping when there are two close doses: staggered.

## Limits: what has **not** been checked

- **Real screen readers** (VoiceOver, NVDA): not run. There is only semantics reviewed in code and axe.
- **Safari / iOS / Firefox:** not tested. `backdrop-filter` and `prefers-reduced-transparency` vary between browsers.
- **Windows high-contrast mode** (`forced-colors`): not tested.
- **Concept B:** only axe and captures; the controls are static and it was not tested with a keyboard.
- **Users:** no tests with pharmacists. The ratings in `03_design_decision` are design judgement.
- **Real data:** states, dates and sources in the result are demonstration values. It has not been connected to `/api/extract` or `/api/evaluate`.
- **Performance:** 3,201 SVG circles in the map and several glass layers; smooth in desktop Chromium, not measured on modest phones.
- **Conformance:** WCAG 2.2 AA conformance is not claimed. The above is partial evidence.

## How to repeat

```bash
cd docs/design
export NODE_PATH=<node_modules with playwright and axe-core>   # playwright + axe-core
node _tools/build-tokens.mjs            # tokens.css + contrast-report.md
node _tools/validate.mjs                # axe, keyboard, targets, overflow
node _tools/shoot.mjs _tools/previews-jobs.json   # 34 captures in previews/
```
