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
