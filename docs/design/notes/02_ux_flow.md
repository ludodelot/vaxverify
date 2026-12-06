---
type: ux-flow
status: draft
last_updated: 2026-12-04
tags: [hackathon, ux, booklet-reader, flow]
---

# 02 · UX flow, states and adaptation

Index: `README` · Audit: `01_product_audit`

## Flow

```mermaid
flowchart LR
  A["1 Photo<br/>upload / capture / sample / manual"] --> B["Local reading<br/>seconds, no %"]
  B -->|entries| C["2 Prüfen<br/>photo ↔ entry"]
  B -->|502 / 503| E["Error<br/>retry · other photo · manual"]
  E --> A
  C -->|all confirmed or excluded| D["3 Angaben<br/>person + canton map"]
  D --> F["4 Ergebnis<br/>status · next step · calculation · sources"]
  F -->|«Zeile n»| C
  F -->|change a fact| G["Veraltet<br/>Neu berechnen"]
  G --> F
  F -.-> H["Assistant<br/>questions · missing facts · text for the person"]
  D -.-> H
```

## Tasks → design

| Task | Solution in the prototype (concept A) |
|---|---|
| Upload or capture; know which photo works; retry | Drop zone with «Bild wählen», «Foto aufnehmen» (`capture=environment`), «Fiktives Beispiel» and «Manuell erfassen». Three illustrated tips. Bar over the photo with «Anderes Foto» and «Ausweis lesen». |
| Reading in progress without fake progress | Veil over the photo with a seconds counter and «Abbrechen». Text: the model does not report progress. |
| Compare each entry with the image | Dark viewer (light table) with zoom and pan. Selecting in the list centres the row in the photo and vice versa (click on the region). Contextual crop inside the card. **Simulated regions**, labelled «Simulation». |
| Correct unreadable vaccine, date or data | Fields with the value "as written" next to them. The precision (Tag, Monat, Jahr, unbekannt) is kept. Invalid date → inline error and confirmation blocked. «Gelesenen Wert wiederherstellen». |
| Pending vs. corrected vs. confirmed | Icon with a different shape (dashed ring, ring with pencil, ring with check), side rail and text. Nothing is confirmed automatically. «n unauffällige bestätigen» requires an explicit gesture and carries the note "only after visual check". |
| Complete only the needed facts; unknown stays unknown | Each question shows which vaccines it affects. «Unbekannt» is a first-class option. The assistant lists only the facts that change a result and lets the user answer inline. |
| Results, next action, calculation and sources | List ordered by action and detail with three axes (the clinical one, and cantonal and coverage as «Nicht im aktuellen Backend»), next step, dose timeline, «Berechnung zeigen» and «Quellen», with progressive disclosure. |
| Go back to a correction and know what to recalculate | «Zeile n» chips that lead to the entry. Each result keeps the signature of its entries and facts: if they change, «Veraltet» and «Neu berechnen» appear. |
| Switch language without losing work | DE · FR · IT · EN in the bar. State lives in memory and only the texts change (checked in the keyboard test). |

## States

| State | How it looks | Exit |
|---|---|---|
| Empty | Drop zone + map of the pharmacy's canton | Upload, capture, sample, manual |
| Photo loaded | Photo + glass bar | Read, other photo |
| Reading in progress | Veil + seconds | Cancel |
| Partial reading | Model note («Zeile 4 unleserlich») above the list | Review or add entry |
| Unreadable date | Row «kein Datum», flag «Datum unlesbar» | Write date, «unbekannt» or «Nicht berücksichtigen» |
| Invalid response (502) | Alert: "nothing has been copied" | Re-read, other photo, manual |
| Service unavailable (503) | Red status in the bar + alert | Retry, manual entry |
| No coordinates | No regions; glass chip «Abschnitt X, Zeile n» | Manual zoom |
| Corrected, not confirmed | Purple + «Korrektur bestätigen» | Confirm or restore |
| Stale result | Banner and «Veraltet» label | «Neu berechnen» |

The rare states can be walked through from «Prototyp-Steuerung», which carries the simulation style.

## Adaptation

| Width | Review | Results |
|---|---|---|
| ≥ 1360 px (counter) | Viewer 56 % and list 44 %, full screen. Keyboard shortcuts | List and detail side by side. Assistant as a side panel that pushes the content (≥ 1280 px) |
| 1100–1360 px | Same; the service status stays as a dot with an accessible label | Same |
| 721–1099 px (tablet) | Viewer fixed at the top (40 vh) and list below; action bar fixed at the bottom | List and detail inline, under the chosen element |
| ≤ 720 px (phone) | **Reorganises the task:** one entry at a time, with the crop inside the card. ‹ › navigation and «n von 9». «Liste» to see all. «Ganzes Foto» opens the viewer full screen | Stacked cards, inline detail, full-screen assistant |
| 200 % zoom | Equivalent to ≤ 720 px: phone layout, no horizontal scroll (checked at 1440 and 1280 px) | Same |

Capture on mobile and review at the counter are different modes. On the phone the priority is framing and taking the photo (rear camera, tips). Comfortable review happens at the counter, with mouse and keyboard.

## Interaction accessibility

- Semantic HTML controls: `button`, `radio`, `select` and `dialog`. Dialogs manage focus and return it on close.
- `aria-live="polite"` region for «Zeile 3 bestätigt. Noch 4 offen.», without announcing every keystroke.
- Shortcuts only when focus is not in a field: ↑ ↓ / J K, Enter, E, + −, 0, ?.
- Reduced transparency: own switch, `prefers-reduced-transparency` and a fallback without `backdrop-filter`. Reduced motion: no zoom or scan animations.
- Does not depend on hover: all information is in visible text. Touch targets of ≥ 44 px with a coarse pointer.
