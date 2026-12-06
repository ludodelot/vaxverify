---
type: reference
status: draft
last_updated: 2026-12-04
tags: [hackathon, licences, ux, booklet-reader]
---

# Provenance and licences of assets

Local exploration. Nothing has been published or uploaded to external services. Before any publication, the items marked **pending** must be reviewed.

## Typography

| Asset | File | Licence | Provenance |
|---|---|---|---|
| Inter (variable, latin + latin-ext) | `assets/fonts/inter-*.woff2` | SIL OFL 1.1 → `assets/fonts/OFL-Inter.txt` | npm package `@fontsource-variable/inter` 5.3.0, local copy already installed |
| IBM Plex Mono 400/500 (latin) | `assets/fonts/ibm-plex-mono-*.woff2` | SIL OFL 1.1 → `assets/fonts/OFL-IBM-Plex-Mono.txt` | npm package `@fontsource/ibm-plex-mono` 5.3.0, local copy |
| SF Pro / system typeface | **not bundled** | Apple licence: mockups for Apple platforms only; prohibits embedding or distributing it as web content ([developer.apple.com/fonts](https://developer.apple.com/fonts/), text EA1370 consulted 2026-12-04) | Concept B uses `-apple-system, system-ui`: the system renders it on Apple devices; on others it falls back to Segoe UI or Roboto. It is not redistributed. |

## Icons

| Asset | Licence | Notes |
|---|---|---|
| 42 base icons (`assets/icons/*.svg`, `lucide` origin in `icons.json`) | ISC, Lucide 0.468.0 → `assets/icons/LICENSE-lucide.txt` (include the copyright notice when distributing) | Read from a local copy of `lucide-react` and converted to individual SVGs with `_tools/build-icons.mjs`. Own stable names (`confirm`, `state-pending`…), not Lucide's. |
| 4 original icons: `booklet`, `locate-entry`, `state-corrected`, `compare` | Original work of this exploration | Same 24 px raster and 2 px stroke. |
| Mark `brand-mark.svg` and illustration `booklet-cover.svg` | Original work | They carry a **Swiss cross** (arm = 7/6 of the width), not the federal coat of arms. **Pending:** the use of the cross in a product is regulated by the Wappenschutzgesetz (WSchG, in force since 2017). For an illustrative local prototype there is no practical problem; before publishing it as a product it must be reviewed. |
| SF Symbols | **Not used** | The licence is unclear for the web; none has been used. |

## Cantonal coats of arms (`assets/cantons/*.svg`, copy in `prototype/assets/cantons/`)

Downloaded from Wikimedia Commons, "matt" version, on 2026-12-04. They were verified to contain no scripts or external references. They are shown as decorative `<img>` and the canton name always appears in text.

**Pending:** copyright is not the only limit. The WSchG reserves the use of cantonal coats of arms to each canton, with exceptions (for example, illustrative or reference uses). In a local prototype they are used as illustration; before using them in a product or in public material, the legal basis must be confirmed or they must be replaced with the code and the name.

| Code | File | Licence (Commons) |
|---|---|---|
| AG | [Wappen_Aargau_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Aargau_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| AI | [Wappen_Appenzell_Innerrhoden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Appenzell_Innerrhoden_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| AR | [Wappen_Appenzell_Ausserrhoden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Appenzell_Ausserrhoden_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| BE | [CHE_Bern_COA.svg](https://commons.wikimedia.org/wiki/File:CHE_Bern_COA.svg) | Public domain according to the file page (checked 2026-12-04) |
| BL | [Wappen_Basel-Landschaft_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Basel-Landschaft_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| BS | [Wappen_Basel-Stadt_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Basel-Stadt_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| FR | [Wappen_Freiburg_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Freiburg_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| GE | [Wappen_Genf_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Genf_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| GL | [Wappen_Glarus_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Glarus_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| GR | [Wappen_Graub%C3%BCnden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Graub%C3%BCnden_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| JU | [Wappen_Jura_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Jura_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| LU | [Wappen_Luzern_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Luzern_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| NE | [Wappen_Neuenburg_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Neuenburg_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| NW | [Wappen_Nidwalden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Nidwalden_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| OW | [Wappen_Obwalden_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Obwalden_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| SG | [Coat_of_arms_of_canton_of_St._Gallen.svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_canton_of_St._Gallen.svg) | Public domain according to the file page (checked 2026-12-04) |
| SH | [Wappen_Schaffhausen_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Schaffhausen_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| SO | [Wappen_Solothurn_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Solothurn_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| SZ | [Wappen_Schwyz_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Schwyz_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| TG | [Wappen_Thurgau_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Thurgau_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| TI | [Wappen_Tessin_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Tessin_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| UR | [Wappen_Uri_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Uri_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| VD | [Wappen_Waadt_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Waadt_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| VS | [Wappen_Wallis_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Wallis_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| ZG | [Wappen_Zug_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Zug_matt.svg) | Public domain according to the file page (checked 2026-12-04) |
| ZH | [Wappen_Z%C3%BCrich_matt.svg](https://commons.wikimedia.org/wiki/File:Wappen_Z%C3%BCrich_matt.svg) | Public domain according to the file page (checked 2026-12-04) |

## Dot map of Switzerland (`prototype/assets/swiss-map.js`)

- Geometry: cantons and lakes from the TopoJSON `2024/ch-combined.json` of the `swiss-maps` 4.5.0 package (Interactive Things), downloaded from unpkg on 2026-12-04. The package code is BSD-3-Clause.
- **Mandatory data attribution:** «Bundesamt für Statistik (BFS), GEOSTAT». The package README describes the data licence as **non-commercial**. **Pending:** before commercial use, check the current BFS terms or obtain the swisstopo boundaries under their OGD licence.
- Dots and outlines generated locally with `_tools/build-swissmap.mjs` (11 px hexagonal grid and lakes excluded). There is no network request at runtime.

## Fictional booklet image (`prototype/assets/booklet-demo.svg` → `.jpg`)

- Original work (`_tools/build-booklet.mjs`). Fictional person, consultation, stamps and batches. The vaccine brands appear only because the repo dictionary recognises them (`app/vaccines.py`); it implies no recommendation.
- The SVG uses macOS system fonts (Bradley Hand, Helvetica Neue, Courier New) **without embedding them**. The JPG is a Chromium rasterisation. **Minor pending:** if the image is distributed outside the team, verify that the raster use of those system fonts is allowed, or re-render it with OFL fonts.
- No image from the GSK package (`.ocr-work/gsk`) has been used.

## Documentation consulted (Apple, primary source)

Read as DocC JSON because the HTML pages require JavaScript:
- HIG Materials: https://developer.apple.com/design/human-interface-guidelines/materials
- HIG Accessibility: https://developer.apple.com/design/human-interface-guidelines/accessibility
- Adopting Liquid Glass: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- Fonts (SF licence): https://developer.apple.com/fonts/

## Tools (not distributed)

Playwright 1.65.1, Chromium and axe-core were used from another local project, via `NODE_PATH`. Nothing was installed in the app repository or in this folder.
