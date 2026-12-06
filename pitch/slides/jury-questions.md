# Likely jury questions, and where we answer them

Sources for the questions: GSK case slide 13 (rubric: accuracy & sourcing 40%, safety & feasibility 30%, pharmacist usability 20%, creativity 10%), slide 14 (live demo, unseen-case live test, adoption, tech, safety), and `pitch/prep/qa-bank.md`. Answers use facts from the repo only.

Pattern for anything beyond the build: **what it does today → what isn't proven yet → how we'd verify it.** Keep it under 20 s, then point to the slide.

## Answered on a slide (keys 1–7 jump straight to them)

| # | Question | Slide answer | Proof on screen |
|---|---|---|---|
| 1 | How do you know the answer is right? | Every result is a calculation you can read | Calculation screen: rule IDs FLU-01, GEN-02, FLU-09, FLU-10 |
| 2 | What if it can't read the booklet? | It says so; nothing counts until confirmed | Review screen: “Row 4 illegible”, “no date” not counted |
| 3 | What if one fact changes? (GSK live test) | Only what should change does | What-if: age 69→64 gives 2 changes, “Same decision in DE·FR·IT·EN” |
| 4 | When does it say no? | It refers, with a note for the doctor | Matrix “Refer to a doctor”, printable referral note |
| 5 | Does it work outside Zürich? | 26 cantons, each with its own source and date | Canton map; Neuchâtel conflict leads to CONFIRM |
| 6 | Where does the data go? | It never leaves the laptop | 127.0.0.1, remote hosts refused, image never written to disk |
| 7 | Is it ready for a real pharmacy? | Ready for a pilot | Works today / not proven yet / 3-step pilot |

## Not on a slide: answer out loud

**“The screen says 38.4 s, but the target is 30 s.”**
The reading runs on the laptop while the patient is still at the kiosk. The 30 s is the pharmacist's time at the counter, and we haven't measured it yet. The pilot would measure it.

**“What's your accuracy?”**
On the five GSK booklets, 68 rows checked by hand: vaccine and date right in about 93 % of rows, 2 rows missed (one blurred, flagged instead of guessed), about 25 s per photo. Measured with Gemma 4 26B; the demo runs 12B. The counter assistant: 20 tricky questions, no confidently wrong answer left after Saturday's fixes. Our own small test set, so it's a direction, not a benchmark.

**“Why use AI at all?”**
For two jobs: reading handwriting and answering free-form questions. The status always comes from fixed rules, never from the model.

**“Can the assistant hallucinate a source?”**
Every quote it gives is checked word for word against the cited passage. If it isn't found there, that point is not shown (model/step1.py).

**“Who keeps the rules current?”**
A named reviewer publishes a dated rule pack each season. Rules are data (rules.json, canton CSV), so an update doesn't touch the code.

**“Has a doctor or pharmacist reviewed the rules?”**
Not yet; it's the first step of the pilot. The open conflicts are listed in docs/source-conflicts.md.

**“Are the quotes verified?”**
They were collected from the official BAG documents on 04.12.2026. ⚠ In app/sources.json, `verified_by_human` is still false: check the flu quote against the PDF before the pitch.

**“Is Dosi in the kiosk?”**
Dosi is the pharmacist's assistant in the current build. The kiosk and patient view are separate touchpoints, and the film shows the intended experience.

**“What does it cost / how does a partner run it?”**
One laptop with local models: no cloud fees, no integration to start. Pricing isn't defined, so don't improvise a number.

**“What about a pregnant patient?”**
Gate G2 refers to a doctor, and the tool still names what is recommended (flu, COVID in the 2nd/3rd trimester, dTpa from week 13, RSV in weeks 32–36).
