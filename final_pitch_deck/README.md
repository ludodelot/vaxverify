# Vax Verify pitch deck

Seven-slide, English HTML pitch for the START Hack Zurich GSK case. The spoken run is five minutes; the event's four-minute Q&A is prepared in [`../_deckprep/qa-bank.md`](../_deckprep/qa-bank.md).

## Open locally

From the repository root:

```sh
python3 -m http.server 8010
```

Open `http://localhost:8010/final_pitch_deck/`. Use left/right arrows to move between slides, `F` for full screen, `N` for presenter notes and the timer control for five minutes. Videos play silently for short segments when their slide opens.

For the product link on slide 4, run the Vax Verify app on port 8000. If the demo uses a different URL, update the link in `index.html` before presenting.

## Presentation files

- `index.html` — copy, sources, embedded videos, product screens and presenter notes.
- `styles.css` — responsive slide layouts and deck controls.
- `deck.js` — slide navigation, video segments, notes and timer.
- `assets/` — brand files, fonts, screenshots and concept videos.

The palette uses forest green, sage and warm off-white with IBM Plex Sans. Orange marks the evidence thread. The opening people-map highlights 63% as an illustrative national cue; it does not show respondent locations or canton-level results. Generated footage is labelled as conceptual; screenshots and sample results are identified as prototype/demo material. See [`../_deckprep/README.md`](../_deckprep/README.md) for the scoring map, live-demo plan, sources and remaining rehearsal checks.
