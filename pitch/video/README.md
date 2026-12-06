# Vax Verify · product film

Working folder for the pitch film. The finished render goes to `pitch/film/`.

- Length: **2:46**, cut to the song "Flirting With June" (Les Gordon). The song is kept locally in `pitch/video/audio/`, which is ignored by git.
- Voice-over: ElevenLabs voice `yj30vwTGJxSHezdAGsv9`, generated last, once the cut is locked. Text from `script.md`.
- Slot: minutes 1–4 of the 5-minute pitch. 1920×1080, 25 fps, English voice-over with subtitles.
- Opening prototype, synced to the music: `python3 -m http.server 8797` in `pitch/video/`, then open `http://127.0.0.1:8797/opening/`.

## Direction (v2)

The look is an Apple product film, not a template:

- Pure white (`#fff`) with `#1d1d1f` ink. Green appears only as a gradient inside a headline word, the evidence line and the 63% people.
- Inter Display, tight tracking, one idea per frame, words arriving on the beat (one word per beat, ≈0.42 s).
- Gemini clips play **full screen**, split into 1–3 s shots and cut on downbeats. Each clip carries a small "Concept film" mark.
- The current UI (`main`, guided demo tour) is screen-recorded at 2× and shown full-bleed or in a plain device frame. The camera moves in to details. No floating glass cards, mesh blobs, HUDs, timecodes, "01/02" counters or tilted screenshots.
- Subtitles are plain grey text under the picture, white over footage, with no box.
- One character carries the story: **Anna, 69, Zürich**. She matches the demo patient (born 14/03/1957, ZH), so the UI and the story agree.

## Beat map (v3: product first)

The song is 143.6 BPM (bar ≈ 1.67 s). The quiet intro runs to 0:27, the drop is at 0:27.2, there is a breath around 1:07, the full section runs 1:40–2:06, the peak 2:14–2:27 and the outro 2:40.
The problem takes 0:43. **The product takes 1:55**, shown in the order GSK asks for: scan → status → counter questions → patient explanation → sources.

| Time | Music | Picture | On screen | Voice-over |
|---|---|---|---|---|
| 0:00–0:27 | Intro | Opening as built: Anna → 100 people form Switzerland → 63 turn green → "Her answer is in her pocket." | 63% + BAG source | This is Anna… like sixty-three percent of adults here, she finds it hard to judge which vaccine information to trust. |
| 0:27–0:35 | **Drop** | Booklet clip full screen, 3 shots on downbeats | "Handwritten. Stamped. Decades old." | A paper booklet, filled in by hand over decades. |
| 0:35–0:43 | Groove | White. Four words, one per bar, then the 8 × 26 grid fills | "Safety. Clinical. Canton. Insurance." "8 vaccines. 26 cantons." | Four questions, eight vaccines, twenty-six cantons, and every answer needs a source. |
| 0:43–0:48 | Groove | **New Gemini:** Anna walks into the pharmacy | — | Meet Vax Verify. |
| 0:48–0:58 | Groove | Real kiosk, full-bleed: language EN→DE, choose flu, optional questions, ticket A-021 | "Ready before the counter." | Anna checks in at the kiosk, in German, and takes a number. |
| 0:58–1:05 | Groove | Real counter: A-021 lands in Clients waiting with her answers → Open consultation | "Already waiting." | At the counter, her request is already there. |
| 1:05–1:12 | Breath | FPV scan clip (3 s) → real Take photo → Read booklet | "One photo." | One photo of the booklet… |
| 1:12–1:30 | Breath | Real review: original page beside 9 extracted rows. Camera on "To review 9". Row 4 "no date · Grippe" stays flagged; pharmacist taps Confirm, then Don't count | "Unsure? It asks." / "Nothing is guessed." | …read on this laptop. Every unclear entry stays flagged until the pharmacist confirms it. Nothing is guessed. |
| 1:30–1:40 | Build | Real intake: only the questions for the chosen vaccines; one missing fact becomes the question to ask | "Only what matters." | It asks only the questions that matter for this vaccine. |
| 1:40–2:00 | **Full** | Real result: status for all 8 vaccines, then one row opens into four layers (safety, clinical, canton, insurance). The orange line runs booklet row → coded rule → exact passage (document, version, page, DE/FR). Show calculation | "Every status. Its source." / "Rules in code. Not guesses." | Then a status for every vaccine, with four answers kept apart, each traced to the exact passage it comes from: document, page, German and French. |
| 2:00–2:06 | Full tail | **Live-test moves:** change one fact (birth year) and the status updates, then one tap switches the whole consultation to French | "Change a fact." / "Passer au français." | Change a fact and the answer follows. Switch to French in one tap. |
| 2:06–2:14 | Dip | Real patient view in German with read-aloud, receipt with QR. **New Gemini:** Anna takes her ticket | "Klar." | Anna leaves with a clear explanation and her next step. |
| 2:14–2:27 | **Peak** | One shot per bar: Quick question with source quote · Dosi learning mode · canton switch (26) · product comparison · analytics · demand planning · kiosks A + B · software update. Sample data labelled | "Ask." "Learn." "Any canton." "Plan." | And around it: quick questions with sources, Dosi for learning, every canton, planning for the season. |
| 2:27–2:40 | Peak tail | White, technical close: laptop silhouette; three lines land on the beat. Next patient wipes the screen | "One laptop." / "Local models. No database." / "Next patient: nothing kept." | It runs on one laptop, with local models and no database. Next patient, and nothing is kept. |
| 2:40–2:46 | Outro | People map returns, Anna solid green → mark | "Evidence for the pharmacist. Clarity for the patient." | Vax Verify. |

### What the film covers for the GSK case

| GSK criterion / ask | Where in the film |
|---|---|
| Accuracy & sourcing (40%) | 1:40–2:00: status for 8 vaccines, coded rules, exact passage with document, version, page, DE/FR |
| Safety & feasibility (30%): asks, never guesses, private | 1:12–1:40 flagged rows and questions to ask · 2:27 one laptop, local models, no database, next patient clears |
| Pharmacist usability (20%) | Real screens at real speed, 0:48–2:06 in one continuous flow, no claimed timing |
| Creativity (10%) | Opening story, Dosi, kiosk, patient view |
| Full flow: scan → status → questions → patient explanation → sources | 1:05 scan · 1:40 status · 1:30 questions · 2:06 patient · 1:40 sources |
| Live test: change a fact, switch to French | 2:00–2:06 |
| Adoption and operation | 2:14 analytics, planning, canton setting, software update |
| 8 vaccines × 26 cantons | 0:35 and 1:40 |
| Fictional data, pharmacist decides | "Fiktive Daten" / Demo labels stay visible in every UI shot; VO "until the pharmacist confirms" |

**Team decision needed:** GSK asks for "accuracy test results if available". The README has measured numbers on the five data-pack booklets (68 rows: vaccine 93 %, date 93 %, batch 90 %, ≈25 s per photo), but `claims-and-evidence.md` does not approve any percentage for the deck. If the team approves, they fit at 2:27 as one line with the sample size.

**To check while recording:** the what-if (change a fact) and Show calculation surfaces in the current `main` build.

### Claim guardrails (`pitch/prep/claims-and-evidence.md`)

- 63%: BAG-commissioned study, 2,058 adults, 2024. The source line is on screen and the map is described as illustrative.
- No accuracy %, time saved or outcomes. "Read on this laptop" is supported because the model is local and nothing is stored.
- Dosi "guides". The pharmacist confirms and decides. Medical and coverage statuses keep their "Demo" label.
- Gemini footage is marked "Concept film".

## Gemini budget (new clips)

The current clips already cover the booklet, kiosk, FPV scan and Dosi. Spend new generations only where the story breaks:

1. **Anna arrives (must have).** A 69-year-old woman in a camel coat, seen from behind or with her face out of frame, walks into a bright Zürich pharmacy in winter, booklet in hand. This links the people map to the kiosk.
2. **Anna leaves (must have).** Close on her hands taking a printed ticket with a QR from the pharmacist across the counter, then a step back toward the street. This lands the patient payoff before the data peak.
3. **Optional macro:** a pharmacist's finger confirming on a screen, shallow depth. Generate only if the screen recording of the confirmation lacks energy.

Same wardrobe, light and palette in both Anna shots. 16:9, highest resolution, 8–10 s, no readable text or faces in close-up. The prompts live in `gemini-prompts.md` once this storyboard is approved.

## Folders

- `pitch/video/opening/`: interactive opening (0:00–0:34) synced to the song.
- `pitch/video/storyboard/`: v1 storyboard (rejected look, kept for reference) and the UI stills.
- `pitch/video/audio/`: song, local only.
- `pitch/film/`: final `vax-verify-film.mp4` and `.srt`.
