# Pitch preparation

This folder is the working source of truth for the START Hack Zurich GSK pitch. It collects the requirements, story, demo plan, claims, audience context, assets and event logistics that feed `../final_pitch_deck/`.

## Working status

- **Deck:** seven-slide English HTML pitch with a five-minute runtime, presenter notes, the Swiss booklet film, pharmacy scan FPV, mascot and kiosk clips, local product screenshots, keyboard navigation and a timer.
- **Story:** lead with the Swiss vaccine-information trust gap in a people-shaped Switzerland map with 63% of figures highlighted; introduce the Swiss booklet; present Dosi as the guide across the patient and pharmacist journeys; demonstrate review, evidence and separate decision layers; close with a Zurich pilot ask.
- **Not a validated product claim:** the deck labels prototype screens and demo values. The kiosk/mascot films are conceptual, and the live product demo must be reconciled with the actual build before presenting.
- **Jury:** known evaluation mechanics are recorded in `audience-and-scoring.md`. No named GSK jury panel has been confirmed in the materials reviewed.
- **Data handling:** the GSK pack says its source files are for the hackathon team only. The pack, booklet photographs and patient data are not copied into these folders.

## Files

- [`event-and-scoring.md`](event-and-scoring.md) — event format, official case scope, rubric and judging roles.
- [`requirements-map.md`](requirements-map.md) — every case requirement mapped to a slide, demo moment and status.
- [`storyboard.md`](storyboard.md) — five-minute run of show and English speaker script.
- [`dosi-role.md`](dosi-role.md) — the client and pharmacist value story for Dosi, with current-vs-proposed boundaries.
- [`demo-plan.md`](demo-plan.md) — live demo path, unseen-case preparation and fallback.
- [`qa-bank.md`](qa-bank.md) — evidence-bounded answers for the four-minute Q&A.
- [`swiss-booklet-match-cut-video-brief.md`](swiss-booklet-match-cut-video-brief.md) — Gemini prompt and review notes for the hand/booklet match-cut across Swiss landscapes.
- [`pharmacy-scan-fpv-video-brief.md`](pharmacy-scan-fpv-video-brief.md) — Gemini prompt and review notes for the first-person scan-to-system concept film.
- [`claims-and-evidence.md`](claims-and-evidence.md) — approved opening statistic, claim boundaries and measurable pilot metrics.
- [`audience-and-scoring.md`](audience-and-scoring.md) — case partners, crowd vote, jury uncertainty and audience adaptation.
- [`asset-register.md`](asset-register.md) — video, map, screenshot, brand and font provenance.
- [`source-register.md`](source-register.md) — source list and provenance from the official pack, repository, Second Brain and public sources.

## Visual direction

The deck uses the Vax Verify forest-green and sage palette on warm off-white, with IBM Plex Sans and a restrained orange evidence thread. The visual direction is keynote-like: one clear idea per slide, large type, generous negative space and concept video used as atmosphere around the real product evidence. The slide 1 map is formed from person figures; 63% are highlighted to echo the survey result. The dots are illustrative, not mapped respondent data or canton-level results. The generated films are conceptual and should remain labelled as such.

## Presenting the HTML deck

From the repository root, serve the files locally:

```sh
python3 -m http.server 8010
```

Open `http://localhost:8010/final_pitch_deck/`. Use left/right arrows to move, `F` for full screen, `N` for presenter notes and the timer button for the five-minute clock. The videos are muted and play short segments on entry to their slide.

## Before submission

1. Rehearse the full deck aloud at five minutes, including clip transitions.
2. Run the agreed working product through a complete end-to-end demo with the team; replace any stale screenshots and demo labels only after the behaviour is verified.
3. Verify the exact case rubric and source text against the team copy of `05_GSK_PRESENTATION.pptx` and `00_README.pdf`.
4. Prepare the unseen-case live test, a French switch and one changed-fact scenario.
5. Submit by 08:00 Sunday; check the assigned room and slot and arrive ten minutes early.
6. Keep the same deck ready for the 13:15 Grand Finale. Close with the audience vote line.
