# alberto/ — data and texts for the GSK Vaccine Navigator

Alberto's non-code material, built from the organisers' GSK data pack (frozen 02.12.2026). **Everything here is a draft and needs Alberto's check before it is used as a source in the app or the pitch.**

| File | What it is | How the code can use it |
|---|---|---|
| `GSK_rule_sheet_draft.xlsx` | 77 rules with exact German quotes and page numbers from the BAG documents, plus cantonal conflicts, source conflicts and expected booklet outcomes. Sheet `For_the_code` lists what the engine should load. | Source of truth for the rules engine (medical, cantonal, insurance, safety/refer layers) and for citations. |
| `brands.csv` | 50 vaccine brands seen in Swiss booklets (current and older), mapped to the 8 in-scope vaccines. | Booklet reader: map a brand or abbreviation written in a booklet (e.g. "Boostrix", "DiTePer") to the antigen. Never use it to recommend a brand (neutrality). |
| `patient_texts.md` | Plain-language explainer per vaccine (what it protects against, who it's for, common side effects) in DE, FR, IT and EN, each with its source. | Patient explainer: show the block for the vaccine; the rules engine decides eligibility, not this text. |

## Known gaps
- `brands.csv`: rows with date "—" are from knowledge, not checked online; some rows cite compendium.ch, which is not on the pack's approved-links list (approved: Infovac, Swissmedicinfo, two BAG pages).
- `patient_texts.md`: RSV and TBE ages were checked against the pack; side effects still need comparing with Infovac / Swissmedicinfo. FR and IT need a native-speaker read.

## Cantonal differences in one glance (from `02_Cantonal_table.xlsx`)
Pharmacist may vaccinate without prescription, out of 26 cantons: flu 26, COVID-19 26, TBE 26, dT(pa) 23, shingles 22, pneumococcal 19, meningococcal 18, RSV 11. Minimum age 16 everywhere except NE shingles (65). All 8 allowed in 11 cantons (BE, BL, BS, GE, LU, NW, SO, SZ, TI, VS, ZH); least permissive GL and VD.
