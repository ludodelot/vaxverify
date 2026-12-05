# Voice-over script · Vax Verify film (2:46)

This file is the source of truth for the voice-over and subtitles. The README beat map gives the picture.
Timings follow the song. Each line starts on the bar shown, and the gaps are part of the design: the music carries them.
About 300 words, a little over 100 words a minute. Leave the space.

**Voice:** warm, close-miked and unhurried, like someone explaining a thing they are proud of to a friend. No announcer lift and no smile in the voice on the data lines. Full stops are real stops.

---

### 1 · Anna (0:00–0:27, quiet intro)

**0:01** This is Anna.

**0:03** Sixty-nine. Zürich. Today, she'd like her flu shot.

**0:08** Simple enough. Except Anna isn't sure what she still needs.

**0:13** And she isn't alone. Sixty-three percent of adults in Switzerland say it's hard to tell whether vaccine information can be trusted.

**0:23** Yet Anna has carried her answer for years.

### 2 · The booklet (0:27–0:43, drop)

**0:27** *(on the drop, after a beat)* Right here.

**0:30** Handwritten. Stamped. Decades of entries.

**0:35** For the pharmacist, it raises four questions. Is it safe? Is it due? Is it allowed in this canton? Is it covered?

**0:40** Eight vaccines. Twenty-six cantons. Every answer needs a source.

### 3 · Check-in (0:43–1:05) · on screen: "English · Deutsch · Français · Italiano"

**0:43** This is Vax Verify.

**0:46** It starts at the kiosk, in English, Deutsch, français or italiano. *(each language name lands on a beat)*

**0:52** Anna picks the flu shot, answers a few questions and takes a number. No name on the ticket.

**0:58** Two kiosks, one queue. When Anna reaches the counter, her answers are already waiting.

### 4 · Asks. Never guesses. (1:05–1:40) · chapter word on white: **"Asks. Never guesses."**

**1:05** One photo of the booklet, read by a model on this laptop.

**1:10** The original page stays beside every entry it read.

**1:15** A smudged date stays flagged until the pharmacist confirms it. Nothing is guessed.

**1:23** It asks only what matters for this vaccine. A missing fact becomes the next question.

**1:30** And when a case isn't for the pharmacy, it says so: refer to a doctor.

### 5 · Exactly sourced. (1:40–2:06) · chapter word on white: **"Exactly sourced."**

**1:40** Then the answer: a status for all eight vaccines.

**1:45** Each one in four parts: safety, clinical need, canton, insurance. Never blended into one green tick.

**1:52** Each part traces to its source: the booklet row, the rule, and the exact passage, with document and page, quoted in the original. *(hold the passage on screen for 3 s, readable)* *(changed 2026-12-05: the passages exist only in the original German; "in German and French" overclaimed)*

**2:01** Switch to French. One tap. *(the what-if beat "Change a fact. The answer follows." was cut on 2026-12-05 at Ludovic's request)*

### 6 · Anna leaves (2:04–2:13) · on screen, one word per beat: **"Klar. Clair. Chiaro. Clear."**

**2:04** Anna leaves with her next step in plain words, in her language. Read aloud, if she wants.

**2:09** And a printed summary: what she asked for, and what comes next. *(the real "Patient summary" print: requested influenza, follow-up 04.01.2027)*

### 7 · Dosi, both sides, and the rest of the pharmacy (2:13–2:27, peak, one phrase per bar)

**2:13** Dosi guides both sides: Anna, in her language,

**2:15** and the pharmacist, with answers and their source.

**2:16** Any of the twenty-six cantons.

**2:18** A plan for next season.

**2:20** And the rules, to learn with Dosi.

**2:21** Quick questions, answered with their source.

**2:23** Built for the whole pharmacy.

### 8 · Close (2:27–2:46, peak tail → outro)

**2:27** It all runs on one laptop. Local models. No database.

**2:33** Next patient, and nothing about Anna is kept.

> **Optional, only if the team approves the numbers** (replaces 2:33):
> **2:33** On the five data-pack booklets, it read vaccines and dates correctly nine times out of ten. *(93 %, 68 rows, measured with `tools/eval_booklets.py`)*

**2:38** Evidence for the pharmacist. Clarity for the patient.

**2:44** *(soft)* Vax Verify.

---

## Why each line is there

| Line | It answers |
|---|---|
| "Sixty-three percent… can be trusted." | Why this matters. It is the only statistic in the opening, with its source on screen (BAG study, 2,058 adults, 2024) |
| "Four questions… Every answer needs a source." | The GSK case in one breath: three decision questions plus safety, 8 vaccines, 26 cantons, sourcing |
| "A model running on this laptop" | Feasibility and privacy (30%) |
| "Asks. Never guesses." chapter + "stays flagged until the pharmacist confirms" | Uses the rubric's own words for safety (30%). The pharmacist decides |
| "When a case isn't for the pharmacy… refer to a doctor." | Safe boundary: the referral outcome |
| "Dosi guides both sides" | Dosi as the guide for patient (kiosk) and pharmacist (sourced answers, learning); it guides, it never decides |
| "Exactly sourced." chapter + "Never blended into one green tick" | Uses the rubric's own words for accuracy (40%). The four layers stay separate |
| Kiosk in four languages, "No name on the ticket", "Two kiosks, one queue" | Usability before the counter, privacy, kiosk A/B |
| "Tells you what to ask" | Missing facts become the next question (`info_missing` + question in `app/rules.py`) |
| "Exact passage, with document and page, quoted in the original" | Accuracy and sourcing (40%) |
| "Change a fact? … Need French? One tap." | The two moves of GSK's live test |
| "Explained in plain German. Read aloud" | Patient explanation, part of the requested flow |
| "Quick questions… Dosi… Every canton… a plan" | Creativity, extensions, adoption and operation |
| "One laptop. Local models. No database. Nothing about Anna is kept." | Technical design and safety approach |

## Words we do not use

decides · diagnoses · prescribes · guarantees · instantly · AI-powered · revolutionary · saves time · % faster. Any accuracy figure appears only with the team's OK and its sample size.

## Check before recording

- "Change a fact" and "Show calculation" behave in today's `main` as shown on screen.
- The patient view reads aloud in German with the browser voice. If ElevenLabs is configured, only fixed phrases leave the laptop, so "It all runs on one laptop" stays true for the default setup.
