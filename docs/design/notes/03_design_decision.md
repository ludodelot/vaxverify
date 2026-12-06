---
type: decision
status: provisional
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, decision]
---

# 03 · Concept comparison and provisional recommendation

Index: `README` · Concepts: `concepts/README`

**Status:** provisional recommendation from the designer. **Not approved by Ludovic.** The prototype implements A so that it can be evaluated; that is not an approval.

## The two concepts

| | **A · Leuchttisch (light table)** | **B · Fokus** |
|---|---|---|
| Idea | Precision instrument: photo and record side by side, everything in view | Spatial and close: the photo is the room and one entry is reviewed at a time |
| Composition | Two fixed panels (dark viewer and light list); master-detail in results | Full-screen photo with a large anchored card and a strip of entries below; results as a "consultation sheet" with a panel for the person |
| Hierarchy | List by booklet section; date and name in the foreground | One question per screen («Stimmt das Datum?») with two large answers |
| Density | High (9 entries visible and inline detail) | Low (1 entry; results in cards with 23 px titles) |
| Typography | Inter (OFL, bundled) + IBM Plex Mono for dates, batches and what is written | System typeface (SF on Apple, not bundled), 17 px base and 30–40 px in headlines |
| Material | Glass only on the bar, viewer tools and chips; opaque surfaces for everything clinical | Glass on the HUD capsules, the strip and the question bar; opaque, heavily rounded cards (28 px) |
| Assistant | Side panel on demand («Fragen») | Question bar always visible at the bottom |

## Comparison

Scale: ●●● strong · ●● medium · ● weak. Design judgement, without tests with pharmacists.

| Criterion | A | B | Why |
|---|---|---|---|
| Review speed (9 entries) | ●●● | ●● | A: keyboard (↓, Enter), explicit bulk confirmation and an overview. B: one large click per entry, but no overview; navigating requires the strip |
| Clarity of uncertainty | ●● | ●●● | B phrases the doubt as a question and puts «Gelesen» against «Im Ausweis» in large type. A shows it through flags, bands and rail |
| Evidence and traceability | ●●● | ●● | A: timeline, calculation, sources, «Zeile n», three axes visible. B: «Warum?» and axes as a footer |
| Works without coordinates (current backend) | ●●● | ● | A falls back gracefully to «Abschnitt + Zeile» and manual zoom. **B depends on framing by region:** without coordinates it loses its central gesture |
| Adaptation | ●●● | ●● | A has three tested layouts and on mobile adopts B's focus pattern. B works on mobile, but the card covers the photo |
| Accessibility | ●●● | ●● | A: 0 axe violations in 11 states, full keyboard walkthrough, targets ≥ 44 px. B: 0 axe violations in 2 static screens, no keyboard walkthrough |
| Personality | ●● | ●●● | B is more memorable for a pitch. A gains identity with the red bar, the cross, the dot map and the coat of arms |
| Integration effort | ●●● | ● | A reuses the current flow and contracts (`/api/extract`, `/api/evaluate`) and lives in one `index.html` without a framework. B requires coordinates, another navigation model and more states |

## Provisional recommendation: A, with three borrowings from B

1. **B's focus mode on the phone** (already in A, ≤ 720 px): one entry, crop at the top, large buttons.
2. **Phrase the doubt as a question** inside A's card: «Stimmt das Datum?» above the fields when there is `low_confidence` on the date. Pending implementation; it is a small change.
3. **B's «Für die Person» panel** as a secondary results view, once reviewed templates exist.

### Limitations of A

- Density: it works at the counter; with a person looking at the screen, B is more legible.
- The highlighting on the photo is simulated. Without coordinates from the backend, A loses its best moment ("see where it is"), although it remains usable.
- Results with **demonstration** states and dates: the design has not yet been tested with real outputs from `rules.py`.

## What Ludovic must decide

1. A as the base (recommended), B, or A with the borrowings from B?
2. Remove auto-confirmation of entries without flags (F1 of the audit)? Recommended: yes, with «n unauffällige bestätigen».
3. Show confidence as bands instead of %? Recommended: yes.
4. Swiss identity: red bar, cross, coats of arms and map (see legal risks in `assets/LICENSES`).
5. Scope of the assistant for the hackathon: a real endpoint or only suggested questions?
