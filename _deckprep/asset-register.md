# Asset register

## Concept videos copied into the deck

All clips are concept films, not recordings of working software. The kiosk and mascot clips are generated product-story illustrations. Use captions to keep that distinction visible.

An additional Gemini match-cut film is being generated: one hand opens a fictional vaccination booklet while Swiss landscapes change behind it. Add it to this register and the deck only after reviewing continuity, legibility and the final frame.

| Deck file | Original file | Use |
|---|---|---|
| `assets/video/booklet-entry-concept.mp4` | `gemini_generated_video_4b4de2ec.mp4` | Slide 1: opens on a handwritten entry. |
| `assets/video/swiss-booklet-match-cut.mp4` | Generated in Gemini on 2026-12-05; SHA-256 `afc7607df0408ed0c4b05ced114cf049805b908f668a2a75691ca2fa21038f4b` | Slide 1: a hand opens a fictional stamped booklet as Swiss landscapes change. Ten-second concept film. |
| `assets/video/evidence-chain-concept.mp4` | `gemini_generated_video_93169444.mp4` | Slide 4: booklet → record → evidence document. |
| `assets/video/pharmacy-kiosk-concept.mp4` | `videooo.mp4` | Slide 3: pharmacy arrival and kiosk context. |
| `assets/video/dosi-mascot-concept.mp4` | `mascotaaa.mp4` | Slide 3: introduces Dosi as guide character. |

Clips are muted. Existing clips play up to eight seconds; the new match-cut plays for ten seconds. Both fit within the fixed 300-second pitch. Keep generated footage captioned “Concept film” / “Traceability illustration”. It must not be presented as a real pharmacy, real patient, completed workflow or clinical proof.

## Product screenshots

The screenshots are copied from the repository's VaxVerify UI screen set. They use fictional sample data. The review screenshot shows simulated image highlights. The results screenshot visibly labels demo statuses.

- `assets/screens/start.png` — scan / start screen.
- `assets/screens/review.png` — pharmacist review screen.
- `assets/screens/results.png` — result layers and evidence chain.
- `assets/screens/patient-view.png` — patient view in French.

## Brand assets

- `assets/brand/vaxverify-mark.svg` and `assets/brand/start-pharmacy.svg` — copied from `static/vv/assets/brand/`.
- `assets/brand/brand-tokens.css` — palette and typography mapped from `static/vv/emerald-tokens.css`.
- IBM Plex Sans font files and `IBM-Plex-LICENSE.txt` — copied from `static/vv/assets/fonts/`; retain the OFL license when redistributing.
- Visual language: forest green, deep green, paper/off-white, mint and sage, IBM Plex Sans; a precise `#ED5B20` orange line connects evidence states from the concept-film direction.
