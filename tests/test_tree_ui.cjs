// features/tree.js: every reason code has a text, and without an API answer nothing is cleared to vaccinate.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");
const js = fs.readFileSync("static/vv/features/tree.js", "utf8");
const py = fs.readFileSync("app/tree.py", "utf8");

function load() {
  const S = { lang: "en", person: { birth: "1950-01-01", ref: "2026-12-05" }, entries: [], safety: {}, facts: {} };
  const demo = (v) => ({ v, verdict: "due", med: "booster_due", safety: { k: "ok" }, canton: { k: "allowed" }, okp: { k: "covered" } });
  const window = { VV: { S, ageOn: () => 76 }, VVX: { layers: demo, VACCINES: ["influenza", "dt"] } };
  vm.runInNewContext(js, { window, document: { addEventListener() {} } });
  return window.VVX;
}

test("every reason code of the engine has a text", () => {
  const codes = new Set([...py.matchAll(/Medical\("[a-z_]+", "([a-z0-9_]+)"/g), ...py.matchAll(/_refer\("([a-z0-9_]+)"\)/g),
    ...py.matchAll(/_due\([^\n]*?ref, "([a-z0-9_]+)"/g), ...py.matchAll(/outcome, reason = \w+, "([A-Za-z0-9_]+)"/g)].map((m) => m[1]));
  codes.delete("need_facts");
  assert.ok(codes.size > 30, String(codes.size));
  const missing = [...codes].filter((c) => !new RegExp(`^  ${c}: \\[`, "m").test(js) && c !== "Q13_");
  assert.deepStrictEqual(missing, []);
});

test("no API answer never shows a vaccine as due", () => {
  const X = load();
  for (const L of X.tree.all()) assert.strictEqual(L.verdict, "missing");
});

test("every safety answer of the intake form reaches the API", () => {
  const intake = fs.readFileSync("static/vv/features/core-x.js", "utf8");
  const keys = [...intake.matchAll(/\["(\w+)", "s_\w+", "(?:GEN|DT)-\d+"\]/g)].map((m) => m[1]);
  assert.strictEqual(keys.length, 5);
  for (const k of keys) assert.ok(js.includes(`S.safety.${k}`), k);
});

test("without booklet rows the record is not treated as an empty history", () => {
  let sent;
  const S = { lang: "en", person: { birth: "1950-01-01", canton: "ZH", ref: "2027-01-04" }, entries: [], safety: {}, facts: {} };
  const window = { VV: { S, ageOn: () => 77 }, VVX: { layers: () => ({}), VACCINES: [] } };
  vm.runInNewContext(js, { window, document: { addEventListener() {} },
    fetch: (_, o) => { sent = JSON.parse(o.body); return new Promise(() => {}); } });
  window.VVX.tree.assess();
  assert.strictEqual(sent.person.record, "will_bring");
});

test("the pharmacist's answer about the record is not overridden", () => {
  let sent;
  const S = { lang: "en", person: { birth: "1950-01-01", canton: "ZH", ref: "2027-01-04" }, entries: [], safety: {}, facts: {}, treeFacts: { record: "booklet" } };
  const window = { VV: { S, ageOn: () => 77 }, VVX: { layers: () => ({}), VACCINES: [] } };
  vm.runInNewContext(js, { window, document: { addEventListener() {} },
    fetch: (_, o) => { sent = JSON.parse(o.body); return new Promise(() => {}); } });
  window.VVX.tree.assess();
  assert.strictEqual(sent.person.record, "booklet");
});

test("what-if sends the changed detail to the same engine", () => {
  let sent;
  const S = { lang: "en", person: { birth: "1956-02-29", canton: "ZH", ref: "2027-01-04" }, entries: [], safety: {}, facts: {} };
  const window = { VV: { S, ageOn: () => 70, render() {} }, VVX: { layers: () => ({}), VACCINES: [] } };
  vm.runInNewContext(js, { window, document: { addEventListener() {} },
    fetch: (_, o) => { sent = JSON.parse(o.body); return new Promise(() => {}); } });
  assert.strictEqual(window.VVX.tree.hypothetical({ canton: "NE", ageDelta: 5, immuno: true }), null);
  assert.deepStrictEqual([sent.person.canton, sent.person.birth_date, sent.person.immunodeficiency], ["NE", "1951-02-28", true]);
});
