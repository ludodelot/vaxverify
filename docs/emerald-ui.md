# START Pharmacy consultation workspace

Open the application at `/` to see the new default interface. The previous extraction interface remains available at `/legacy`. The consultation adds a shared kiosk queue.

The home page pairs patient details on the left with the booklet upload on the right. Deep forest glass surfaces, soft sage backgrounds and locally bundled IBM Plex Sans are shared across the workflow. START Pharmacy's canton selector lives in the workspace profile at the bottom left, starts in Zürich, and survives “Next patient” within the session. Changing it invalidates an existing assessment.

## Review the experience

1. Select **Run demo** to watch two fictional check-ins arrive from kiosks A and B alongside the booklet scan. **Skip animation** opens the same completed sample state. The interface observes the system’s reduced-motion setting. Sample entries still go through staff review.
2. Select requested vaccines and provide patient notes. Complete the existing safety questions plus the severe-reaction and acute-illness questions. Notes require an explicit review acknowledgement.
3. Select **Show status**. The outcome appears directly on the home page, with **View receipt** and **View full assessment**. Missing information and referral cases have their own outcomes. Editing assessed patient details invalidates the outcome.
4. **View receipt** opens a designed consultation ticket with the requested vaccines, requirement checklist, next steps, print controls and a QR. The QR is generated locally and opens [FOPH vaccination information](https://www.bag.admin.ch/en/vaccinations-and-prevention); it contains no patient data. The ticket is not proof of administration or payment.
5. Open **Learning** in the sidebar to explore the source rules. The chat bubble opens the consultation assistant. Its **Quick question** link opens the source-based question form.
6. **Next patient** clears patient state, hidden patient views, the receipt, question state and image object URLs. Pharmacy canton and interface language remain workspace settings. The existing inactivity timeout also covers form-only sessions.

English is the default. The existing English, German, French and Italian interfaces are now selected from a dropdown; new consultation copy is provided for all four.

## Scope and clinical boundaries

This remains a frontend prototype. Canton data comes from the team's bundled table. Medical and coverage results remain explicitly labelled demo examples. Real photos can be read using the loopback server and installed Ollama vision model. Pharmacy staff can confirm clear entries from the home page or open Review for uncertain entries. Enter a recorded vaccine product and date directly through **Enter booklet manually**. Add a dose number or lot when the booklet shows one. Non-demo consultations cannot inherit the sample's positive medical outcome.

The neutral booklet illustration uses no Swiss cross or coat of arms, and UI confirmation labels no longer imitate rubber stamps. For a future commercial mark, the [Swiss IPI Swissness guidance](https://www.ige.ch/en/protecting-your-ip/indications-of-source/indications-of-source-basics/swissness) distinguishes the conditional use of the Swiss cross from the coat of arms reserved to public authorities. This is a design choice, not a legal clearance. The existing real-world canton artwork is unchanged.

## Pharmacy analytics

Open **Settings** from the sidebar to edit the pharmacy profile and canton. Pharmacy contact details, counts by vaccine and month, and stock plans are kept in this browser. Patient photos, notes and assessment details stay in the consultation session.
Completed-check reporting stores only aggregate counts by vaccine and outcome in `data/analytics-summary.json`. Existing `data/analytics.csv` data is imported without modifying that archive; new reports do not append event-level rows.

Analytics compares matching months year over year and shows the mix of recorded vaccinations. Enter a monthly total from pharmacy records, including an explicit zero when applicable. The stock planner uses previous months and the same month last year when records exist. Its target uses the higher of estimated demand and staff-confirmed follow-ups. Add a stock buffer and subtract on-hand and incoming doses to estimate the stock gap. The three-month table helps compare vaccines. Enter expected follow-up doses as a monthly aggregate. The pilot card shows recent check-ins from A and B, median time to review and collection rate. Collection is an operational event. Staff record administration separately. Sample charts and check-ins use fictional data.

## Shared kiosk

Open `/kiosk?station=A` or `/kiosk?station=B` on each device. Both kiosks and the staff browser must use the same server. Pick vaccines and join the queue. The consultation home shows requested items, time since check-in and status. A staff member reviews the request, sets the collection status and can view or print its QR receipt. The QR carries the displayed queue number. The receipt includes no patient name or date of birth.

The queue is a single-process prototype held in memory. Tickets expire after 12 hours and clear on server restart. For a shared network, configure `BOOKLET_KIOSK_OPERATOR_KEY` for staff access and `BOOKLET_KIOSK_ALLOWED_IPS` with the fixed IP addresses or CIDR ranges of the kiosk devices. Ticket registration is limited to loopback by default; the allowlist is required for network kiosks. Serve over HTTPS with one FastAPI worker. Enter the operator key in the staff browser to unlock the queue and operational metrics. Keep kiosk access on the pharmacy network.

## Patient intake at the kiosk

Pick the requested vaccines, then use **Continue** to prepare the consultation. A patient can enter their date of birth and answer relevant questions using the visible **Yes**, **No**, and **Not sure** buttons. They bring the booklet to the counter for scanning. All information in this step is optional. **Join the queue** shows the ticket number. **Cancel** clears the draft.

In **Clients waiting**, choose **Review request**, then **Open consultation**. The intake opens with the requested vaccines, the patient’s answers. Take or upload the booklet photo at the counter. Select **Read booklet** at the counter to use the existing local OCR workflow. The pharmacist verifies the source before making a decision. Patients can report whether they have a prescription. The prescription panel separates the canton’s administration conditions from basic insurance coverage and links to the official sources.

On a shared network the intake requires HTTPS, and only an operator with the configured key can retrieve the details. The staff queue shows only whether the patient supplied details. The patient-facing ticket and analytics contain neither. The details are kept in memory and access expires after 30 minutes or when staff close the request as collected or referred. The ticket remains available for the existing collection workflow.

## Camera and kiosk audio

On the consultation page, **Take photo** opens the camera on localhost or HTTPS. Allow browser camera access, align the page, then capture, retake or use the photo. If the camera is unavailable, **Choose photo** opens the device picker. A photo goes through the existing local booklet flow after acceptance. Select **Read booklet** to start extraction.

The kiosk starts silent. **Listen** reads instructions in the selected language. It turns off on **Done**, after inactivity and on navigation away. The kiosk still shows the full instructions and works without audio.

To enable kiosk audio, set `ELEVENLABS_API_KEY` and `BOOKLET_KIOSK_VOICE_ID` on the server before starting FastAPI. For local demos, put these in the project `.env`; `run-demo.sh` safely imports only the three supported voice settings (`ELEVENLABS_API_KEY`, `BOOKLET_KIOSK_VOICE_ID`, and optional `BOOKLET_VOICE_ID`) without executing other file contents. Only fixed instruction phrases are sent to ElevenLabs. The service generates each language and screen clip on first use and reuses it in memory. The photo, chosen vaccines and queue number are never sent to the speech service. Learning-mode audio uses `/api/voice` and `BOOKLET_VOICE_ID` (falling back to the kiosk voice ID); it sends only exact, pre-approved phrases from the local catalog. Demo mode does not disable either voice endpoint. Without the relevant credentials, the browser uses its own speech voice.

## Software updates

The **Software update** card in **Settings** shows the installed and available versions. When there's an update, the consultation home displays **New update available**. **Run demo** includes a sample update. Real updates require a deployment service configured by the administrator.

Set `BOOKLET_UPDATE_SERVICE_URL` to the trusted service's HTTPS base URL and `BOOKLET_UPDATE_SERVICE_TOKEN` to its server credential. The service must return `{ "state": "available", "installed": "v1", "available": "v2" }` from `GET /status` and accept `POST /apply` with `{ "version": "v2" }`. Both use bearer authentication. The status can also be `current` or `installing`. The service verifies approved packages, drains active work before installing, handles restart and rollback, and treats repeated requests for the same version idempotently. The application refuses installation with waiting or approved requests and sends only the version to the service.

## Vaccine comparisons

Learning and the assistant display a short, alphabetical product comparison for tick-borne encephalitis and diphtheria/tetanus combinations. Every product row links to the published Swiss information. The comparison displays composition or strain only. Clinical suitability, stock, and payment are handled in the consultation.

## Validation

- `python -m pytest -q tests/test_rules.py tests/test_vaxverify_ui.py tests/test_kiosk.py`
- `node --test tests/test_intake.cjs`
- Browser walkthrough: demo scan, forms-only intake, home outcome, ticket, learning mode, language selection, canton changes, next-patient purge.
- Responsive checks around 320, 375, 414, 768 and 1440 CSS px; no document horizontal overflow.
- The rendered ticket QR was decoded independently with ZXing and matched the FOPH URL.

`tests/test_edgecases_model.py` is a separate Ollama model evaluation script, not part of these deterministic frontend/rule checks. No new backend clinical rules or model evaluation claims are made.

## Screenshots

![START Pharmacy home](screenshots/emerald/01-home.jpg)

![Home assessment with receipt action](screenshots/emerald/02-home-result.jpg)

![Consultation ticket with QR](screenshots/emerald/03-receipt.jpg)

## Learning mode: Dosi and voice

Learning mode (`#learning`) is a conversation with Dosi, a 3D mint capsule mascot in a pharmacist coat (`mascot.js`, `mascot.css`; one PNG per expression in `assets/mascot/`, cut from the design grid with `tools/cut_mascot.py`, on a stage coloured like the grid background so the baked floor shadow blends in). The fixed rule library stays on the right. Dosi has 11 states (idle, talking, thinking, listening, happy, celebrate, unsure, careful, oops, hello, sleeping); `prefers-reduced-motion` keeps only the pose change.

- Quiz (`learning-chat.js`): deterministic, no LLM. The correct answer is a rule of the chosen vaccine; distractors are real rules of the same layer from other vaccines. After each answer the rule, its verbatim quote and the source link are shown. Streak and score are kept in memory and in `localStorage` (`vv.learning.score.v1`).
- Free question: `POST /api/ask {question, canton: null}`; shows cited points, "not in the sources" and the refer-to-doctor notice, or a fallback pointing to the library when the model is unavailable.
- Languages: DE/FR/IT/EN, following the UI language. Rule texts stay in the language of the rule sheet.

### Voice

The speaker button is off by default (opt-in, `localStorage` key `vv.learning.voice.v1`).

- Sent to ElevenLabs via `POST /api/voice {text (1-700), lang}`: only exact generic learning-mode greetings, quiz questions and feedback from the local phrase catalog. Fixed kiosk instruction phrases use `/api/kiosk/audio`. Answers to typed questions use the browser's local speech and never go to ElevenLabs.
- Never sent: the question typed by the pharmacist, assistant answers to those questions, patient data, or booklet content. Demo mode does not disable the voice endpoints; approved phrases can still use ElevenLabs when the server credentials are configured.
- Server (`app/voice.py`): model `eleven_multilingual_v2`, mp3. Variables: `ELEVENLABS_API_KEY` and `BOOKLET_VOICE_ID` (falls back to `BOOKLET_KIOSK_VOICE_ID`). Without them the endpoint returns 503. In-memory LRU cache (64 entries, keyed by language and text, nothing on disk); after an ElevenLabs failure it answers 503 for 30 s; the text is never logged.
- Fallback: on 503 or any error the browser uses `speechSynthesis` with a voice of the UI language (and skips `/api/voice` for 30 s).
