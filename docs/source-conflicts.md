# Where our sources disagree, and what we do

As of the engine in `app/tree.py`, reference date 4 January 2027. SC rows come from the source-conflict sheet of
`data/rule-sheet/GSK_rule_sheet_draft.xlsx`, CC rows from its cantonal conflicts. None of this has had a medical review.

Documents: **D01** Impfplan 2026 · **D02** KLV Art. 12a reference document 01.01.2027 · **D03** KLV commentary (June 2026) ·
**D04** pharmaSuisse overview 11.11.2026 · **D05** RSV bulletin 29.09.2026 · **T01** cantonal table (frozen 02.12.2026).

## All open points as one flow

```mermaid
flowchart TD
  S["Issue found"] --> Q{"What kind?"}

  Q --> A["A. Official sources contradict each other"]
  Q --> B["B. Weak or outdated cantonal source"]
  Q --> C["C. Our app differs from our own rules"]
  Q --> D["D. Not built or not tested"]

  A --> A1["Tetanus after a wound: doctor's order needed? D03 vs D02 (SC-03)"]
  A --> A2["Pneumococcal kidney threshold: stage 3 or 4 (SC-01)"]
  A --> A3["Pneumococcal extra dose 65+: payment window (SC-06)"]
  A --> A4["dT booster: +20 years or 45/65 milestones (Q1)"]
  A --> A5["NE meningococcal: 2025 order vs pharmaSuisse 2026 (CC-02)"]

  B --> B1["pharmaSuisse only: AI, GL, JU, NW, OW, SH, TI, VD, some vaccines (CC-05, 06, 12)"]
  B --> B2["SG: only the 2021 text read (CC-07)"]
  B --> B3["AR, TG, UR: general wording on RSV (CC-04)"]
  B --> B4["Vaccination plan and cantonal table are 2026 editions"]

  C --> C2["Season boundary: both engines use 1 Sep pending team confirmation (Q6)"]
  C --> C3["Kidney stage not asked"]
  C --> C4["Reason-to-rule-ID mapping done by hand, unreviewed"]

  D --> D1["FR and VD dTpa-only not shown in the UI"]
  D --> D2["Quick question and what-if not connected to the engine"]
  D --> D3["Kiosk and queue not tested in the browser"]
  D --> D4["No medical review; B4 and B5 have no test case"]

  A1 & A2 & A3 & A4 --> M["Ask mentors"]
  A5 --> T["Decided: follow pharmaSuisse (allowed). Verify with the canton"]
  B1 & B2 & B3 & B4 --> V["Check the current official text"]
  C2 & C3 & C4 --> F["Fix or confirm in a small PR with a test"]
  D1 & D2 & D3 & D4 --> N["Build or test next"]
  M & T & V --> F
```

## Decisions we need

| # | Question | What the app does today | To do |
|---|---|---|---|
| 2 | **Tetanus after a wound** (SC-03). D03 p.4: possible without a doctor's order if basic immunisation is complete. D02 p.4: on medical order. | CONFIRM | Ask mentors |
| 3 | **dT booster interval** (Q1). Rule sheet: +20 years before 65. Older code (`app/rules.py`): also the 45/65 milestones. | +20 years; `/legacy` still uses milestones | Ask mentors, then align both |
| 4 | **Pneumococcal, kidney failure** (SC-01). D01 p.27: from stage 4. D02 p.11: from stage 3. | One yes/no risk answer; the stage is not distinguished | Show both thresholds in the question; coverage follows D02 |
| 5 | **Pneumococcal extra dose at 65+** (SC-06). D01: no date limit. D02 p.10: paid only if PCV13/15 was given 2023-2025. | Recommends the dose; self-pay outside the window | Confirm our reading of the payment rule |

## Resolved, applied in the app

| Rows | Conflict | What we do |
|---|---|---|
| CC-01 | NE pneumococcal: the 12.11.2025 cantonal order lists pneumococcal vaccination; D04 (11.11.2026) also lists it as allowed | The current cantonal order allows pneumococcal vaccination; the previous source conflict is resolved |
| CC-02 | NE meningococcal: the 12.11.2025 cantonal order does not list meningococcal vaccination; D04 (11.11.2026) lists it as allowed | Team decision: follow D04 and retain the source conflict (GEN-14) |
| SC-02, SC-08 | D01 recommends pertussis and flu vaccination to protect others; D02 does not pay it | Recommend, self-pay |
| SC-04 | D01 still points to the older RSV advice (from 60); D05 says all from 75, risk groups below | D05, the newer one |
| SC-05 | RSV recommended but not reimbursed for non-pregnant adults | Recommend, self-pay |
| SC-07 | D01: PCV21 coverage at 18-64 still under review; D02/D03: covered for listed risks | D02, the newer one |
| SC-09 | Recommended and covered in pregnancy; D03 requires a doctor's order | Refer. With a prescription: allowed in AR/ZH, confirm elsewhere |
| SC-10 | Zoster covered for immunodeficient people; D03 requires a doctor's order | Refer |
| SC-11 | Pack asks for 8 vaccines; starter code had 6 | 8 vaccines |
| SC-12 | Meningococcal catch-up age is ambiguous in D01 | D02: until the day before the 20th birthday |
| CC-03 | NE shingles: the current 12.11.2025 order says over 65; D04 shows no age limit | Age 65 requires pharmacist confirmation while Q4 is open; age 66+ may proceed |
| CC-08 | The GE website still asks for a prescription for reimbursement (pre-2027 rule) | National 2027 rule |
| CC-09 | FR and VD: no IPV in pharmacies, and no plain dT exists | The API returns dTpa only. **The UI does not show this yet** |
| CC-10, CC-11 | GR and VD: follow-up doses only | GR single-dose vaccines: refer. Zoster and dT: a follow-up dose needs an earlier documented dose |

## Weak or possibly outdated cantonal sources

| Rows | Issue | What we do | To do |
|---|---|---|---|
| CC-04 | AR, TG, UR have general wording that could include RSV; the table follows D04 (no), but treats AR meningococcal differently | Refer | Ask the table owner to confirm the inconsistency |
| CC-05, CC-06, CC-12 | Rows resting on D04 alone: AI, JU, NW, OW, SH, VD (most vaccines), TI (zoster, pneumococcal, meningococcal, RSV), GL (COVID-19) | CONFIRM where nothing stricter applies | Find the cantonal texts |
| CC-07 | SG: only the 2021 text was read | Follow the table | Check the current text |

## Not a source conflict, but our own deviation

- **TBE dose 3:** no deviation. The app dates it 6 months after dose 1, within the tree's 6-12 months, and marks it CONFIRM (product-specific).
- **Season start:** both engines use the rule-sheet default of 1 September. The BAG/OFSP sources specify annual vaccination preferably from mid-October until the flu wave, but do not define this software's season boundary; Q6 remains pending team confirmation.
- **2027:** only the payment document (D02) is a 2027 edition. The vaccination plan and cantonal table are 2026.

## How we close these

1. Send the remaining open decisions to the mentors; check NE meningococcal authorization with the canton.
2. Each answer becomes one small PR: rule, test, and this table.
3. Until answered, the app keeps the behaviour above.
