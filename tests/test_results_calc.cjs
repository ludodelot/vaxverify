const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

test("every vaccine outcome has a calculation, including when the rule tree has no result", () => {
  const window = {
    VVX: {
      tree: { calc: () => "<details>tree calculation</details>" },
      vaccineOf: () => null,
      srcLink: () => ' <a class="src-link" href="https://example.org/rule">Source ↗</a>',
    },
    VV: {
      S: { lang: "en", entries: [], person: { ref: "2026-12-05" } },
      T: (key) => key,
      esc: (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
      fmtDate: (value) => value || "–",
      ic: () => "",
    },
    TEAM: { rules: [{ vaccine: "influenza", layer: 1, id: "FLU-01", rule: "Age-based rule", doc: "D01", page: "15" }] },
  };
  const context = vm.createContext({ window, document: { addEventListener() {} } });
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "../static/vv/features/results-x.js"), "utf8"),
    context,
  );

  const vaccines = ["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"];
  const outcomes = ["due", "catch", "ok", "missing", "refer", "none", "due", "missing"];
  const panels = vaccines.map((v, index) => window.VVX.calculationPanel({
    v,
    verdict: outcomes[index],
    med: "info_missing",
    canton: { k: "allowed" },
  }, null, { age: 69, canton: "ZH" }));

  assert.equal(panels.length, 8);
  for (const panel of panels) {
    assert.match(panel, /<details class="cx">/);
    assert.match(panel, /Show calculation/);
    assert.match(panel, /Result/);
  }
  assert.equal(panels.filter((panel) => panel.includes("<details class=\"cx\">" )).length, 8);
  assert.match(panels[0], /Time since last dose/);
  assert.match(panels[0], /Insurance layer \(demo\)/);
  assert.match(panels[0], /Source ↗/);
  assert.match(panels[0], /No individual coverage check/);
  assert.match(window.VVX.calculationPanel({ v: "influenza", verdict: "due", tree: { outcome: "GO" } }, null, {}), /tree calculation/);
});

test("decision-tree calculations show their source, interval, canton, and insurance in all four languages", () => {
  const window = {
    VVX: { calcMonthsBetween: () => 3, srcLink: () => ' <a href="https://example.org/rule">Source ↗</a>' },
    TEAM: { cantonal_conflicts: [], rules: [] },
    VV: {
      S: { lang: "en", entries: [], person: { ref: "2026-12-05", birth: "1957-12-05", canton: "ZH" } },
      esc: (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
      fmtDate: (value) => value || "–",
      ageOn: () => 69,
      ic: () => "",
    },
  };
  const context = vm.createContext({ window, document: { addEventListener() {} } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/tree.js"), "utf8"), context);
  window.VVX.tree.rules = () => [{ id: "FLU-01", rule: "Age-based rule", doc: "D01", page: "15" }];
  const vaccine = {
    v: "influenza",
    canton: { k: "allowed" },
    tree: {
      doses_found: [{ date: "2025-09-01", precision: "day", name: "Fluarix" }],
      layers: { medical: { next_due: "2026-10-15" }, insurance: { cover: "okp" } },
      reason: "age_65", outcome: "GO", action_due: true,
    },
  };
  const expected = {
    en: ["Show calculation", "Rule", "FLU-01", "Time since last dose", "Next dose", "Canton", "Insurance layer", "OKP covered"],
    de: ["Berechnung zeigen", "Regel", "FLU-01", "Zeit seit letzter Dosis", "Nächste Dosis", "Kanton", "Versicherungsebene", "Von der OKP gedeckt"],
    fr: ["Afficher le calcul", "Règle", "FLU-01", "Temps depuis la dernière dose", "Prochaine dose", "Canton", "Couverture d'assurance", "Pris en charge par l’AOS"],
    it: ["Mostra il calcolo", "Regola", "FLU-01", "Tempo dall'ultima dose", "Prossima dose", "Cantone", "Copertura assicurativa", "Coperto dall’AOMS"],
  };
  for (const [lang, labels] of Object.entries(expected)) {
    window.VV.S.lang = lang;
    const panel = window.VVX.tree.calc(vaccine);
    for (const label of labels) assert.ok(panel.includes(label), `${lang} calculation missing ${label}`);
    assert.match(panel, /https:\/\/example\.org\/rule/);
    assert.match(panel, /ZH, /);
    assert.match(panel, /2026-10-15/);
  }
});

test("imprecise dose dates show elapsed time as a range", () => {
  const monthsBetween = (a, b) => {
    const x = new Date(`${a}T00:00:00Z`);
    const y = new Date(`${b}T00:00:00Z`);
    return (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth()) - (y.getUTCDate() < x.getUTCDate() ? 1 : 0);
  };
  const window = {
    VVX: { calcMonthsBetween: monthsBetween, srcLink: () => "" },
    TEAM: { rules: [] },
    VV: {
      S: { lang: "en", person: { ref: "2026-06-01", birth: "1992-09-08", canton: "ZH" } },
      esc: (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
      fmtDate: (value) => value || "–",
      ageOn: () => 33,
      ic: () => "",
    },
  };
  const context = vm.createContext({ window, document: { addEventListener() {} } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/tree.js"), "utf8"), context);
  window.VVX.tree.rules = () => [];
  const vaccine = {
    v: "tbe",
    canton: { k: "allowed" },
    tree: {
      doses_found: [{ date: "2016-01-01", precision: "year", name: "Encepur N" }],
      layers: { medical: { next_due: "2026-12-31" }, insurance: { cover: "okp" } },
      reason: "tbe_booster_date_imprecise", outcome: "CONFIRM", action_due: false,
    },
  };
  const panel = window.VVX.tree.calc(vaccine);
  assert.match(panel, /113–125 months \(range based on an imprecise date\)/);
  assert.doesNotMatch(panel, />125 months</);
});

test("what-if age controls and URL prefill cannot create an under-16 hypothetical", () => {
  const listeners = {};
  const state = {
    lang: "en",
    person: { birth: "1957-01-04", ref: "2027-01-04", canton: "ZH" },
    whatIf: { ageDelta: 0 },
  };
  const window = {
    VVX: {},
    VV: { S: state, ageOn: () => 70, render() {} },
    TEAM: { rules: [], documents: [], canton: {} },
  };
  const document = {
    addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
    querySelector() { return { focus() {} }; },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "../static/vv/features/results-x.js"), "utf8"),
    { window, document },
  );
  const minusFive = { dataset: { wiage: "-5" } };
  const event = { target: { closest: (selector) => selector === "[data-wiage]" ? minusFive : null } };
  for (let i = 0; i < 15; i++) listeners.click[0](event);
  assert.equal(70 + state.whatIf.ageDelta, 16);
  window.VVX.whatIfPrefill("ZH,-500");
  assert.equal(70 + state.whatIf.ageDelta, 16);
});
