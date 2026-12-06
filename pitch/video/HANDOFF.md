# Handoff · Vax Verify pitch film

State on 2026-12-05 evening. The pitch is Sunday 2026-12-06 at 09:00 (START Hack Zürich, GSK case). The film plays during minutes 1–4 of the 5-minute pitch.

## Goal

Render `pitch/film/vax-verify-film.mp4` at 1920×1080 and 25 fps, plus `pitch/film/vax-verify-film.srt`. It runs 2:46, cut to the song, with English voice-over and burned-in subtitles.

## Quality bar

`pitch/video/CRAFT.md` is binding: process (style frames → animatic → polish per scene → full render), motion curves and durations, camera and UI handling, typography, footage grade, 4K supersampled render with motion blur, and the QA sheet. Nothing reaches Ludovic without passing it.

## Approved decisions (do not reopen)

- **Story:** Anna, 69, Zürich. She is the demo patient (born 14/03/1957, ZH) and the thread through the whole film.
- **Opening (built, approved):** `pitch/video/opening/index.html`. One person → 100 people form Switzerland → 63 turn green → "Her answer is in her pocket." → the booklet clip lands on the drop at 0:27.17.
- **Look:** Apple product film.
  - Pure white `#fff`, ink `#1d1d1f`, Inter.
  - Green only as a gradient inside headline words (`#0a5c43 → #14a37a → #6fd3a0`) and in the 63 people. Orange `#ED5B20` only for the evidence line.
  - Words arrive one by one on the beat, with blur-in and rise.
  - Subtitles are plain grey text with no box, white over footage.
- **Rejected as "too AI":** glass cards everywhere, mesh/blob gradients, subtitle boxes, tilted floating screenshots, timecodes or "01/02" counters, HUD lines. Version 1 is kept in `pitch/video/storyboard/` and `pitch/video/look-v1/` only as a counter-example.
- **Gemini clips:** full screen, cut into 1–3 s shots on downbeats, each with a small "Concept film" mark.
- **Product:** lots of real product, about 1:55 of the 2:46. Re-stage real UI captures (2×): crop components, enlarge them, slow camera moves, taps, all on the beat. Do not use raw screen recordings full-bleed; the app's guided tour dims the screen.
- **Two rubric chapter titles on white:** "Asks. Never guesses." (safety, 30%) and "Exactly sourced." (accuracy, 40%). Hold the cited source passage on screen for 3 readable seconds.
- **Languages:**
  - Kiosk beat: "English · Deutsch · Français · Italiano".
  - Patient beat: "Klar. Clair. Chiaro. Clear."
- **End card:** the Vax Verify logo animated. The syringe strokes draw on, the teal check lands on the last beat, then the wordmark appears. Assets: `static/vv/assets/brand/vaxverify-mark.svg` and the other files in that folder (navy `#0F1E3D`, teal `#14A39A`).
- **Voice-over:** ElevenLabs voice `yj30vwTGJxSHezdAGsv9`, generated **last**, after the cut is locked. Text is in `pitch/video/script.md`. Ask Ludovic for the API key or where it is stored. Never print it.

## Files

| Path | What |
|---|---|
| `pitch/video/README.md` | Direction, **beat map v3** (picture per time range), GSK rubric coverage table, Gemini budget |
| `pitch/video/script.md` | **Approved VO script**, timed bar by bar, with the reason for each line and banned words |
| `pitch/video/audio/song.mp3` | "Flirting With June", Les Gordon, 2:46. Gitignored, local only. Original: `~/Downloads/Flirting With June [3dyK9mjf_4g].mp3` |
| `pitch/video/audio-beats.json` | Tempo 143.6, downbeats (bar ≈ 1.67 s), sections `[0, 27.12, 67.08, 80.02, 93.83, 100.43, 126.34, 133.77, 146.56, 160.38]`, loudness per second |
| `pitch/video/opening/` | Working opening engine: `render(t)` is deterministic, playback is driven by `audio.currentTime`, and `?t=` gives stills. Serve `pitch/video/` with `python3 -m http.server 8797` and open `/opening/` |
| `pitch/video/storyboard/people.json` | 802 Swiss person positions (map units 1000×640, BFS GEOSTAT). The opening samples 100 of them |
| `pitch/video/captures/ui-2x/` | Real UI at 3840×2160. `k*` = kiosk in German (start, language, Grippe, 1957, questions, result "Heute hier möglich", ticket). `c*` = counter (queue, request, review, confirmed row, consult, outcome) |
| `pitch/video/captures/ui-1x/` | Older 1080p captures (learning mode, analytics) |
| `pitch/video/captures/demo-tour.webm` | The app's 55-second guided tour, as a reference for every screen |
| `pitch/video/captures/gemini/` | All Gemini clips, 1280×720, 10 s (kiosk 20 s). Used: swiss-vaccination-booklet, pharmacy-kiosk-concept, pharmacy-scan-fpv, dosi-mascot-concept |
| `pitch/video/tools/` | `beats.py` (librosa) and the Playwright capture scripts `kiosk.cjs`, `counter.cjs`, `stills.cjs`. They were written for a scratch folder: fix `OUT`/paths before reuse. Playwright resolves from `~/Dev/career-ops/node_modules/playwright` |
| `pitch/prep/claims-and-evidence.md` | Claim guardrails. **Read before writing any on-screen text** |
| `pitch/prep/event-and-scoring.md`, `requirements-map.md` | GSK rubric and what the final round checks |

## Run the real app (for new captures)

Latest `main` is exported to a scratch folder; any clean copy of `origin/main` works:

```bash
cd ~/Dev/booklet-reader-video && BOOKLET_MOCK=1 ~/Dev/booklet-reader/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8795
```

- **Run demo** loads the fictional B1 case and the kiosk A/B queue. **Full product walkthrough · 55 sec** is the guided tour.
- Kiosk: `/kiosk?station=A`. Select German with `#kiosk-language` = `de`. Buttons: Start → Grippe → Weiter → keypad 1957 → Weiter → Nein… → Nummer ziehen.
- Review: "Open review". Rows have Confirm / Don't count. Row 4 is "no date · Grippe".
- Code worth knowing: `static/vv/features/results-x.js` (8 vaccines × 4 layers, evidence chain, what-if diff, "where allowed" canton map), `tree.js` (what-if, referral rules GEN-03/05/07/08), `demo-tour.js`, `patient-x.js`, `ask-x.js`, `analytics.js`.

## Still to do, in order

1. **Missing captures (2×):**
   - The result screen. In `counter.cjs`, "Show assessment" did not open an outcome: answer the safety questions first ("Set all visible answers to No") and pick the vaccine.
   - Full assessment with the four layers and the evidence chain, including the cited passage.
   - The what-if diff (change the birth year).
   - The UI switched to French (`#ui-language`).
   - A referral case (immunosuppressed or pregnant → refer).
   - Patient view in German with read-aloud.
   - Receipt with QR.
   - Quick question with source quote, learning mode with Dosi, analytics and demand planning, the canton map, the software-update banner.
   - The kiosk start screen in all 4 languages.
2. **Style frames, then animatic** (CRAFT §1). Get Ludovic's OK on 3 style frames before animating.
3. **Film engine:** extend the opening engine into `pitch/video/film/index.html`. Keep one global timeline `render(T)` for the full 2:46, scenes from the beat map v3, scene-local timing snapped to `audio-beats.json` downbeats, and Gemini `<video>` elements seeked deterministically.
4. **Offline render:** a Playwright script that sets T per frame (25 fps, ~4,150 frames), screenshots the stage at 3840×2160 with 4–8 subframes per frame for motion blur, downscales to 1920×1080, then ffmpeg + `song.mp3` → H.264 with CRF ~18, keeping the file under ~90 MB so it fits GitHub.
5. **Review passes with Ludovic** at 0:00–1:05, then the full cut. Look at stills and contact sheets before showing him.
6. **Voice-over last:** ElevenLabs TTS per script line, placed at the script timecodes, ducking the music about −8 dB under speech. Generate the SRT from the same timings.
7. Optional new Gemini clips (README "Gemini budget"): Anna arriving and Anna taking her ticket. Write the prompts, Ludovic generates them, and he has limited credits.

## Open decisions for Ludovic

- **Accuracy numbers on screen:** 68 rows on the 5 data-pack booklets, vaccine 93% / date 93% / batch 90%. `claims-and-evidence.md` has not approved them. The optional line is ready in `script.md`.
- **Where the PR goes:** the repo is Shanboato's and the ludo-harness guard blocks commit/push there. Fork, or local only. Do not work around the guard.
