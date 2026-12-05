# Decision API: `POST /api/decision`

Engine: `app/tree.py`. Rules: [decision-tree.md](decision-tree.md). `/api/evaluate` is unchanged (used by `/legacy`).

## Request
```json
{"ref_date": "2026-12-05",
 "entries": [{"date": "2013-10-09", "antigens": ["ppsv23"], "product_name": "Pneumovax 23", "documented": true}],
 "person": {"birth_date": "1948-01-01", "canton": "BE", "pregnant": false, "risk": {"covid19": false}}}
```
- `documented: false` marks copied or patient-reported rows.
- Facts are `true`, `false` or omitted (= unknown): `pregnant`, `immunodeficiency`, `autoimmune`, `fever_today`,
  `severe_vaccine_allergy`, `case_contact`, `wound_today`, `tick_exposure`, `care_contact`,
  `infant_contact_under_6m`, `travel_or_occupational`, `active_shingles`, `basic_dt_needed`, `covid_infection` (+ `covid_infection_date`).
- `record`: `booklet` (default), `will_bring`, `none`. `prescription_for`: vaccine key.
- `risk.<vaccine>`: has a condition from that vaccine's list: `true`, `false`, `"immune"`, omitted = unknown.
- Unknown field names return 422.

Without `ref_date` the API uses `reference_date` from `rules.json` (2027-01-04), not today's date.

## Response
`ref_date, age, canton, out_of_scope, insurance_banner, skipped_entries, results[8]`. Each result:

| Field | Meaning |
|---|---|
| `outcome` | `GO`, `CONFIRM`, `DOCTOR`, `ASK`, `NOT_NOW` |
| `action_due` | `false` for a GO that is only "up to date" |
| `reason` | code (gate id, medical or canton reason) to translate in the UI |
| `ask` | fact keys still missing, in order. `record`, `pneumococcal_type`, `meningococcal_serogroup` are fixed by updating the record or rows |
| `layers` | `gates[]`, `medical{status,reason,next_due,confirm}`, `canton{status,outcome,reason,note,products,source}`, `insurance{cover}` |
| `doses_found` | rows used |
| `rules` | rule IDs of the team's rule sheet that apply; quote and page are in the sheet |

`insurance.cover` (2027 rules): `okp`, `self_pay`, `doctor_order` or `null`.

## Choices made here, to be checked by the team
- Q1: +20 years before 65. Q6: uses the project rule-sheet default of 1 September pending team confirmation.
- Unknown allergy, fever, autoimmune, case contact and wound are asked too (the tree only says this for pregnancy and immunodeficiency).
- A doctor gate beats the tetanus-wound confirmation (the dT diagram shows the wound first).
- A medical referral (for example dT basic series missing) is returned without asking further questions.
- TBE dose 3 uses the BAG/EKIF product-specific minimum from dose 2: 9 months for Encepur and 5 months for FSME-Immun. Unknown or mixed products use 9 months and require confirmation.
- Meningococcal doses without a serogroup are asked about.

## Not covered yet
- The rule IDs are mapped by hand in `app/tree.py` and need a human check.
- Pertussis at 25 as a product hint, flu high-dose hint, pneumococcal extra-dose payment window (SC-06),
  recommendations to name during pregnancy.
