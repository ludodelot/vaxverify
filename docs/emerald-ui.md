# START Pharma consultation workspace

Open the application at `/` to see the new default interface. The previous extraction interface remains available at `/legacy`. The APIs are unchanged.

The home page pairs patient details on the left with the booklet upload on the right. Deep forest glass surfaces, soft sage backgrounds and locally bundled IBM Plex Sans are shared across the workflow. START Pharma's canton selector lives in the workspace profile at the bottom left, starts in Zürich, and survives “Next patient” within the session. Changing it invalidates an existing assessment.

## Review the experience

1. Select **Watch demo**. It opens a fictional booklet, animates scanning, and asks the pharmacist to verify the extracted rows. Nothing is automatically confirmed.
2. Select requested vaccines and provide patient notes. Complete the existing safety questions plus the severe-reaction and acute-illness questions. Notes require an explicit review acknowledgement.
3. Select **Show status**. The outcome appears directly on the home page, with **View receipt** and **View full assessment**. Missing information and referral cases have their own outcomes. Editing assessed patient details invalidates the outcome.
4. **View receipt** opens a designed consultation ticket with the requested vaccines, requirement checklist, next steps, print controls and a QR. The QR is generated locally and opens [FOPH vaccination information](https://www.bag.admin.ch/en/vaccinations-and-prevention); it contains no patient data. The ticket is not proof of administration or payment.
5. **Quick question → Learning mode** explores the team's general and vaccine-specific source rules, grouped by safety, medical indication, canton and coverage.
6. **Next patient** clears patient state, hidden patient views, the receipt, question state and image object URLs. Pharmacy canton and interface language remain workspace settings. The existing inactivity timeout also covers form-only sessions.

English is the default. The existing English, German, French and Italian interfaces are now selected from a dropdown; new consultation copy is provided for all four.

## Scope and clinical boundaries

This remains a frontend prototype. Canton data comes from the team's bundled table. Medical and coverage results remain explicitly labelled demo examples. Real photos can be read using the loopback server and installed Ollama vision model. Pharmacy staff can confirm clear entries from the home page or open Review for uncertain entries. Manual entry remains available. Non-demo consultations cannot inherit the sample's positive medical outcome.

The neutral booklet illustration uses no Swiss cross or coat of arms, and UI confirmation labels no longer imitate rubber stamps. For a future commercial mark, the [Swiss IPI Swissness guidance](https://www.ige.ch/en/protecting-your-ip/indications-of-source/indications-of-source-basics/swissness) distinguishes the conditional use of the Swiss cross from the coat of arms reserved to public authorities. This is a design choice, not a legal clearance. The existing real-world canton artwork is unchanged.

## Pharmacy analytics

Open the pharmacy profile using its name or capsule icon. Pharmacy contact details, counts by vaccine and month, and stock plans are kept in this browser. Patient photos, notes and assessment details stay in the consultation session.

Analytics compares matching months year over year and shows the mix of recorded vaccinations. Enter a monthly total from pharmacy records, including an explicit zero when applicable. The stock planner uses previous months and the same month last year when records exist. Its target uses the higher of estimated demand and staff-confirmed follow-ups. The stock gap is that target less current stock, with a minimum of zero. Sample charts are fictional and stored separately from the pharmacy records.

## Validation

- `python -m pytest -q tests/test_rules.py tests/test_vaxverify_ui.py`
- `node --test tests/test_intake.cjs`
- Browser walkthrough: demo scan, forms-only intake, home outcome, ticket, learning mode, language selection, canton changes, next-patient purge.
- Responsive checks around 320, 375, 414, 768 and 1440 CSS px; no document horizontal overflow.
- The rendered ticket QR was decoded independently with ZXing and matched the FOPH URL.

`tests/test_edgecases_model.py` is a separate Ollama model evaluation script, not part of these deterministic frontend/rule checks. No new backend clinical rules or model evaluation claims are made.

## Screenshots

![START Pharma home](screenshots/emerald/01-home.jpg)

![Home assessment with receipt action](screenshots/emerald/02-home-result.jpg)

![Consultation ticket with QR](screenshots/emerald/03-receipt.jpg)
