# Live demo and test plan

## Main pitch demo segment

Use one fictional case and keep the 75-second evidence segment focused:

1. **0:00–0:15 — Open one booklet.** State that the sample is fictional; show the original row and the extracted text side by side.
2. **0:15–0:35 — Review one uncertain entry.** Correct or confirm it with its origin visible. Keep a partial date partial. Never infer a missing dose from an unclear mark.
3. **0:35–0:50 — Ask only what changes the result.** Show the relevant counter question or existing fact; explain when a missing fact blocks an answer.
4. **0:50–1:15 — Show the result and source.** Open one calculation and exact evidence passage; point at the separate safety, clinical, canton and basic-insurance layers. End on the next step for the patient.

The kiosk film and patient/Dosi story on slide 3 establish the wider flow. Slide 4 opens with the short FPV scan-to-system concept film, then switches to the actual screen and live demo. Never let the concept film stand in for product behavior or scanner integration.

## Separate unseen-case live test

GSK slide 14 expects the same unseen cases for all teams: two or three pharmacist questions and one booklet, then a changed fact or French switch.

- Have the app open, server and local OCR model ready, and a known fallback screen prepared.
- Rehearse the interaction pattern with fictional cases that are not the official held-out cases.
- For the live test, read the question back in structured chips before answering. Let the jury correct a misread canton, age or vaccine.
- Change one fact and point out exactly which result changed and why. Then switch language and confirm the source and status are unchanged.
- For an unreadable or conflicting entry, say what is unknown, what source is relevant and what the pharmacist should verify. Do not guess.
- Do not copy, upload or expose real patient data. GSK pack booklets are fictional and the raw pack remains internal to the team.

## Truthful build-state labels

The repository README for the VaxVerify UI distinguishes real reference data from illustrative demo behavior. Check the active branch on pitch day.

- **Real in current prototype:** team canton table, patient text bundle, local session UI and source/quality surfaces.
- **Demo or simulated:** sample booklet extraction; photo highlight regions; medical status and insurance mapping in the scenario; selected quick-question parsing.
- **Not a product result:** AI-generated video, screenshot-only flow, any unmeasured accuracy number, and the 30-second / one-minute target.

The final UI screenshots already carry demo labels. Keep those labels visible or add the same disclosure next to any replacement sample result.

## Fallback if the live demo stalls

1. Switch to the saved review and result screenshots in `../final_pitch_deck/assets/screens/`.
2. Narrate the same four-step trace: booklet row → confirmed fact → rule → source.
3. State the limitation plainly and move to the prepared next-step screen. Do not let a concept film stand in for a failed live calculation.
