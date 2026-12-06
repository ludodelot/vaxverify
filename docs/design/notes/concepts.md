---
type: concepts
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, concepts]
---

# Concepts: same case, two directions

Common fictional case: booklet of «Beispiel, Anna», 69 years old, ZH, with 9 entries. Row 4 is illegible (smudge); row 5 only has month and year; row 7 says «Pneumokokken 2017», without a type; row 8 is Shingrix, read as 02.02.25 when it says 02.07.25. The result states are a **demonstration scenario**.

Comparison and recommendation: `../03_design_decision`.

## A · Leuchttisch (provisionally recommended; it is the prototype)

Screens = the prototype in fixed states (opened with URL parameters):

| Screen | Open | Capture |
|---|---|---|
| Review DE | `../prototype/index.html?sc=partial&sel=8` | `../previews/A_review_DE_1440.png` |
| Review FR | `../prototype/index.html?sc=partial&sel=4&lang=fr` | `../previews/A_review_FR_1440.png` |
| Results DE | `../prototype/index.html?sc=partial&prep=confirmed&facts=sample&results=1&view=results` | `../previews/A_results_DE_1440.png` |
| Results FR | same + `&lang=fr&res=pneumococcal` | `../previews/A_results_FR_1440.png` |

![](../previews/A_review_DE_1440.png)
![](../previews/A_results_DE_1440.png)

## B · Fokus (static screens)

| Screen | Open | Capture |
|---|---|---|
| Review DE / FR | `../concepts/concept-b-fokus/review.html` (`?lang=fr`) | `../previews/B_review_DE_1440.png`, `B_review_FR_1440.png`, `B_review_DE_390.png` |
| Results DE / FR | `../concepts/concept-b-fokus/results.html` (`?lang=fr`) | `../previews/B_results_DE_1440.png`, `B_results_FR_1440.png`, `B_results_DE_390.png` |

![](../previews/B_review_DE_1440.png)
![](../previews/B_results_FR_1440.png)

Usage notes:
- They open with a double click (`file://`); no server is needed.
- B only exists in DE and FR. Prototype A has DE, FR, IT and EN.
- B reuses the prototype's image, brand and coat of arms, but not its CSS: typography, density, radii and material are its own (`concept-b-fokus/b.css`).
