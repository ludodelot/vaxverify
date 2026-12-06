---
type: concepts
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, conceptos]
---

# Conceptos: mismo caso, dos direcciones

Caso ficticio común: carnet de «Beispiel, Anna», 69 años, ZH, con 9 entradas. La fila 4 es ilegible (mancha); la 5 solo tiene mes y año; la 7 dice «Pneumokokken 2017», sin tipo; la 8 es Shingrix, leída como 02.02.25 cuando dice 02.07.25. Los estados del resultado son un **escenario de demostración**.

Comparación y recomendación: `../03_design_decision`.

## A · Leuchttisch (recomendado provisionalmente; es el prototipo)

Pantallas = el prototipo en estados fijos (se abren con parámetros de URL):

| Pantalla | Abrir | Captura |
|---|---|---|
| Revisión DE | `../prototype/index.html?sc=partial&sel=8` | `../previews/A_review_DE_1440.png` |
| Revisión FR | `../prototype/index.html?sc=partial&sel=4&lang=fr` | `../previews/A_review_FR_1440.png` |
| Resultados DE | `../prototype/index.html?sc=partial&prep=confirmed&facts=sample&results=1&view=results` | `../previews/A_results_DE_1440.png` |
| Resultados FR | igual + `&lang=fr&res=pneumococcal` | `../previews/A_results_FR_1440.png` |

![](../previews/A_review_DE_1440.png)
![](../previews/A_results_DE_1440.png)

## B · Fokus (pantallas estáticas)

| Pantalla | Abrir | Captura |
|---|---|---|
| Revisión DE / FR | `../concepts/concept-b-fokus/review.html` (`?lang=fr`) | `../previews/B_review_DE_1440.png`, `B_review_FR_1440.png`, `B_review_DE_390.png` |
| Resultados DE / FR | `../concepts/concept-b-fokus/results.html` (`?lang=fr`) | `../previews/B_results_DE_1440.png`, `B_results_FR_1440.png`, `B_results_DE_390.png` |

![](../previews/B_review_DE_1440.png)
![](../previews/B_results_FR_1440.png)

Notas de uso:
- Se abren con doble clic (`file://`); no hace falta servidor.
- B solo existe en DE y FR. El prototipo A tiene DE, FR, IT y EN.
- B reutiliza la imagen, la marca y el escudo del prototipo, pero no su CSS: tipografía, densidad, radios y material son propios (`concept-b-fokus/b.css`).
