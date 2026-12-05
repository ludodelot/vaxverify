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

test("the questions keep their order and keys (contract with app/kiosk.py)", () => {
  const src = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  const order = [...src.matchAll(/\["(allergy|acute)", intake/g)].map((m) => m[1]);
  assert.deepEqual(order, ["allergy", "acute"]);
  assert.match(src, /const safety = \["immuno", "pregnant"\];/);
  assert.match(src, /chosen\.some\(\(vaccine\) => vaccine !== "dt"\)\) safety\.push\("postexp"\)/);
  assert.match(src, /safety\.push\("basic_dt", "wound"\)/);
  assert.match(src, /const postExposureMatters = activeVaccines\(\)\.some\(\(vaccine\) => vaccine !== "dt"\) && answers\.postexp === "yes"/);
});

test("a secure kiosk handover preserves year-only birth details for counter confirmation", () => {
  const kiosk = fs.readFileSync(path.join(__dirname, "../static/vv/features/kiosk.js"), "utf8");
  const queue = fs.readFileSync(path.join(__dirname, "../static/vv/features/queue.js"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "../static/vv/app.js"), "utf8");
  assert.match(kiosk, /secure\(\) && \(birthYear !== null \|\| Object\.keys\(known\)\.length\)/);
  assert.match(kiosk, /birth_year: birthYear, answers: known/);
  assert.match(queue, /S\.kioskBirthYear = details\?\.birth_year \?\? null/);
  assert.match(app, /kiosk_birth_year_only/);

  const window = { I18N: Object.fromEntries(langs.map((lang) => [lang, {}])) };
  const vm = require("node:vm");
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/i18n-x.js"), "utf8"), { window });
  for (const lang of langs) assert.ok(window.I18N[lang].kiosk_birth_year_only.includes("{year}"), lang);
});
