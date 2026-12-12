<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/readme/cover.png">
    <img src="docs/readme/cover.gif" alt="Vax Verify. A vaccination booklet is scanned and a row is highlighted for review." width="960">
  </picture>
</p>

# Vax Verify

<p>
  <a href="#award"><img alt="Winner: Best Project built with ElevenLabs, START Hack League Zürich 2026" src="https://img.shields.io/badge/%F0%9F%8F%86%20Winner-Best%20Project%20built%20with%20ElevenLabs-D4A017?style=for-the-badge"></a>
</p>
<p>
  <img alt="Runs fully local" src="https://img.shields.io/badge/runs-100%25%20local-14A39A?style=flat-square">
  <img alt="No patient data stored" src="https://img.shields.io/badge/patient%20data-never%20stored-0F1E3D?style=flat-square">
  <img alt="Languages" src="https://img.shields.io/badge/languages-DE%20%C2%B7%20FR%20%C2%B7%20IT%20%C2%B7%20EN-C8642C?style=flat-square">
  <img alt="Cantons" src="https://img.shields.io/badge/cantons-26-454A54?style=flat-square">
  <img alt="Tests" src="https://img.shields.io/badge/tests-584%20python%20%C2%B7%2024%20js-1B6E37?style=flat-square">
  <a href="https://github.com/ludodelot/vaxverify/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/ludodelot/vaxverify/ci.yml?branch=main&style=flat-square&label=CI"></a>
</p>
<p>
  <img alt="Python" src="https://img.shields.io/badge/Python%203.12-FastAPI-3776AB?style=flat-square&logo=python&logoColor=white">
  <img alt="Java" src="https://img.shields.io/badge/Java%2021-Spring%20Boot-6DB33F?style=flat-square&logo=springboot&logoColor=white">
  <img alt="Ollama" src="https://img.shields.io/badge/Ollama-Gemma%204%20vision-000000?style=flat-square&logo=ollama&logoColor=white">
  <img alt="ChromaDB" src="https://img.shields.io/badge/RAG-ChromaDB%20%C2%B7%20BGE--M3-FF6F61?style=flat-square">
  <img alt="JavaScript" src="https://img.shields.io/badge/UI-vanilla%20JS-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
</p>

### From a handwritten vaccination booklet to a pharmacy decision you can trace to the page.

Vax Verify reads a paper vaccination booklet with a vision model that runs on the pharmacy laptop. Coded rules then tell the pharmacist what is due, whether the pharmacy may give it in that canton and whether basic insurance pays. Every answer names its rule, document and page. No patient data leaves the device or is stored.

A Swiss pharmacy consultation prototype built for the **GSK case** at **START Hack League Zürich 2026**, an event by **START Global** in partnership with **ETH Entrepreneur Club**. [Official event · 4–6 December 2026](https://app.hackleague.org/events/start-hack-league-zurich-2026)

<p align="center">
  <a href="https://ludodelot.github.io/vaxverify/pitch/slides/"><b>▶ Pitch deck</b></a> ·
  <a href="https://youtu.be/4nDIK0jP5FQ"><b>Film (2:46)</b></a> ·
  <a href="docs/readme/jury-walkthrough.mp4"><b>45-second demo</b></a> ·
  <a href="#run-the-demo"><b>Run it locally</b></a> ·
  <a href="#team-who-built-what"><b>Who built what</b></a>
</p>

<a id="award"></a>

<img src="docs/readme/glance.svg" alt="Winner: Best Project built with ElevenLabs, START Hack League Zürich 2026. 40 hours from first to last commit, 4 people, 122 merged pull requests, 230 commits, 608 tests in CI, 8 vaccines, 26 cantons, 4 languages." width="960">

> [!TIP]
> 🏆 **Best Project built with ElevenLabs.** Each of the four team members received three months of the ElevenLabs Scale tier: 21.6 million credits and about $3,588 of value for the team. ElevenLabs gives Vax Verify its voice: Dosi's 217 recorded clips, read-aloud at the kiosk in four languages and the film's voice-over. Inside the app, voice uses only fixed, approved phrases, never patient data.

> [!NOTE]
> **63 % of people in Switzerland find it difficult to judge whether vaccination information can be trusted** ([Federal Office of Public Health, vaccination literacy study 2024](https://www.bag.admin.ch/de/studie-zur-impfkompetenz-der-bevoelkerung), 2,058 respondents). At the pharmacy counter the answer starts with a booklet full of handwriting, and the rules behind it change with age, vaccine and canton.

## See it in 45 seconds

[**Watch the 45-second jury video**](docs/readme/jury-walkthrough.mp4) · [Full pitch film on YouTube](https://youtu.be/4nDIK0jP5FQ)

The short cut combines prototype screens with concept footage. It uses fictional data and has on-screen English captions.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/emerald/02-home-result.jpg">
  <img src="docs/readme/consultation.gif" alt="Three screenshots from the demo showing flagged booklet entries, the pharmacy assessment, and the printable consultation summary." width="960">
</picture>

[Review screen](docs/screenshots/emerald/04-review.jpg) · [Assessment](docs/screenshots/emerald/02-home-result.jpg) · [Patient summary](docs/screenshots/emerald/03-receipt.jpg)

## The problem

A vaccination booklet tells the pharmacist what someone received. A consultation also needs to establish what may be due, what the pharmacy may administer in its canton, and whether basic insurance covers it. Today that means reading handwriting, cross-checking the Swiss vaccination schedule, a cantonal table and insurance rules, and explaining the result to the patient in their language.

Vax Verify puts the booklet, the staff review and the sources in one workspace:

- **Booklet scanning with pharmacist review.** A camera photo or upload becomes editable rows. When a field is uncertain, the pharmacist checks the original, corrects it or enters it by hand.
- **Explainable assessments.** Medical status, pharmacy scope by canton and basic insurance coverage appear as separate layers, each linked to its source.
- **Kiosk-to-counter handoff.** Patients choose vaccines and answer intake questions at a kiosk. Staff pick the request from a shared queue and continue at the counter.
- **Patient summary and learning mode.** A printable summary for the patient, and source-linked quizzes with Dosi, the guide character. The receipt QR opens public vaccination information and carries no patient data.
- **Four languages.** English, German, French and Italian, with read-aloud.

## What GSK asked for

From the GSK case presentation (slides 12–14) and the data-pack README.

| GSK asked for | In Vax Verify | Status |
| --- | --- | --- |
| Scan a booklet; say so when an entry can’t be read | Local reader with a confidence per row; unsure rows are flagged for staff | Built |
| Status for the 8 mandatory vaccines | Safety, medical, cantonal and insurance layers for each vaccine | Built |
| Counter questions | Kiosk intake before the counter; assistant answers from numbered sources | Built |
| Plain-language explanation for the patient | DE, FR, IT, EN, read aloud, printed summary | Built |
| Exact sources | Every result names its rule ID, document and page | Built |
| Canton and schedule rules explicit, not left to the model | Deterministic decision engine with rule IDs | Built |
| Change one fact, switch to French | What-if shows only what changes; same decision in every language | Built |
| 26 cantons | All 26 covered; 6 rely on the pharmaSuisse overview only and are shown as “confirm” | Partly |
| Test results | Reader tested on the five data-pack booklets; assistant on 20 questions ([Validation](#validation)) | Tested |

## Engineering highlights

| Hard problem | What we did | Evidence |
| --- | --- | --- |
| **A language model must not make medical decisions** | The model only reads booklets and words answers. A deterministic engine with 65 rule IDs decides, and every rule maps to a document and page. | [`app/tree.py`](app/tree.py) · [`rules.json`](data/decision_tree/rules.json) · [Decision API](docs/decision-api.md) |
| **Handwritten dates are often incomplete** | Each date carries its precision (day, month, year). A year-only date becomes a range, and a range that crosses a due date asks for confirmation. | [Worked example](#worked-example) · TBE, dT and pneumococcal regression tests |
| **A misread row that looks sure is the dangerous one** | Per-row confidence flags, filters for printed headings and empty rows, glare detection, and a pharmacist confirms every row. We measure *silent errors* and publish the one that remains. | [Stress tests](#stress-tests) · [regression tests](tests/test_booklet_spicher_regressions.py) |
| **Assistants invent quotes** | Answers to free questions cite numbered passages. Each quote is checked word for word against the source, and non-matching quotes are hidden. | 32 quotes verified, 5 hidden in the [20-question test](eval/results/results_20261205_1703.csv) |
| **Patient data must stay in the pharmacy** | Vision, search and answers run on local Ollama models. A startup check refuses a non-local Ollama host. Optional voice sends only fixed, approved phrases. | [`model/local_only.py`](model/local_only.py) · [data handling](docs/emerald-ui.md) |
| **26 cantons, uneven sources** | A cantonal layer per vaccine. Six cantons rely only on the pharmaSuisse overview and are shown as `CONFIRM` instead of a guess. | [Source conflicts](docs/source-conflicts.md) |

## How it works

<img src="docs/readme/pipeline.svg" alt="Five steps on the pharmacy laptop: photo, local reader, staff review, coded rules, patient summary. Nothing leaves the device." width="960">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/readme/workflow.png">
  <img src="docs/readme/workflow.gif" alt="Four steps in order: capture the booklet, review the rows, assess with coded rules, and explain with sources." width="960">
</picture>

| Stage | What happens |
| --- | --- |
| **Capture** | At the counter, take or upload a booklet photo. A [Java reader](backend/) calls local Ollama with `gemma4:26b-a4b` (`gemma4:12b` as the lighter fallback). [Normalization](app/vaccines.py) maps product names and abbreviations to antigens, and [extraction checks](app/extract.py) flag uncertain fields. |
| **Review** | Pharmacy staff check the extracted rows against the original booklet. They can correct dates and products or enter entries manually. |
| **Assess** | The [decision engine](app/tree.py) evaluates safety gates, medical status, cantonal scope, and coverage using coded rules. Missing facts can prompt a follow-up question or referral. The [legacy evaluator](app/rules.py) is available through `/legacy`. |
| **Explain** | The workspace surfaces next steps and links to supporting sources. Dosi’s learning mode teaches the rules through quizzes and source excerpts. The consultation receipt QR opens public vaccination information. |

### Architecture

```mermaid
flowchart LR
  subgraph Device["Pharmacy laptop (nothing leaves)"]
    UI["Workspace and kiosk<br/>static/vv"] --> API["FastAPI<br/>app/main.py"]
    API --> JR["Java reader<br/>Spring Boot :8080"]
    JR --> OL[("Ollama<br/>gemma4 vision")]
    API --> DE["Decision engine<br/>rules.json + cantons"]
    API --> RAG["Source search<br/>ChromaDB + BGE-M3"]
    RAG --> OL
  end
  API -. "fixed approved phrases only" .-> EL["ElevenLabs voice (optional)"]
```

### Four layers, one outcome per vaccine

<img src="docs/readme/layers.svg" alt="Safety, medical, cantonal and insurance layers combine into one outcome per vaccine: GO, ASK, CONFIRM or REFER." width="960">

The current workspace is a **hackathon prototype**. It labels sample medical and coverage outcomes as demo examples, and pharmacy staff verify the applicable source before making a decision. Booklet photos go to local services. The shared queue is held in memory, and completed-check analytics store aggregate counts. Optional ElevenLabs audio uses fixed, approved phrases. [Workspace and data handling](docs/emerald-ui.md)

## Team: who built what

Four people over one weekend at START Hack League Zürich 2026, ordered by merged pull requests.


<img src="docs/readme/team.svg" alt="Merged pull requests: Ludovic Delot 101, Alberto Sanino 17, Artem Galushkin 2, Harismitha Gogikar 2. Commits per hour across the weekend, stacked by person." width="960">

| Person | What they built | What they used |
| --- | --- | --- |
| <a href="https://github.com/ludodelot"><img src="https://github.com/ludodelot.png?size=96" width="48" alt=""></a><br>**[Ludovic Delot](https://github.com/ludodelot)**<br>101 PRs · 140 commits | The pharmacy workspace, kiosk and learning mode ([`static/vv/`](static/vv/)). The decision engine ([`app/tree.py`](app/tree.py)) with its imprecise-date, pneumococcal and booster rules. The kiosk-to-counter queue and FastAPI endpoints. Reader hardening: glare detection, HEIC and WebP uploads, stress tests and the model benchmark. Accessibility and localisation of the staff interface. Design system ([`docs/design/`](docs/design/)), pitch deck, 2:46 film ([`pitch/`](pitch/)) and this README. | JavaScript, HTML, CSS · Python, FastAPI, pytest · Ollama with Gemma 4 · ElevenLabs · ffmpeg, Playwright · GitHub Actions and Pages |
| <a href="https://github.com/Shanboato"><img src="https://github.com/Shanboato.png?size=96" width="48" alt=""></a><br>**[Alberto Sanino](https://github.com/Shanboato)**<br>17 PRs · 27 commits | Started the repository and the first FastAPI service ([`app/main.py`](app/main.py), [`app/vaccines.py`](app/vaccines.py), [`app/extract.py`](app/extract.py)). The 8-vaccine decision tree and its machine-readable rules ([`data/decision_tree/`](data/decision_tree/), [`docs/decision-tree.md`](docs/decision-tree.md)), the rule sheet, brand list and patient texts in DE, FR, IT and EN. Live camera auto-scan with a guide frame and server-side straightening. Dosi's offline voice pack (217 clips) and answer-language handling. Pharmacist-facing result actions, kiosk dialogs and the repository tidy-up. | Python, FastAPI · JSON rules, CSV · JavaScript · ElevenLabs |
| <a href="https://github.com/artem10halushkin-ops"><img src="https://github.com/artem10halushkin-ops.png?size=96" width="48" alt=""></a><br>**[Artem Galushkin](https://github.com/artem10halushkin-ops)**<br>2 PRs · 61 commits | The Java booklet reader ([`backend/`](backend/)): Spring Boot service, parallel page reads, HEIC uploads and dates with month names from locale data. The source index and question assistant ([`model/rag.py`](model/rag.py), [`model/step1.py`](model/step1.py)) behind `/api/ask` and the floating chat, plus its 20-question evaluation. | Java 21, Spring Boot, Maven · Ollama · Python · ChromaDB, BGE-M3, PyMuPDF |
| <a href="https://github.com/missharismitha"><img src="https://github.com/missharismitha.png?size=96" width="48" alt=""></a><br>**[Harismitha Gogikar](https://github.com/missharismitha)**<br>2 PRs · 2 commits | The narrated pitch film inside the workspace. The local-only check that keeps the Ollama host on the device ([`model/local_only.py`](model/local_only.py)). | HTML, JavaScript · Python, pytest |

<sub>Pull requests come from the team's working repository: 122 merged, with their numbers kept in the commit messages, each counted for the author of the commits inside it. Artem merged most of his work straight from his branches, so his commit count says more than his PR count. The full history is preserved here; `git log --author="<name>"` shows each person's work.</sub>

<sub>The charts in this README are generated from the git history by [`tools/build_readme_charts.py`](tools/build_readme_charts.py).</sub>

## Validation

These checks cover prototype behavior with fixtures, plus one small assistant test. They are a direction, not a benchmark. Reader accuracy requires hand-checked scans and a recorded model version.

| Check | Result | Reproduce |
| --- | --- | --- |
| Decision rules and kiosk behavior | 59 tests passed | `BOOKLET_MOCK=1 .venv/bin/python -m pytest -q tests/test_tree.py tests/test_kiosk.py` |
| Worked example through the decision API | All three responses matched the table above | [Run the three API checks](#reproduce-the-results) |
| Booklet photo checks | Six passed and one failed. A synthetic glare spot covering 1% of the photo was accepted. | `BOOKLET_MOCK=1 .venv/bin/python -m pytest -q tests/test_booklet_scan_api.py` |
| Counter assistant, 20 test questions (facts, FR, IT, EN, Swiss German, false premise, not in the documents, medical advice, prompt injection) | 12 correct, 4 partly right, 4 missed. 32 quotes verified word for word; 5 non-matching quotes hidden. Median 26 s per answer. One run on 5 December 2026 with `gemma4:12b`, graded by the team. | `tests/test_edgecases_model.py` · [results](eval/results/results_20261205_1703.csv) |
| Booklet reader on the hardest sample, a Swiss tri-fold with 15 handwritten rows (6 Dec 2026) | `gemma4:26b-a4b` read all 15 dates in 3 of 3 runs, 14 of 15 vaccines, 29–56 s. `gemma4:12b` read 9 of 15 dates. See the chart and [stress tests](#stress-tests) below. | [Evaluation harness](tools/eval_booklets.py) |
| Booklet reader on the five data-pack booklets | 68 rows checked by hand: vaccine 93 %, date 93 %, batch 90 %; 2 rows missed, one a blurred entry flagged instead of guessed; about 25 s per photo. Measured with `gemma4:26b-a4b` (the demo defaults to `gemma4:12b`). | [Evaluation harness](tools/eval_booklets.py), booklets kept outside the repo |

<img src="docs/readme/reader-benchmark.svg" alt="Dates read correctly out of 15: gemma4 12B 9, qwen3-vl 8B 12, gemma4 26B-A4B 15." width="960">

### Stress tests

We photographed the same booklet badly on purpose: rotated, tilted, dark, bright, blurred, shrunk, compressed, cropped, and three images with no booklet at all. Single runs on 6 Dec 2026 with `gemma4:26b-a4b`, unless noted. **Dates** and **vaccines** count correct rows out of 15. A *silent error* is a wrong row that looks sure and carries no flag for staff.

| Photo | Dates | Vaccines | Result |
| --- | --- | --- | --- |
| Original, 3 runs | 15 / 15 | 14 / 15 | No silent errors |
| Dark (×0.45) · very bright (×1.7) · low contrast | 14–15 / 15 | 13–14 / 15 | No silent errors |
| Rotated 90° | 15 / 15 | 6 / 15 | Misread rows flagged for staff |
| Rotated 180° | 14 / 15 | 9 / 15 | No silent errors |
| Tilted 7° and 15° | 14 / 15 | 9 / 15 | Extra empty rows appeared. A filter now drops them (not re-measured) |
| Blur (radius 2) | 13 / 15 | 3 / 15 | Misread rows flagged for staff |
| Blur (radius 4), photo shrunk to 1000 px | n/a | n/a | Clear error, nothing invented |
| Cover page, black frame, blank paper | 0 rows | 0 rows | Nothing invented, answered in about 5 s |

The tests found two real faults, both fixed: a printed page heading could be read as a vaccine, and the live reader had its own copy of the checks. The suite now has [regression tests](tests/test_booklet_spicher_regressions.py). One silent error remains in a single crop: a date read as 1960 instead of 1961, which no text rule can catch. Staff review is what stops it.

## Worked example

A fictional patient in Zürich brings a booklet with three tick-borne encephalitis (TBE) doses. The last extracted date has year-only precision. At the fixed assessment date of **1 June 2026**, its missing month and day can change the result.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/readme/decision-timeline.png">
  <img src="docs/readme/decision-timeline.gif" alt="Fictional TBE example. A year-only entry gives a possible booster window across 2026. The verified date fixes the due date at 1 February, before the 1 June assessment." width="960">
</picture>

| At the counter | What the prototype returns |
| --- | --- |
| The last dose is recorded as **2016**, with year-only precision. | `CONFIRM` · Check the exact date before settling the booster timing. |
| The pharmacist checks the original and records **1 February 2016**. | `GO` · The medical layer reports `due_now`, with a calculated due date of **1 February 2026** in this fixture. |

The response cites **TBE-04**, mapped in the bundled rules to document **D01, page 22**. The engine uses the recorded date to apply the rule. [Rule definition](data/decision_tree/rules.json#L100) · [Decision API](docs/decision-api.md)

### Reproduce the results

These examples use fictional records and a fixed date. They exercise the decision API independently of the booklet reader.

| Scenario | Expected API result |
| --- | --- |
| Year-only date falls inside the uncertain booster window. | `CONFIRM` with `tbe_booster_date_imprecise`. |
| Staff verify the full date and the safety answers are complete. | `GO` with `booster_10y`. |
| The date is verified and the severe allergy answer is missing. | `ASK` with `severe_vaccine_allergy` in the follow-up list. |

<details>
<summary>Run the three API checks locally</summary>

After installing the demo dependencies, run this from the repository root.

```bash
BOOKLET_MOCK=1 .venv/bin/python - <<'PYTHON'
from copy import deepcopy
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
case = {
    "ref_date": "2026-06-01",
    "person": {
        "birth_date": "1992-01-01", "canton": "ZH", "tick_exposure": True,
        **dict.fromkeys(("pregnant", "immunodeficiency", "autoimmune", "fever_today",
                         "severe_vaccine_allergy", "case_contact", "wound_today"), False),
    },
    "entries": [
        {"date": day, "date_precision": precision, "antigens": ["tbe"],
         "product_name": "Encepur N", "documented": True}
        for day, precision in [("2015-01-01", "day"), ("2015-02-01", "day"), ("2016-01-01", "year")]
    ],
}
for label in ("Year only", "Exact date", "Missing safety answer"):
    payload = deepcopy(case)
    if label != "Year only":
        payload["entries"][-1].update(date="2016-02-01", date_precision="day")
    if label == "Missing safety answer":
        del payload["person"]["severe_vaccine_allergy"]
    response = client.post("/api/decision", json=payload)
    response.raise_for_status()
    result = next(row for row in response.json()["results"] if row["vaccine"] == "tbe")
    print(label, result["outcome"], result["reason"], result["ask"], result["layers"]["medical"], result["rules"])
PYTHON
```

</details>

## Run the demo

From the repository root, with [uv](https://docs.astral.sh/uv/getting-started/installation/) installed:

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
BOOKLET_MOCK=1 .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8791
```

> [!IMPORTANT]
> `BOOKLET_MOCK=1` is **sample mode**. It replays pre-recorded readings and only knows the images in [`samples/`](samples/). Any other booklet photo returns a 404 ("Demo mode only knows the sample images"). To read **new** booklets, run the [full local stack](#tech-stack) with `./run-demo.sh` instead.

<details>
<summary>My booklet photo is not read</summary>

1. Check [`/api/health`](http://127.0.0.1:8791/api/health). `"mock": true` means sample mode is on. Restart without `BOOKLET_MOCK`.
2. The Java reader must answer on port 8080. `./run-demo.sh` starts it and stops with a clear message if it cannot.
3. Free about 20 GB of memory for the default reader, or switch to the lighter one: `BOOKLET_JAVA_MODEL=gemma4:12b ./run-demo.sh`.
4. Take the photo upright, in good light, with the booklet filling most of the frame. See [known limits](#known-limits).

</details>

Open [the pharmacy workspace](http://127.0.0.1:8791/) and follow the tour below. Visit **Learning** to explore the rules with Dosi.

### 60-second jury tour

With the [demo running](#run-the-demo), open the [pharmacy workspace](http://127.0.0.1:8791/).

| Time | What to try | What to look for |
| --- | --- | --- |
| 0–15 sec | Select **Run demo**. Use **Skip animation** to jump to the sample state. | Fictional kiosk requests and a sample booklet reach the counter. |
| 15–40 sec | Open the booklet review and check a flagged entry against the image. | The extracted fields are editable and staff confirm the record. |
| 40–60 sec | Complete the sample intake, select **Show status**, then open **View full assessment** or **View receipt**. | The assessment shows its decision layers and the receipt gives the patient a summary. |

[Watch the walkthrough](#see-it-in-45-seconds)

<details>
<summary>Try kiosk A and B</summary>

Open [kiosk A](http://127.0.0.1:8791/kiosk?station=A) and [kiosk B](http://127.0.0.1:8791/kiosk?station=B) in separate tabs. Choose a vaccine and join the queue. Return to **Clients waiting** in the pharmacy workspace to open the request. Use fictional data when trying the prototype.

</details>

## Tech stack

| Layer | Technology | Role |
| --- | --- | --- |
| Web workspace | HTML, CSS, vanilla JavaScript | [Pharmacy workspace, kiosk, and learning mode](static/vv/) |
| Application API | Python 3.12, FastAPI, Uvicorn | [Consultation endpoints and local service orchestration](app/main.py) |
| Booklet reader | Java 21, Spring Boot, Ollama, Gemma 4 26B-A4B (12B fallback) | [Local vision extraction of structured entries from booklet photos](backend/) |
| Decision engine | Python, JSON rules, cantonal data | [Deterministic evaluation with traceable rule IDs](docs/decision-tree.md) |
| Source search | ChromaDB, Ollama, BGE-M3, PyMuPDF | [Index and retrieve passages from the official documents provided for the case](model/rag.py) |

<details>
<summary>Run the full local stack with real photo extraction</summary>

Install [uv](https://docs.astral.sh/uv/getting-started/installation/), [Ollama](https://ollama.com/download), and JDK 21. Start Ollama and point `JAVA_HOME` at the JDK. For source search, copy the official PDFs from the GSK data pack (`01_Official_documents/*.pdf`) into `model/data/`. The launcher tells you if they are missing, and the folder is git-ignored.

```bash
ollama pull gemma4:26b-a4b   # booklet reader, about 20 GB in memory
ollama pull gemma4:12b       # free questions, and a lighter reader fallback
ollama pull bge-m3
(cd backend && ./mvnw -q package -DskipTests)
./run-demo.sh
```

The launcher starts the Java reader on port 8080 and the workspace on port 8791. It warms the models and builds the source index if it is missing, incomplete, or cannot be queried. Open [the workspace](http://127.0.0.1:8791/) or check [API health](http://127.0.0.1:8791/api/health). Press Ctrl+C to stop the services started by the launcher.

</details>

<details>
<summary>Technical references and checks</summary>

- [Consultation interface and kiosk configuration](docs/emerald-ui.md)
- [Decision API](docs/decision-api.md) and [rule design](docs/decision-tree.md)
- [Source conflicts and review notes](docs/source-conflicts.md)
- [Fictional booklet samples](samples/booklets/README.md) and [reader evaluation harness](tools/eval_booklets.py)

```bash
.venv/bin/python -m pytest -q
for test in tests/*.cjs; do node "$test"; done
```

The JavaScript checks can regenerate `static/vv/data/team-data.js`. Reader accuracy depends on the tested model and dataset. Use the evaluation harness with hand-checked scans to measure the current model.

</details>

## Pitch materials

### Open the pitch deck

**In your browser:** [**https://ludodelot.github.io/vaxverify/pitch/slides/**](https://ludodelot.github.io/vaxverify/pitch/slides/)

Press **Space** to play the film (sound on), use **←** and **→** to move between slides, **F** for full screen and **A** for the jury appendix.

**From a local copy** (no server or install needed, works offline):

```sh
git clone https://github.com/ludodelot/vaxverify.git
open vaxverify/pitch/slides/index.html        # macOS; on Windows: start, on Linux: xdg-open
```

| Material | What it is |
| --- | --- |
| [Slide deck](https://ludodelot.github.io/vaxverify/pitch/slides/) | Seven HTML slides with the film inside, plus an appendix for the jury: what GSK asked for, sources, patient data, architecture, ElevenLabs, accuracy, roadmap 2027 and the hackathon timeline. [Source](pitch/slides/index.html) |
| Pitch film: [YouTube](https://youtu.be/4nDIK0jP5FQ) · [MP4](pitch/film/vax-verify-film.mp4) | 2:46 product film with voice-over, music and [subtitles](pitch/film/vax-verify-film.srt). Anna, 69, from kiosk to printed summary. |
| [Q&A notes](pitch/slides/jury-questions.md) | Short answers to the questions we expect from the jury. |

## Known limits

- **Memory.** The default reader needs about 20 GB free. On a busy laptop it can stall. `run-demo.sh` warns below 32 GB, and `BOOKLET_JAVA_MODEL=gemma4:12b` switches to the lighter model.
- **Photo quality.** Upright, well lit and sharp photos read well. A strongly blurred or very small photo returns an error instead of guessing. A sideways photo is read but most rows are flagged.
- **Handwriting.** A misread digit in a date can look sure. The pharmacist confirms every row against the original before anything is assessed.
- **One booklet, many models.** Results above come from one hard sample and one machine. They are a direction, not a benchmark.

<details>
<summary><b>Repository map</b></summary>

| Folder | What is inside |
| --- | --- |
| [`app/`](app/) | Python FastAPI service: decision engine (`tree.py`), booklet extraction checks, kiosk, voice and analytics endpoints |
| [`static/vv/`](static/vv/) | The pharmacy workspace, kiosk and learning mode (HTML, CSS, JavaScript) |
| [`backend/`](backend/) | Java 21 Spring Boot booklet reader that calls the local vision model |
| [`model/`](model/) | Cantonal rules, coverage, source index (RAG) and the free-question assistant |
| [`data/decision_tree/`](data/decision_tree/) | Rules and cantonal conditions used by the decision engine |
| [`data/rule-sheet/`](data/rule-sheet/) | Rule sheet with verbatim source quotes, vaccine brands and patient texts |
| [`data/gsk-pack/`](data/gsk-pack/) | Official documents from the GSK case data pack (README, cantonal table, sources metadata, case presentation) |
| [`samples/`](samples/) | Fictional booklets and expected readings for testing |
| [`tests/`](tests/) | Python and JavaScript tests, run in CI |
| [`tools/`](tools/) | Evaluation, data build and voice scripts |
| [`eval/results/`](eval/results/) | Saved evaluation reports |
| [`docs/`](docs/) | API and rule design notes, project summary, screenshots and README media |
| [`docs/design/`](docs/design/) | UX exploration, prototype, design system and assets |
| [`pitch/slides/`](pitch/slides/) | Final slide deck used on stage, with the jury Q&A notes |
| [`pitch/film/`](pitch/film/) | The pitch film (MP4) and its subtitles |
| [`pitch/deck/`](pitch/deck/) | Earlier seven-slide HTML deck |
| [`pitch/prep/`](pitch/prep/), [`pitch/video/`](pitch/video/) | Working material behind the deck and the film: claims, storyboard, film engine, captures |

</details>

## Acknowledgements

Thanks to **GSK** for the case and its data pack, to **ElevenLabs** for the Best Project award, and to **START Global** and the **ETH Entrepreneur Club** for organising START Hack League Zürich 2026. The booklets, patients and records in this repository are fictional.
