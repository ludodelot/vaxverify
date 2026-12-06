# VaxVerify decision tree (8 vaccines)

Draft 05.12.2026. Same content as the team PDF (VaxVerify_decision_tree.pdf), in a form the engine can follow.

- Machine-readable: [`data/decision_tree/rules.json`](../data/decision_tree/rules.json), [`cantons.csv`](../data/decision_tree/cantons.csv) (208 rows = 26 cantons × 8), [`canton_conditions.csv`](../data/decision_tree/canton_conditions.csv)
- Rule IDs (FLU-01, DT-03, CC-01 …) are rows in `data/rule-sheet/GSK_rule_sheet_draft.xlsx`. Each row has the exact German quote and the page.
- **Q1–Q16** are open questions for the mentors. Until they answer, the engine uses the safer default.

Documents: **D01** Impfplan 2026 · **D02** KLV Art. 12a Referenzdokument 01.01.2027 · **D03** KLV Kommentar (AS 2026 336) · **D04** pharmaSuisse 11.11.2026 · **D05** RSV Bulletin 2026 · **T01** `data/gsk-pack/02_Cantonal_table.xlsx`.

## 1. Layers and outcomes

| Layer | Question | Source |
|---|---|---|
| 0 Gates | Is there a reason to see a doctor first, whatever the vaccine? | D03 p.3–4, T01 Cantons |
| 1 Medical | Is the vaccine indicated, and is a dose due today (booklet + intervals)? | D01, D05 |
| 2 Canton | May a pharmacist in this canton give it? | T01 Rules, D04 |
| 3 Insurance | OKP or self-pay? Is a doctor's order needed for OKP? | D02, D03 |

| Outcome | When |
|---|---|
| 🟢 **GO** | Due now, the canton allows it and no gate fired (a tick is also shown for "up to date") |
| 🟠 **CONFIRM** | Sources disagree, the row is pharmaSuisse-only, the interval depends on the product, or the pharmacist must judge a risk table |
| 🔴 **DOCTOR** | A gate fired, the canton does not allow it, or the case is outside our rules. Never guess |
| ⚪ **ASK** | One fact is unknown and would change the answer. Ask that one question (yes / no / unknown) |
| ⚫ **NOT NOW** | Not indicated, or the next dose is in the future. Show the reason and the date |

**How the layers combine (per vaccine):**
1. A gate's DOCTOR wins.
2. A canton DOCTOR comes next (not listed, follow-up only and this is dose 1, or below the minimum age). Don't ask medical questions then.
3. Then ASK.
4. Then NOT NOW.
5. Then CONFIRM.
6. Otherwise GO.

Insurance only adds the cost line and never blocks the answer.

Conventions:
- Age is completed years on the reference date: "from 65" means from the 65th birthday, and "16–19" means up to the day before the 20th birthday (GEN-15).
- The booklet "today" is **05.12.2026**.
- Product types only, never a brand recommendation.

```mermaid
flowchart TD
  A[Tap form + booklet photo + optional question] --> B[Booklet reader: antigen, date, confidence]
  B --> G[Gate 0 once per patient]
  G -->|for each of 8 vaccines| L1[L1 medical] --> L2[L2 canton] --> L3[L3 insurance]
  L3 --> S[One status + Show calculation + source]
  S --> C[Counter view + also worth mentioning]
  S --> R[Patient receipt DE/FR/IT/EN]
  R --> W[Auto-wipe: nothing stored]
```

## 2. Gate 0 (once per patient)

| ID | If | Then | Source |
|---|---|---|---|
| G1 | age < 16 | 🔴 outside pharmacy scope in every canton | T01, D03 p.3 |
| G2 | pregnant (unknown → ⚪ ask) | 🔴 doctor's order. Still name what is recommended: flu, COVID (2nd/3rd trimester), dTpa (from week 13), RSV (week 32–36) | D03 p.4 GEN-05 |
| G3 | immunodeficiency: congenital, leukaemia/lymphoma, HIV, chemo, immunosuppressants incl. biologics, long-term steroids, transplant | 🔴 for all 8 vaccines | D03 p.3 GEN-03 |
| G4 | autoimmune disease | 🔴 in AR, SG, ZH; 🟠 in other cantons (check treatment → G3) | T01 Cantons |
| G5 | fever today / severe vaccine allergy | ⚫ postpone / 🔴 doctor (Q14) | T01 Cantons |
| G6 | contact with a case / wound today | 🔴 post-exposure / 🟠 tetanus wound (Q5) | D03 p.4 GEN-07, SC-03 |
| G7 | no record exists / will bring it | 🔴 for history-based vaccines (Q8 for flu/COVID) / ⚪ ask | D03 p.3 GEN-04 |
| G8 | brings a prescription | → prescription branch | |

**Prescription branch.** Go through these in order:
1. Under 16: 🔴, even with a prescription.
2. Canton row is "not listed", or "follow-up only" and this is dose 1: 🔴.
3. Pregnancy with a prescription is OK in AR and ZH ("unless prescribed"). Pregnancy, immunodeficiency or autoimmune disease in other cantons: 🟠 (Q13).
4. Minimum interval not reached: ⚫ with the earliest date.
5. Otherwise 🟢. Until 31.12.2026 OKP pays the vaccine only. From 01.01.2027 OKP pays the vaccine and the injection, with 10% co-pay and no franchise.

**Insurance date switch.** By default the app answers with the 2027 rules. While the date is before 01.01.2027 it adds this banner: *"Until 31.12.2026 basic insurance does not pay for vaccinations given in a pharmacy without a prescription. With a prescription: vaccine only."* (Q2)

From 2027, a doctor's order is still needed for OKP in these cases: immunodeficiency, pregnancy, unknown status, live vaccine, post-exposure (except a tetanus wound), and basic dT/polio catch-up. Travel and occupational vaccinations are never paid by OKP.

## 3. Per vaccine

### Influenza
```mermaid
flowchart TD
  F0{Pregnant or immunodeficient?} -->|yes| FD[🔴 DOCTOR]
  F0 -->|no| F1{Dose since project season start 1 Sep? Q6}
  F1 -->|yes| FU[🟢 up to date, next mid-Oct]
  F1 -->|no| F2{Age ≥ 65?}
  F2 -->|yes| FG[🟢 due · high-dose pref. ≥75 or 65-74+risk]
  F2 -->|no| F3{Chronic condition, nursing home, postpartum ≤4w?}
  F3 -->|yes| FG2[🟢 due]
  F3 -->|unknown| FA[⚪ ASK]
  F3 -->|no| F4{Contact with risk persons or babies <6m, health/care staff?}
  F4 -->|yes| FS[🟢 due · self-pay]
  F4 -->|no| FN[⚫ not indicated · on request GO, self-pay]
```
- **Canton:** allowed in all 26 cantons.
- **OKP from 2027:** 65+; 16–64 with a listed condition, in a nursing home, or postpartum. Contacts, staff and people who simply want it pay themselves. Pregnancy needs a doctor's order. (D02 4.6 p.6–7)
- **Sources:** D01 p.15, p.25 (FLU-01..08).

### COVID-19
```mermaid
flowchart TD
  C0{Pregnant / immunosuppressed?} -->|yes| CD[🔴 DOCTOR]
  C0 -->|no| C1{Age ≥ 65?}
  C1 -->|no| C2{16-64 with listed condition or trisomy 21?}
  C2 -->|no| CN[⚫ not indicated]
  C2 -->|unknown| CA[⚪ ASK]
  C2 -->|yes| C3
  C1 -->|yes| C3{Last dose or confirmed infection < 6 months?}
  C3 -->|yes| CW[⚫ earliest = last + 6 months]
  C3 -->|infection unknown| CA2[⚪ ASK]
  C3 -->|no| C4{Dose this season?}
  C4 -->|yes| CU[🟢 up to date]
  C4 -->|no| CG[🟢 due · 1 dose]
```
- **Condition list:** D01 p.29.
- **Canton:** allowed in all 26 cantons. The GL row is pharmaSuisse-only.
- **OKP from 2027:** 65+, and 16–64 with a listed non-immune condition. (D02 4.16)

### TBE (FSME)
```mermaid
flowchart TD
  T0{TBE doses in booklet?} -->|no| T1{Lives in / visits risk area = CH except TI?}
  T1 -->|no| TN[⚫ not indicated]
  T1 -->|unknown| TA[⚪ ASK]
  T1 -->|yes| TS[🟢 dose 1 now, dose 2 +1 month]
  T0 -->|yes, no re-ask| T2{How many?}
  T2 -->|1| T3[🟢 dose 2 = dose 1 + 1 month]
  T2 -->|2| T4[🟠 dose 3: Encepur +9 months or FSME-Immun +5 months after dose 2; unknown product +9 months and confirm]
  T2 -->|3+| T5{last + 10 y ≤ today?}
  T5 -->|yes| TB[🟢 booster, 1 dose]
  T5 -->|no| TU[🟢 up to date]
```
- **Canton:** allowed in all 26 cantons.
- **OKP from 2027:** 16+ who live in or visit a risk area. Occupational vaccination only is self-pay. (D02 4.11)
- **Source:** D01 p.22.

### Shingles (herpes zoster)
```mermaid
flowchart TD
  Z0{Active shingles?} -->|yes| ZW[⚫ wait until healed]
  Z0 -->|no| Z1{Immunodeficiency?}
  Z1 -->|yes| ZD[🔴 DOCTOR · from 50, severe from 18]
  Z1 -->|no| Z2{Age ≥ 65?}
  Z2 -->|no| ZN[⚫ not indicated]
  Z2 -->|yes| Z3{Subunit doses}
  Z3 -->|0| ZG[🟢 dose 1 now, dose 2 +2 months]
  Z3 -->|1| Z4{dose1 + 2 months ≤ today?}
  Z4 -->|yes| ZC[🟢 dose 2 now]
  Z4 -->|no| ZS[⚫ due soon on that date]
  Z3 -->|2| ZU[🟢 complete]
```
- **Canton, not on list:** FR, GL, SG.
- **Canton, follow-up only:** VD (dose 1 by a doctor).
- **NE:** the 12.11.2025 order says "over 65". Age 65 requires pharmacist confirmation while Q4 is open; age 66+ can proceed if other gates pass.
- **OKP from 2027:** 65+ with the subunit vaccine. Immunodeficient people need a doctor's order. (D02 4.17)
- **Sources:** D01 p.15, p.24.

### dT / dTpa ± polio
```mermaid
flowchart TD
  D0{Wound today?} -->|yes| DW[🟠 CONFIRM tetanus Q5]
  D0 -->|no| D1{Pregnant / immunodeficient?}
  D1 -->|yes| DD[🔴 DOCTOR]
  D1 -->|no| D2{≥3 stamped doses?}
  D2 -->|fewer| DD2[🔴 basic catch-up = doctor]
  D2 -->|3+ but copied / lt. Pat.| DC[🟠 CONFIRM Q16]
  D2 -->|yes| D3[next = from LAST dose: <16 → 25th birthday · 16-24 → +10y · 25-54 → +20y · 55-64 → +10y · ≥65 → +10y]
  D3 --> D4{next ≤ today?}
  D4 -->|yes| DG[🟢 1 booster · dTpa at 25]
  D4 -->|no| DU[🟢 up to date]
  DU --> D5{Contact with babies <6m and no pertussis in 10y?}
  D5 -->|yes| DP[🟢 dTpa now · self-pay]
```
- **Canton, not on list:** GL.
- **Canton, follow-up only:** GR and VD. A booster counts as a follow-up dose if earlier doses are documented.
- **FR and VD:** no IPV, so dTpa is the only option there.
- **OKP from 2027:** boosters 16+, and dTpa at 25. A pertussis dose to protect others is self-pay. Basic catch-up needs a doctor's order. (D02 4.1–4.3)

### Pneumococcal
```mermaid
flowchart TD
  P0{Immune risk?} -->|yes| PD[🔴 DOCTOR]
  P0 -->|no| P1{Age ≥ 65?}
  P1 -->|yes| P2{History}
  P2 -->|PCV20/21 at ≥65| PU[🟢 done for life]
  P2 -->|PCV13 ≥1y| PA[🟢 PCV20 or PCV21]
  P2 -->|PCV15 ≥1y| PB[🟢 PCV21]
  P2 -->|PPV23 only ≥1y| PC[🟢 1 PCV]
  P2 -->|type unknown| PQ[⚪ ASK]
  P2 -->|none| PG[🟢 PCV20 or PCV21]
  P1 -->|no| P3{18-64 non-immune risk?}
  P3 -->|yes| PG2[🟢 PCV20 or PCV21]
  P3 -->|kidney stage 4+| PG3[🟢 PCV20 or PCV21 · covered]
  P3 -->|kidney stage 3| PK[🟠 CONFIRM indication · covered Q11]
  P3 -->|unknown| PQ2[⚪ ASK]
  P3 -->|16-17 risk| PD2[🔴 DOCTOR]
  P3 -->|no| PN[⚫ not indicated]
```
- **Canton, not on list:** AG, FR, GL, SG, VD.
- **Canton, follow-up only:** GR. This is a single dose, so in practice the patient goes to a doctor (Q9).
- **NE:** allowed by the current 12.11.2025 cantonal order.
- **OKP from 2027:** 65+ once, and 18–64 with a non-immune risk.
  - The extra dose at 65+ is paid only if the earlier PCV13/15 was given 2023–2025.
  - PPV23 is never paid. (D02 4.8)

### Meningococcal
```mermaid
flowchart TD
  M0{Case contact / medical risk?} -->|yes| MD[🔴 DOCTOR]
  M0 -->|no| M1{Age 16-19?}
  M1 -->|≥20 travel/lab| MC[🟠 CONFIRM · self-pay]
  M1 -->|≥20| MN[⚫ not indicated]
  M1 -->|yes| M2[count doses from 11th birthday]
  M2 --> M3{serogroup known?}
  M3 -->|no| MA[⚪ ASK]
  M3 -->|yes| M4{ACWY ≥1 and MenB = 2?}
  M4 -->|yes| MU[🟢 complete]
  M4 -->|no| MG[🟢 catch-up · MenB 2nd ≥1 month, ideal 2 · before 20th birthday]
```
- **Canton, not on list:** AG, FR, GL, JU, SG, VD.
- **Canton, follow-up only:** GR (MenB dose 2 only).
- **NE:** 🟠 under the team decision to follow pharmaSuisse; the current cantonal order does not list meningococcal vaccination.
- **OKP from 2027:** ages 16–19 only. (D02 4.9–4.10)

### RSV
```mermaid
flowchart TD
  R0{Pregnant?} -->|yes| RD[🔴 DOCTOR · wk 32-36, birth Oct-Mar]
  R0 -->|no| R1{RSV dose already?}
  R1 -->|yes| RU[🟢 up to date · no booster defined]
  R1 -->|no| R2{Age ≥ 75?}
  R2 -->|yes| RG[🟢 1 dose · with flu/COVID ok]
  R2 -->|no| R3{65-74 high risk / 18-64 very high risk, Tab. 3?}
  R3 -->|yes| RC[🟠 CONFIRM · immune → 🔴]
  R3 -->|unknown| RA[⚪ ASK]
  R3 -->|no| RN[⚫ not indicated]
```
- **Canton:** allowed only in BE, BL, BS, GE, LU, NW, SO, SZ, TI, VS and ZH (11 of 26).
- **OKP:** never pays for non-pregnant adults. (D02 4.20, D05 p.11)

## 4. Questions the screens ask

`static/vv/features/tree-questions.js` lists, per vaccine, the questions this tree can use, under the fact name `app/tree.py` reads. The counter and the kiosk show only the questions of the selected vaccines, and only when the branch can use them (for example no risk question for flu from 65, no tick question once TBE doses are in the booklet). Gate questions are asked once for any vaccine. Whatever the engine still needs afterwards appears under "Facts still needed".

## 5. Around the tree
- **Booklet reading:**
  - Two-digit years are expanded with lower confidence.
  - EXP and batch numbers are not vaccination dates.
  - Entries are mapped by brand → antigen, not by the page they are on (COVID often sits on the flu page).
  - "lt. Pat." and "recopié" entries do not count as documented.
  - Faded entries are marked "cannot read" and never guessed.
  - "1/2" means dose 1 of 2.
  - Pneumovax 23 is PPV23, not a PCV.
- **Also worth mentioning:** after the vaccine the patient asked about, list up to 3 other 🟢/🟠 vaccines: overdue first, then due now, then due soon.
- **Free question:**
  - Refuse brand comparisons.
  - Symptoms or diagnosis → doctor.
  - A missing fact → ask that one fact.
  - Outside the 8 vaccines → "I don't know" and point to a travel clinic or doctor.
  - Emergency → 144.
  - The LLM only parses and words the answer. It never decides.
- **Receipt:** today's vaccines, next dose dates, due soon, see your doctor (why + what to bring), bring booklet/prescription, cost line, warning signs → 144, pharmacy place, sources.
- **Offline:** nothing is stored and nothing leaves the device. The booklet photo shows pages only, never a face, and the session auto-wipes.

## 6. Show calculation examples (public booklets B1–B5, today 05.12.2026)

| Case | Steps | Result |
|---|---|---|
| B1 TBE (ZH, 34) | 3 doses, last 19.01.2016 → +10 y = 19.01.2026 ≤ today | 🟢 booster due |
| B2 dT (NE, 67) | last Td-pur 07.09.2004 at age 45 → +20 y = 07.09.2024. Only 2 stamped doses (1977 entry "recopié") | 🟠 overdue, basic immunisation not fully documented |
| B2 shingles | dose 1 15.10.2026 + 2 months = 15.12.2026 > today | ⚫ due soon 15.12.2026 |
| B2 COVID | last dose 03.11.2025 + 6 months = 03.05.2026 ≤ today, nothing this season | 🟢 due |
| B3 pneumo (BE, 78) | only PPV23 09.10.2013 → +12 months ≤ today | 🟢 1 PCV20/21 |
| dT conflict | born 01.01.1960, last dose at 50 on 01.06.2010: rule sheet gives 01.06.2030, code gives 01.01.2025 | 🟠 decide (Q1) |

## 7. Open questions (defaults in brackets)
- **Q1** dT: ruled 05.12.2026 (team, with mentors): last dose at 25–54 → +20 y; at 55–64 or 65+ → +10 y (50 → 70, 56 → 66). Differs from D01 p.15 read literally.
- **Q2** Insurance answers: 2026 law or 2027 rules? [2027 + banner]
- **Q4** NE shingles: the current order says "over 65". Age 65 requires pharmacist confirmation until the threshold is clarified; 66+ may proceed if other gates pass.
- **Q5** Tetanus after a wound: ruled 05.12.2026: the pharmacist judges the wound. Serious → doctor or emergency. Minor and basic series complete → a dose is possible without a doctor's order (D03 p.4), CONFIRM. "Wound" and "contact with a sick person" are separate questions.
- **Q6** Confirm the 1 Sep software season boundary. BAG guidance recommends annual vaccination preferably from mid-October until the flu wave, but does not define a software season start.
- **Q7** NE's current order limits pharmacy vaccinations to people without particular risks. For identified risk groups, require pharmacist confirmation until the scope is clarified.
- **Q8** No booklet for flu/COVID: is the patient's word enough? [yes medically]
- **Q9** GR follow-up only for single-dose vaccines? [refer]
- **TBE dose 3:** Encepur: earliest 9 months after dose 2; FSME-Immun: earliest 5 months after dose 2. Unknown or mixed product: use 9 months and confirm with the pharmacist (BAG-Bulletin 33/24, table 1). An overdue booster after the primary series is one dose.
- **Q11** Pneumo kidney disease 18–64: ruled 05.12.2026: ask the stage/GFR. Stage 3 (GFR < 60): covered (D02 p.11), pharmacist confirms the indication (D01 recommends from stage 4). Stage 4+ (GFR < 30): recommended and covered.
- **Q12** Can RSV Table 3 be judged at the counter? [CONFIRM]
- **Q13** Does a prescription lift cantonal exclusions? [CONFIRM]
- **Q14** Allergy and fever rules? [doctor / postpone]
- **Q15** Due-soon window? [60 days]
- **Q16** Do copied dT entries count as basic doses? [no → CONFIRM]
