# Source register and provenance

## Primary case materials

The following files were provided in the team GSK data pack. The source pack itself is intentionally **not** copied into this repository because its README says to keep it internal to the hackathon team.

- `GSK_Data_Pack/00_README.pdf` — case context, required eight vaccines × 26 cantons, source rules, fictional-data and privacy constraints.
- `GSK_Data_Pack/05_GSK_PRESENTATION.pptx`, slide 13 — weighted evaluation criteria.
- `GSK_Data_Pack/05_GSK_PRESENTATION.pptx`, slide 14 — live demo, unseen live test and final-presentation expectations.
- Slide 15 — names and roles of GSK contacts/mentors; it does not call them the jury.

## Public evidence used in the deck

- Federal Office of Public Health, [Study on vaccination literacy in the Swiss population 2024](https://www.bag.admin.ch/de/studie-zur-impfkompetenz-der-bevoelkerung), page published 22 September 2025. Study commissioned by BAG; representative sample of 2,058 Swiss residents; 63% found it difficult or very difficult to assess credibility of vaccine information. Survey conducted June–September 2024.
- Switzerland person-map geometry: Bundesamt für Statistik (BFS), GEOSTAT 2024, encoded in the repository's `static/vv/assets/swiss-map.js` and originally generated from `swiss-maps` 4.5.0. The source uses an equirectangular projection scaled at 46.8°N. The 63% highlight is an illustrative national share only; it does not map survey respondents or show canton-level findings.

## Repository implementation sources

- `static/vv/README.md` — current UI inventory and real-vs-demo boundaries.
- `docs/emerald-ui.md` — kiosk, patient handoff, assistant and session behavior.
- `static/vv/features/dosi-fab.js`, `static/vv/features/ask-x.js` — Dosi's current assistant placement and question-answer behavior.
- `static/vv/features/kiosk.js`, `static/vv/features/patient-x.js` — kiosk intake/queue and patient view behavior.
- `static/vv/emerald-tokens.css`, `static/vv/assets/brand/`, `static/vv/assets/fonts/` — brand system, marks and type.
- `docs/screenshots/vaxverify/` — fictional prototype screen images used by the deck.

## Second Brain sources reviewed

Paths are vault-relative; hashes are recorded to identify the exact source snapshots without publishing personal absolute filesystem paths.

| Key | Vault-relative source | SHA-256 |
|---|---|---|
| SB-01 | `02_Projects/PRJ_Hackathon_Zurich.md` | `80076063aaa6bb4b6755edd9e8ddcc1e88d2f3bac944c956f85d67840d9d307a` |
| SB-02 | `02_Projects/PRJ_Hackathon_Zurich_Pitch_Direccion_y_Videos.md` | `299e7981e930c8345a46a2bdbddd053ac2adf9ac3a3b5f9528f3b274f863a9af` |
| SB-03 | `02_Projects/PRJ_Hackathon_Zurich_Investigacion_Suiza_Plan_PR.md` | `89032f93e7d42be8a9bd2d296d202de8228b1ee6298849635963f5a6133bd16d` |
| SB-04 | `02_Projects/PRJ_Hackathon_Zurich_Assets/UX_UI_Exploration/01_product_audit.md` | `79c7e6bcf7897f5267c22f56ffeb69bb895953bbe32a2238ef440f6a0ccbee4d` |
| SB-05 | `02_Projects/PRJ_Hackathon_Zurich_UX_UI_Brief.md` | `1386e262db27345a516beca828ba4b6bcf0fafb7b857cdcc5b885ad51d305335` |

SB-01 and SB-02 describe the project concept, draft pitch, rejected earlier decks, desired continuous-scene art direction, the expected flow and the uncertainty around jury names. SB-03 tracks source/date caveats and the pilot direction. SB-04 distinguishes observed code from prototype hypotheses. No personal travel details, real patient information, raw GSK files or unneeded Second Brain notes are included.
