# Vax Verify pitch film (≈3:10)

A narrated, motion-graphics walkthrough that drives the **live** Vax Verify app (counter + kiosk) inside a 3D device frame.

## Open it
1. Start the app as usual (`./run-demo.sh`, or `BOOKLET_MOCK=1 python -m uvicorn app.main:app --port 8791` for a model-free run).
2. Open **http://127.0.0.1:8791/static/vv/pitch/index.html** in Chrome, full screen (F11).
3. Click **▶ Play film**. Keys: Space pauses, → advances to the next chapter, and R restarts.

To record a video file: Windows `Win+Alt+R` (Xbox Game Bar) or OBS, with system audio.

## Contents
- `voice/1-8.mp3`: narration, ElevenLabs voice "Julie Schneck" (eleven_v4), stored locally, so nothing is fetched at runtime.
- `timings.js`: word start times from ElevenLabs, used for the word-by-word kinetic subtitles.
- `SCRIPT.md`: the narration text. Numbers come from the main README "Measured accuracy" section.

Chapters: 01 four checks, 02 kiosk, 03 counter queue, 04 booklet reading (93%), 05 four sourced layers, 06 quick question (<0.1 s), 07 ticket + Dosi, and 08 analytics + local-only → outro.
The film uses the app's own "Run demo" sample data (fictional).
