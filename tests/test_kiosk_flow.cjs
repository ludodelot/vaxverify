// Run with node --test tests/test_kiosk_flow.cjs. The kiosk copy must cover every screen and every reason in 4 languages.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const copy = JSON.parse(fs.readFileSync(path.join(__dirname, "../static/vv/data/kiosk-copy.json"), "utf8"));
const langs = ["en", "de", "fr", "it"];
const shape = (value) => (value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])])) : Array.isArray(value) ? value.length : "text");

test("flow copy has the same keys in DE/FR/IT/EN and no empty text", () => {
  for (const lang of langs) {
    assert.deepEqual(shape(copy[lang].flow), shape(copy.en.flow), lang);
    const walk = (v) => (typeof v === "string" ? assert.ok(v.trim(), lang) : Object.values(v).forEach(walk));
    walk(copy[lang].flow);
  }
});

test("every reason the check endpoint can return has a plain-language text", () => {
  const { reason, topic } = copy.en.flow;
  const server = ["no_booklet", "booklet_unknown", "follow_up_only", "canton_confirm", "age_check", "under_16", "not_listed", "below_cantonal_age"];
  for (const code of server) assert.ok(reason[code], code);
  for (const key of ["immuno", "pregnant", "postexp", "allergy", "acute", "autoimmune", "wound", "basic_dt", "active_shingles"]) assert.ok(topic[key], key);
  assert.ok(reason.no_secure);
});

test("the landing states the purpose, three steps and the trust line", () => {
  for (const lang of langs) {
    const f = copy[lang].flow;
    assert.equal(f.steps.length, 3);
    assert.ok(f.landingTitle.length > 20 && f.trust.length > 20, lang);
  }
});

test("kiosk results use a compact grid that fits short landscape displays", () => {
  const css = fs.readFileSync(path.join(__dirname, "../static/vv/kiosk.css"), "utf8");
  assert.match(css, /\.kx-results\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /@media\s*\(min-aspect-ratio:\s*5\/4\)\s*and\s*\(min-width:\s*900px\)\s*and\s*\(max-height:\s*900px\)\s*\{[\s\S]*?\.kx-stage\[data-stage="result"\]\s+\.kx-results\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  assert.match(css, /\.kx-stage\[data-stage="result"\]\s+\.kx-sub,\s*\.kx-stage\[data-stage="result"\]\s+\.kx-reasons\s*\{\s*display:\s*none;/);
  assert.match(fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8"), /const shown = reasons\.slice\(0, 1\);/);
});

test("question screens show an accessible progress bar and a clear heading", () => {
  const css = fs.readFileSync(path.join(__dirname, "../static/vv/kiosk.css"), "utf8");
  const src = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  assert.match(css, /\.kx-stage\[data-stage="question"\] \.kx-progress\s*\{\s*height:\s*\.55rem/);
  assert.match(css, /\.kx-stage\[data-stage="question"\] \.kiosk-card\s*>\s*h1\s*\{[^}]*font-weight:\s*600/);
  assert.match(css, /\.kx-stage\[data-stage="question"\] \.kx-why::before\s*\{\s*content:\s*none/);
  assert.match(src, /role="progressbar" aria-valuemin="1" aria-valuemax=/);
});

test("kiosk Listen requests fixed cues and never derives speech from patient screen content", () => {
  const src = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  assert.match(src, /fetch\(`\/api\/kiosk\/audio\/\$\{encodeURIComponent\(languagePicker\.value\)\}\/\$\{cue\}`/);
  assert.match(src, /if \(stage === "welcome"\) return "start";/);
  assert.match(src, /if \(stage === "ticket"\) return "ticket";/);
  assert.match(src, /return "prepare";/);
  assert.match(src, /if \(\["result", "noticket", "lost", "error", "checking"\]\.includes\(stage\)\) return null;/);
  assert.match(src, /new SpeechSynthesisUtterance\(cueText\(cue\)\)/);
  assert.doesNotMatch(src, /querySelectorAll\("\[data-speak\]"\)/);
  assert.doesNotMatch(src, /VVX\?\.speak\?\.\(/);
});

test("the questions keep their order and keys (contract with app/kiosk.py)", () => {
  const src = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  const order = [...src.matchAll(/\["(allergy|acute)", intake/g)].map((m) => m[1]);
  assert.deepEqual(order, ["allergy", "acute"]);
  assert.match(src, /const safety = \["immuno", "pregnant"\];/);
  assert.match(src, /chosen\.some\(\(vaccine\) => vaccine !== "dt"\)\) safety\.push\("postexp"\)/);
  assert.match(src, /safety\.push\("basic_dt", "wound"\)/);
  assert.match(src, /const postExposureMatters = activeVaccines\(\)\.some\(\(vaccine\) => vaccine !== "dt"\) && answers\.postexp === "yes"/);
});

test("the kiosk collects a full date and hands it to the counter only in the private intake", () => {
  const kiosk = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  const queue = fs.readFileSync(path.join(__dirname, "../static/vv/features/queue.js"), "utf8");
  assert.match(kiosk, /type="date" min="1900-01-01" max="\$\{today\}"/);
  assert.match(kiosk, /birth: birthDate \?\? undefined/);
  assert.match(kiosk, /secure\(\) && \(birthDate !== null \|\| Object\.keys\(known\)\.length\)/);
  assert.match(kiosk, /body\.intake = \{ birth: birthDate, answers: known \}/);
  assert.match(kiosk, /JSON\.stringify\(\{ canton: out\.canton, mode: "kiosk", results:/);
  assert.match(queue, /S\.person\.birth = details\?\.birth \|\| ""/);
  assert.match(queue, /S\.kioskBirthYear = details\?\.birth_year \?\? null/);
  for (const lang of langs) assert.ok(copy[lang].flow.ageTitle && copy[lang].flow.ageHint, lang);
});

test("an insecure remote kiosk never sends the booklet answer to the check endpoint", () => {
  const kiosk = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  assert.match(kiosk, /has_booklet:\s*secure\(\)\s*&&\s*hasBooklet\s*\?\s*hasBooklet\s*===\s*"yes"\s*:\s*undefined/);
});
