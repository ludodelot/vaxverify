// VVX.quality renders without quality.json (fetch fails) and shows the two cards when it exists.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");
const js = fs.readFileSync("static/vv/features/ops-x.js", "utf8");

function load(fetchImpl) {
  const T = (k) => k, esc = (x) => String(x ?? "");
  const rendered = [];
  const window = { VVX: {}, TEAM: { booklets: [{ "Booklet": "B1", "Canton": "NE", "Born": "1950", "Expected": "x", "Traps": "y" }] },
    VV: { T, esc, ic: () => "", render: () => rendered.push(1) } };
  vm.runInNewContext(js, { window, document: { addEventListener() {}, getElementById: () => ({}) }, fetch: fetchImpl });
  return { window, rendered };
}

test("quality view works when quality.json is missing", async () => {
  const { window } = load(() => Promise.reject(new Error("404")));
  const v = { innerHTML: "" };
  window.VVX.quality(v);
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(v.innerHTML.includes("q_expected") && !v.innerHTML.includes("q_med"));
});

test("quality view shows reader and assistant cards", async () => {
  const data = { reader: { date: "2026-12-06", readers: [{ antigen_pct: 90, date_pct: 80, batch_pct: 70, missed_rows: 1, seconds_per_photo: 50, model: "m" }] },
    assistant: { date: "2026-12-06", model: "g", summary: { median_seconds: 40, pct_with_verified_citation: 100, pct_pairs_same_sources: 50, dropped_points_total: 3 } } };
  const { window, rendered } = load(() => Promise.resolve({ ok: true, json: () => Promise.resolve(data) }));
  const v = { innerHTML: "" };
  window.VVX.quality(v);
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(rendered.length >= 1);
  window.VVX.quality(v);
  assert.ok(v.innerHTML.includes("q_med") && v.innerHTML.includes("90 %") && v.innerHTML.includes("q_dropn"));
});
