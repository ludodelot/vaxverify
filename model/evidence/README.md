# Zürich evidence pilot

[Zurich pilot registry](zurich-pilot.json) contains research for influenza and herpes zoster. It is separate from the application rule data and all entries await professional review. No application endpoint reads this registry.

Each rule has a stable ID, jurisdiction, vaccine scope and axis. Coverage rows also identify the product, administration or consultation component. Each version links directly to a source and a section or page. A PDF source includes the SHA-256 of the official PDF checked. The source version, retrieval date and applicability dates are independent.

Use the planned administration date in Europe/Zurich to select a version. The start date is inclusive and the end date is exclusive. The July 2026 start is the limit of this pilot's evidence window. An open end means a replacement has yet to be recorded. A missing or stale version requires verification. The January 2027 entries apply from January 1 even though their sources were available in December.

## Reconciliation

| Evidence | Finding |
| --- | --- |
| Hackathon ZIP and BAG downloads | The vaccination-plan PDF and January 2027 Art. 12a reference in the ZIP match the public files byte for byte. The July 2026 reference was obtained separately from BAG and is tracked as its own source. |
| `02_Cantonal_table.xlsx` and consolidated MedBV | Both Zürich vaccine rows in the workbook carry the general cantonal conditions. The registry links directly to §24(3)–(5) for the authorization, exceptions and exclusions. The pharmacy must verify its vaccinator's qualifications and permit. |
| `data/rule-sheet/GSK_rule_sheet_draft.xlsx`, `FLU-01`, `FLU-04`–`FLU-06`, `FLU-09`–`FLU-10` and `SC-08` | The recommendation for close contacts and the insured indication list are different. Coverage requires checking the enumerated indication. A broad yes/no risk flag is insufficient. |
| Team workbook `HZ-01`, `HZ-05`–`HZ-06` and `SC-10` | A zoster risk indication can be clinically recommended and included in the federal reference while the patient meets a Zürich exclusion. Keep all three results independent. A federal payer's condition for a medical order cannot lift a cantonal exclusion. |
| Team workbook `GEN-01`, `GEN-03`–`GEN-05`, `GEN-09` and `GEN-12` | Compare the June federal amendment and November prepublication with the cantonal text. For instance, federal unknown-vaccination-status language concerns reimbursement. Verify the documentary facts at the counter and store prescription-for-administration independently from order-for-coverage. |
| `data/rule-sheet/brands.csv` and the [December 2 SL publication](https://epl.bag.admin.ch/static/sl/publication/excel/foph-sl-publication-20261202-de.xlsx) | The influenza aliases span seasons and the zoster entries include a historical live formulation. The December snapshot identifies four pilot presentations by GTIN and lists the corresponding workbook rows. Efluelda TIV and Shingrix have a product-specific limitation alongside the common vaccine limitation. |
| Supplementary research supplied for planning | The reimbursement and prescription findings are mapped above to official sources. The neutral comparison research begins with FSME and diphtheria–tetanus–pertussis products and belongs to the catalogue PR. |

## Open verification

| Issue | What must be resolved |
| --- | --- |
| **Federal final text and tariff** | Check Fedlex for the definitive November amendment and reconcile the January pharmacy tariff and consultation billing conditions before exposing definite billing statuses or prices. Keep amounts and consultation billing unknown while evidence is missing. |
| **Packaged products** | The registry holds a four-presentation slice of the December 2 publication. Match the exact GTIN and consult the applicable monthly version, any product-specific limits and the Swissmedic authorization for the intended use. A snapshot row shows listing evidence on that publication date. A blank listing end is recorded as `null`. Later publications and other presentations require separate verification. |
| **Professional review** | Confirm each proposed integration rule with a named pharmacy reviewer, especially the clinical risk categories, evidence of a documented vaccination status and the order/authorization distinction. Recheck the source versions before activation. |
| **Later cantons** | Check the age wording in the Vaud directive and reconcile Ticino's official list with the federation summary. The review also leaves Geneva and Bern outside this pilot. |

Run `python -m pytest tests/test_zurich_evidence.py` to check provenance, scope and the 2026/2027 cutover. The assertions use synthetic administration dates.
