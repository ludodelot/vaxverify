// Run with node --test tests/test_vaccine_combobox.cjs.
// Review "Vaccine, as written": the real vaccine-match.js + vaccine-combobox.js, no browser.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const read = (f) => fs.readFileSync(path.join(__dirname, "../static/vv/features", f), "utf8");
const D = ["diphtheria", "tetanus", "pertussis", "polio"];
const CATALOG = [
  { label: "DiTePer + Polio", antigens: D, common: true },
  { label: "DiTePer", antigens: D.slice(0, 3), common: true },
  { label: "DiTe", antigens: D.slice(0, 2), common: true },
  { label: "Boostrix Polio", antigens: D, common: true },
  { label: "Engerix-B", antigens: ["hepb"], common: true },
  { label: "Comirnaty", antigens: ["covid19"], common: true },
];

async function load() {
  const listeners = {};
  const dictionary = { tetanus: ["Tetanus", ["tetanus"]] };
  const AG = { diphtheria: "Diphtheria", tetanus: "Tetanus", pertussis: "Pertussis", polio: "Polio", hepb: "Hepatitis B", covid19: "COVID-19" };
  const window = { VVX: {}, VV: { S: { lang: "en" }, SC: { dictionary }, TT: (g, k) => AG[k] ?? k, esc: (x) => String(x) } };
  const context = vm.createContext({
    window, console, setTimeout, Event: class { constructor(t) { this.type = t; } },
    document: { readyState: "complete", activeElement: null, addEventListener: (t, f) => ((listeners[t] ||= []).push(f)) },
    fetch: async (url) => {
      assert.equal(url, "/api/vaccines");
      return { ok: true, json: async () => ({ items: CATALOG }) };
    },
  });
  vm.runInContext(read("vaccine-match.js"), context);
  vm.runInContext(read("vaccine-combobox.js"), context);
  await window.VVX.loadVaccineCatalog();
  return { X: window.VVX, dictionary };
}

test("typing a shorthand or an antigen name finds DiTePer + Polio", async () => {
  const { X } = await load();
  for (const q of ["dite", "DiTePer", "polio", "pertussis", "diphth"]) {
    assert.ok(X.filterVaccines(q).some((x) => x.label === "DiTePer + Polio"), q);
  }
  assert.equal(X.filterVaccines("diteper +")[0].label, "DiTePer + Polio");
  assert.equal(X.filterVaccines("hepatitis")[0].label, "Engerix-B"); // antigen name in the current language
  assert.equal(X.filterVaccines("").length, CATALOG.length); // empty / garbled field still opens the whole list
  assert.deepEqual(X.filterVaccines("5xTePer + Potion"), []);
});

test("picking DiTePer + Polio resolves a garbled, not-recognised row", async () => {
  const { X, dictionary } = await load();
  const row = { raw_text: "«5xTePer + Potion»", product_name: null, antigens: [], date: "2020-03-01",
                flags: ["vaccine_not_recognised", "low_confidence"] };
  X.applyVaccineText(row, row.raw_text, dictionary);
  assert.deepEqual([...row.antigens], []);
  assert.ok(row.flags.includes("vaccine_not_recognised"));

  X.applyVaccineText(row, "DiTePer + Polio", dictionary);
  assert.equal(row.product_name, "DiTePer + Polio");
  assert.deepEqual([...row.antigens], D);
  assert.ok(!row.flags.includes("vaccine_not_recognised"));
  assert.ok(row.flags.includes("low_confidence")); // other flags are kept
  // the review's "Confirm correction" is enabled exactly when there is a date and at least one antigen
  assert.ok(!!row.date && row.antigens.length > 0);
});

test("free text keeps working like the reader: combinations join, short codes need whole words", async () => {
  const { X, dictionary } = await load();
  assert.deepEqual([...X.matchVaccine("Boostrix Polio Ch.-B. AC37B", dictionary).antigens], D);
  assert.deepEqual([...X.matchVaccine("DiTe + Engerix-B", dictionary).antigens].sort(), ["diphtheria", "hepb", "tetanus"]);
  assert.deepEqual([...X.matchVaccine("Xditex", dictionary).antigens], []); // "dite" inside a word is no match
});
