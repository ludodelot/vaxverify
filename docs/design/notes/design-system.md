---
type: design-system
status: draft
last_updated: 2026-12-04
tags: [hackathon, design-system, tokens, liquid-glass]
---

# Visual system · Booklet Reader (concept A)

Files: `tokens.json` (source) → `tokens.css` (generated with `node _tools/build-tokens.mjs`; do not edit by hand) · `contrast-report` (generated) · icons in `../assets/icons/` ([catalogue](../assets/icons/catalog.html)).

## Materials (Liquid Glass applied to the web)

Apple references read on 2026-12-04 (list). Three rules that are adopted:
- «Don't use Liquid Glass in the content layer», use it sparingly and only on the most important functional elements (HIG Materials).
- *Clear* variant over visually rich backgrounds (photos), with a dimming layer (~35 %) if the content is light (HIG Materials).
- Test with reduced transparency and motion and increased contrast; avoid stacking glass on glass (Adopting Liquid Glass).

| Token | Use | Fallback |
|---|---|---|
| `--br-material-glass-dark` (0.64) | Viewer tools, page chip, bar over the photo | `--br-material-opaque-dark` |
| `--br-material-glass-dark-elevated` (0.76) | Reading-in-progress card (floats over the photo) | same |
| `--br-material-glass-brand` (red 0.94) | Top bar; content scrolls underneath | solid `--br-color-brand` |
| `--br-material-glass-light` (0.74) | Reserved for light bars over scrollable content | `--br-material-opaque-light` |

**Never glass behind:** dates, table or list of entries, results, citations, questions, assistant. These are stable surfaces (`--br-color-surface`).

The fallback is activated in three ways: the «Transparenz reduzieren» switch (`html[data-transparency=reduced]`), `prefers-reduced-transparency: reduce` and `@supports not (backdrop-filter)`. With `prefers-contrast: more` the glass becomes opaque and the border is strengthened.

Why 0.64: white on dark glass composited over **white** paper gives 5.48:1 (with 0.56 it gave 4.18:1 and failed).

## Colour

- **Brand:** `brand #D52B1E` (Swiss red; white on top 5.01:1), only in the chrome (bar, mark, selected canton and the «Stichtag» line). It never indicates a status.
- **Review states:** pending (amber, dashed ring), corrected (violet, ring with pencil), confirmed (green, ring with check), unknown (grey, dashed border), error (dark red, different from the brand red and always with icon and text).
- **Result states:** `action` (terracotta) for `booster_due` and `catch_up` (they ask for action, they are not errors); `confirmed` for `up_to_date`; `unknown` for `info_missing`; neutral for `not_indicated`.
- **Simulation:** `sim` (teal, dashed border and hatching) marks everything illustrative: ribbon, regions, example values, example sources and assistant.

## Typography

- UI: **Inter Var** (OFL, bundled as woff2); numbers with `tabular-nums`.
- Data "as written", dates and batches: **IBM Plex Mono** (OFL), to distinguish what was read from the interpretation.
- Scale: 12 (metadata only) · 13 · 15 (body) · 17 · 20 · 26. On the phone the body rises to 16. Line height 1.5.
- SF Pro is not bundled (Apple licence). Concept B uses the system font without redistributing it.

## Space, radii and shadows

4 px base (`space-1…12`). Radii of 6, 10, 14 and 20 px and pill; concentric (20 card > 10 control). Three shadows: resting, elevated and floating over the photo.

## Components (in `prototype/app.css`)

| Component | Classes | States |
|---|---|---|
| Button | `.btn`, `.btn-primary`, `.btn-confirm`, `.btn-ghost`, `.btn-danger`, `.btn-sim` | hover, active, `aria-disabled` (with the reason in text), focus-visible |
| Segmented selector | `.seg`, `.tri`, `.prec-seg` (real radios) | checked; «Unbekannt» with dashed border |
| Status chip | `.chip.st-*`, `.chip.s-*` | Icon + text, always |
| Review entry | `.entry.is-{pending,plain,corrected,confirmed,excluded}.is-sel` | Side rail, inspector, crop |
| Crop | `.crop` / `.crop-none` | Simulated vs. no coordinates |
| Tools over the photo | `.stage-tools.glass-dark` | `aria-pressed` on «Fundstellen» |
| Alert | `.alert-error`, `.alert-pending`, `.alert-sim` | `role=alert` / `status` / `note` |
| Result axis | `.axis`, `.axis.missing` | «Nicht im aktuellen Backend» |
| Timeline | `.timeline` (SVG with descriptive `aria-label`) | Filled dot = exact day; hollow = month or year; diamond = example |
| Canton coat of arms | `.canton`, `.canton.big` | The image is decorative; the name is in text |
| Dot map | `.swiss-map.map-{bg,picker,mini}` | Decorative; in the picker the `select` is the accessible control |
| Assistant | `.assistant`, `.msg.user/.bot`, `.as-sugg` | Panel on desktop and full screen on phone |
| Dialog | `dialog.sheet` | `showModal`, focus returned on close |

## Icons

46 SVGs with stable names: 42 from Lucide 0.468.0 (ISC) and 4 original. Inventory and the task of each one in `../assets/icons/icons.json`. Use: `<svg class="ic" aria-hidden="true"><use href="#i-confirm"/></svg>` + visible text or `.sr-only`.
