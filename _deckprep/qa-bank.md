# Q&A bank for the four-minute case Q&A

These are concise, evidence-bounded answers for rehearsal. Replace a product or implementation statement only after checking the Sunday build. Do not turn a proposed pilot or an unmeasured target into a result.

## Accuracy and sourcing

**How do you know the answer is correct?**  
“The pharmacist confirms the booklet reading. The result follows explicit rules in the supplied, frozen case pack, and we show the rule and source passage used. We are not presenting an unvalidated accuracy percentage.”

**What happens when a source is unclear or two sources conflict?**  
“We keep the affected result unknown, show the missing fact or both conflicting passages, and identify where a human should verify it. The language model does not choose which source wins.”

**Can you show the calculation for a dose or interval?**  
“Yes, where the active rule set supports it. We expose the inputs and calculation steps next to the result. We should demonstrate only the vaccines and cases that the team has checked against the frozen pack.”

## Safety and feasibility

**Is this giving medical advice or making the vaccination decision?**  
“No. It organizes evidence and prepares an explanation. The pharmacist or doctor confirms the case and owns the decision. An explicit referral rule can route a case to a doctor; missing data stays unknown.”

**Why use AI at all?**  
“AI can help read handwriting and explain a confirmed result. Explicit, reviewed rules determine the status. A pharmacist reviews extracted facts before evaluation.”

**What patient data do you store?**  
“The case requires fictional data only. Our intended design keeps a session temporary and avoids patient history storage. We will describe that as an implementation property only after checking the deployed build, logs and service settings.”

**What if the booklet is hard to read?**  
“The pharmacist can correct or confirm the candidate reading. We preserve uncertain dates and ask for the missing fact instead of silently filling it in.”

## Pharmacist usability and adoption

**How long does a check take?**  
“The case brief sets 30 seconds as a target and one minute as a maximum. We have not measured the complete workflow, so we treat that as a target. A pilot should measure time, review effort and completion rate.”

**How could a pharmacy adopt this?**  
“We propose a bounded Zurich pilot with pharmacy teams. Start with a reviewed rule pack, named clinical and legal reviewers, and a small set of cases. Measure workflow and errors before expanding.”

**Who keeps the rules current?**  
“A human owner reviews source updates, dates and canton conditions, then publishes a versioned rule pack with a change record. The hackathon prototype does not yet establish a production governance process.”

## Scope and proof

**Does the prototype already cover all eight vaccines and all 26 cantons?**  
“That is the case scope. A scope label is not proof that every rule has been professionally validated. We should show only the combinations actually represented in the checked build and explain what remains.”

**How accurate is the OCR?**  
“We do not yet have a reviewed, independent accuracy result to quote. The demo illustrates pharmacist review. We would report the test set, denominator, errors and language conditions before making an accuracy claim.”

**Is Dosi already inside the kiosk?**  
“Dosi is the guide for the patient and pharmacy story. In the current prototype, kiosk check-in, patient explanation and the pharmacist assistant are separate touchpoints. The film is conceptual; the interface shown in the demo is the source of truth.”

**What would you measure in the pilot?**  
“Time from booklet to reviewed result, extraction corrections, unresolved cases, source coverage, language switches, pharmacist usability and patient comprehension. We would agree the protocol and thresholds with the pharmacy partners first.”

## Stage-day response pattern

When a question reaches beyond what has been validated, answer in three beats: **what the current build does → what is still uncertain → how we would verify it**. Keep the answer under 30 seconds, then offer to show the relevant source or screen.
