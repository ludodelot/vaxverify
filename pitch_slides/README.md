# Final pitch deck

Seven HTML slides that go around the pitch film: title, film, three animated explainers and the closing slide.

| # | Slide | What it shows |
|---|---|---|
| 1 | Title | Logo draw-on, "The vaccination booklet, read and sourced at the counter." |
| 2 | Film | `../pitch_video/vax-verify-film.mp4`. Press Space or click to play. |
| 3 | What happens after the scan | The five steps light up one at a time: AI reads, pharmacist checks the flags, rules decide (safety, canton, insurance), AI explains, result with its source |
| 4 | Anna's flu shot, check by check | Anna passes the checks in order (safety gate, missing fact, not due yet, sources disagree) and ends on GO |
| 5 | If Anna were 64 instead of 69 | Looped what-if: age 69→64 changes only flu and shingles; switching language leaves the decision the same |
| 6 | Everything runs on this laptop | Kiosk → laptop (127.0.0.1), cloud call refused, "Next patient" clears the session |
| 7 | Closing | "The future of pharmacy is in your pocket" in DE, FR, IT and EN, with the Swiss dot map lighting up each language region |

After the close there is an appendix for specific questions (press **A** to jump to it; each item is clickable and has a link back): A1 Architecture · A2 The GSK brief · A3 Sources and conflicts · A4 Patient data · A5 Voice with ElevenLabs · A6 Updates and roadmap.

## Present

Open `index.html` in Chrome (no server needed). Keys: ← → to move between slides, Space to play the film, F for full screen, R to replay the closing animation. Each animation restarts when you enter its slide.

Slide 5 is an animated recreation built from the real what-if screen (same values); the live demo shows the actual screen. The language regions on the map are approximate.

`jury-questions.md` has short answers for the Q&A.
