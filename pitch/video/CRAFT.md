# Craft bar · Vax Verify film

The film has to hold up next to an Apple product film. "It works" is not done. Every shot passes this sheet before Ludovic sees it.

## 1 · Process: no full render before the pieces are right

1. **Style frames.** Three stills at final quality: a type moment, a product moment and a footage moment. Ludovic approves them before any animation.
2. **Animatic.** The whole 2:46 with rough timing against the song: blocks, words and cuts only. It checks rhythm, not polish.
3. **Polish scene by scene.** Each scene is rendered on its own (MP4 plus a contact sheet every 0.5 s) and reviewed by you frame by frame first.
4. **Full render.** Then voice-over, then the final mix.

Never show Ludovic something you have not reviewed yourself in stills.

## 2 · Motion

- **Curves:** never linear and never default `ease`.
  - Entrances: `cubic-bezier(0.16, 1, 0.3, 1)` (expo out).
  - Exits: `cubic-bezier(0.7, 0, 0.84, 0)` (expo in), faster than the entrance (about 60% of its duration).
  - Moves between two states: `cubic-bezier(0.65, 0, 0.35, 1)`.
  - Physical things (a card landing, a tap) use a spring: stiffness ≈ 170, damping ≈ 26, mass 1, at most one tiny overshoot.
- **Durations at 25 fps:**

  | Movement | Frames | Seconds |
  |---|---|---|
  | Word entrance | 14–18 | 0.55–0.7 s |
  | UI element entrance | 18–22 | |
  | Camera move | ≥ 1 bar | 1.67 s |
  | Exit | 8–10 | |
  | Hold after a text lands, before anything moves | 1 bar minimum | |

- **Word reveal:** opacity 0 → 1, `translateY` 0.35em → 0, blur 8px → 0, with a 0.42 s stagger (1 beat).
  - The gradient spans the whole line, never restarting per word.
  - Words are never cut mid-entrance by the next shot.
- **Overlap (follow-through):** nothing starts and stops together. Secondary elements trail the primary by 2–4 frames. A text block exits while the next shot's first element is already entering.
- **One thing moves at a time.** If the camera moves, the UI inside it is still, and the reverse. No ambient drifting or floating loops.
- **Sync:** every cut and every chapter word lands on a downbeat from `audio-beats.json`. Word entrances land on beats. Verify by scrubbing with the audio, not by eye.
- **Motion blur:** render with temporal supersampling (4–8 subframes per frame, averaged) for every camera move and fast entrance. Without it, motion looks like a website.

## 3 · Camera and product UI

- UI is shot as an object: crop to one component, scale it to 140–220% so labels are readable, and move slowly. A push-in of 4–8% over a bar is plenty.
- Never show a whole dense screen for longer than 1 bar. Go wide → component → detail, then cut.
- **Taps:** a soft 44 px dark circle at 12% opacity scales in at 0.85 and out, and the button state changes 2 frames later. No arrow cursors.
- **Highlights:**
  - One focus per shot. Dim the rest with a white veil at 55% rather than drawing boxes.
  - The orange evidence line draws with an animated `stroke-dashoffset`, 1 bar long, ending in a 6 px dot.
- **Depth for the four layers:** real perspective (`perspective: 2000px`, max 8° rotation) and a soft shadow (`0 40px 80px rgba(13,31,23,.12)`). No glass blur.
- UI captures come from the 2× PNGs, so text stays crisp at up to 200%. Never upscale 1× captures.
- Labels the app shows ("Demo", "Fiktive Daten", "Sample data") stay visible when the component is on screen.

## 4 · Typography and layout

- Inter Display weights:
  - Headlines 600–700, tracking −0.045em at ≥ 100 px and −0.025em at 40–60 px.
  - Line height 0.98–1.05 for headlines.
- Sizes on 1920×1080:

  | Use | Size |
  |---|---|
  | Hero | 160–300 px |
  | Headline | 96–128 px |
  | Supporting | 40–48 px |
  | Source line | 17 px, `#86868b` |

- Margins: 96 px safe area on all sides. Text never touches UI.
- Subtitles: 30 px, weight 500, `#6e6e73` on white, white with a 12 px soft shadow over footage. Bottom 56 px, centred, at most 2 lines of about 42 characters, timed to the voice-over not to the script.
- Use real typographic quotes and apostrophes, real ×, and non-breaking spaces in "8 vaccines", "26 cantons" and "63 %".

## 5 · Footage (Gemini)

- Footage is full screen, 1–3 s per shot, cut on downbeats, with a slow push-in of 3–5% per shot.
- Source clips are 1280×720. Upscale with Lanczos, add sharpening of about 0.6 and a light grain of about 3% to hide the upscale. Never show them below full screen.
- Grade every clip to one look: lift shadows slightly, lower saturation by about 10% and warm the whites a little, so they sit with the white UI scenes.
- Cuts between footage and white UI use a match: a shape, a direction or the screen in the clip. Never use a dissolve.
- "Concept film" mark: 15 px, top left, white at 70%, on every Gemini shot.

## 6 · Render quality

- Render the stage at 3840×2160 and downscale to 1920×1080 with Lanczos. Text and edges come out cleaner.
- 25 fps, with 4–8 subframes blended for motion blur.
- **Time budget (the pitch is tomorrow at 09:00):** 4K × 6 subframes × 4,150 frames takes hours. Use subframes only on frames where something moves, render scenes in parallel (one browser per scene), and keep a 1080p no-blur preview path for review rounds. The final render starts by about 02:00 at the latest.
- H.264 High, CRF 16–18, `yuv420p`, `+faststart`, AAC 320k. Also export a ProRes 422 master if size allows (do not commit it).
- Audio: song normalised to −14 LUFS. Under the voice-over, duck the music by 8 dB with a 300 ms attack and 600 ms release. Fade out on the last bar.

## 7 · QA sheet (per scene, then for the full film)

- [ ] Contact sheet every 0.5 s: no frame with a half-entered or overlapping word, clipped UI or empty dead air.
- [ ] Every cut is on a downbeat (± 1 frame).
- [ ] No text is on screen for less than the time to read it twice.
- [ ] No two things start on the same frame unless it is deliberate.
- [ ] Gemini shots graded to match and carrying "Concept film".
- [ ] Every claim on screen is in `pitch/prep/claims-and-evidence.md` or the script.
- [ ] On a 13" laptop at 50% size, every headline is readable and the focus of each shot is obvious within half a second.
- [ ] Watched once, full length, with sound, start to finish, before showing Ludovic.
