# Why Dosi is here

## Pitch line

**“That’s why Dosi is here.”** Dosi is the friendly guide through a high-stakes, source-heavy pharmacy conversation. The character can connect two needs without becoming the decision-maker.

## For the patient / client

- Prepare the conversation at the kiosk: choose the language, select the vaccination topic, answer relevant optional questions and join the pharmacy queue.
- See a short explanation and next step in a chosen language through the patient view; read it aloud when useful.
- Leave with a clear understanding of what the pharmacist confirmed, what is still missing and what happens next.

## For the pharmacist

- Ask a quick question and surface the relevant canton or rule-pack information.
- See the source quote and source document behind the answer.
- Follow the booklet row, confirmed facts, applied rule and next question in one consultation workflow.
- Keep the final confirmation and decision with the pharmacist or doctor.

## What exists today vs the story we are telling

| Piece | Current repository evidence | Pitch boundary |
|---|---|---|
| Dosi character | The mascot appears on the pharmacist assistant launcher and assistant header; learning-mode states exist. | Do not say the mascot itself makes a medical decision. |
| Pharmacist question flow | The quick-question UI parses canton, age, vaccine and topic; answers draw from the team rule/canton data and display source quotes. A deeper assistant call is optional. | Present it as source-finding support, not a diagnostic or autonomous clinical agent. |
| Kiosk check-in | A separate kiosk flow collects requested topics, language, optional date/answers, and hands a queue request to staff. | The current kiosk page does not load the Dosi mascot. Treat one seamless Dosi-in-kiosk experience as a design direction unless the team verifies a newer integrated build. |
| Patient explanation | A separate patient view provides a short status and explanation, language choice, read-aloud, referral/handoff text. | Example statuses may be demo values; call them illustrative unless verified in the final build. |

The slide intentionally tells a coherent product story while presenter notes preserve this implementation boundary. Before presenting, check whether the current branch has integrated Dosi into the kiosk or patient view; update the line if it has.
