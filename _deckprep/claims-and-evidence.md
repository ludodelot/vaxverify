# Claims and evidence

## Opening statistic approved for the deck

**Slide wording:** “63% find it difficult to verify whether vaccine information is trustworthy.”

- The Federal Office of Public Health (BAG) commissioned the 2024 vaccination-literacy study, conducted by Careum's Centre for Health Literacy with gfs.bern.
- The representative survey included **2,058 adults living in Switzerland**, fielded 19 June–1 September 2024 using mainly online interviews and a smaller telephone component.
- In the report, 63% of respondents said it was difficult or very difficult to assess the trustworthiness of vaccination information. The same summary reports 61% found it difficult or very difficult to distinguish misinformation from reliable information.
- The 63% figure is an appropriate opening because Vax Verify emphasizes traceability. It is **context**, not evidence that this product has improved trust, health outcomes, vaccination uptake or decision accuracy.
- The HTML slide links the official BAG study page and carries the sample and field-year in its footnote.

## Claims allowed in the pitch

| Claim | Status | Wording guardrail |
|---|---|---|
| The challenge covers 8 vaccines and 26 cantons. | Confirmed in the GSK data-pack README. | “The case covers…” Avoid claiming every rule is clinically approved or fully implemented. |
| The rubric weights accuracy/sourcing 40%, safety/feasibility 30%, pharmacist usability 20%, creativity 10%. | Verified in GSK presentation slide 13. | This is the GSK case rubric, not START Hack’s overall crowd-vote rule. |
| Dosi supports source lookup for pharmacist questions. | Supported by the current repository assistant flow. | Say “helps find” / “surfaces”; do not say “decides”, “diagnoses” or “prescribes”. |
| The patient view supports language choice and read-aloud. | Supported by current patient-view code. | Use a sample only if the shown text and status match the active build. |
| The kiosk prepares the pharmacy conversation and queue handoff. | Supported by current kiosk UI and queue workflow docs. | Kiosk currently runs as a separate touchpoint from Dosi’s pharmacist assistant. |
| A 30-second target, with one minute maximum. | Printed in the official GSK rubric. | Call this a target; no measured result is available in the reviewed material. |
| The product can improve accuracy, prevent mistakes, reduce time or raise vaccination coverage. | Not established. | Do not claim without measured, independently checked results. |

## Metrics to report only after measurement

- Extraction: exact field match, unreadable-row handling, missed entries and duplicates against human-reviewed fictional labels.
- Evidence: correct source/rule match and reproducibility for each output.
- Safety: false “ready” cases, unresolved conflict handling and referral decisions.
- Workflow: median and tail time from booklet upload to reviewed next step, split by case complexity.
- Usability: pharmacist completion, correction and comprehension results.

No numerator, denominator, accuracy percentage, time saving or clinical outcome is currently approved for the deck.
