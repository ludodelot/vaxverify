const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { test } = require("node:test");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function fixture() {
  const requests = [];
  const listeners = {};
  const state = {
    lang: "en",
    person: { birth: "1950-01-01", ref: "2027-01-04", canton: "ZH" },
    pharmacyCanton: "ZH", safety: { immuno: false, pregnant: false, postexp: false, basic_dt: false },
    facts: {}, extraSafety: {}, treeFacts: {}, entries: [], whatIf: { canton: "NE", ageDelta: 0 },
    results: { items: [{ vaccine: "influenza", status: "booster_due" }] }, resSel: "influenza",
  };
  const root = { innerHTML: "" };
  const window = {
    VV: {
      S: state,
      SC: { results: [{ vaccine: "influenza", status: "booster_due", antigens: ["influenza"], needs: [], follow_up: [], citations: [] }] },
      CANTONS: ["ZH", "NE"], CANTON_NAMES: { ZH: "Zürich", NE: "Neuchâtel" },
      T: (key) => ({ whatif_unavailable: "Could not load this comparison.", whatif_retry: "Retry", whatif_none: "No change" }[key] || key),
      TT: (_group, key) => key, esc: (value) => String(value ?? ""),
      ic: () => "", fmtDate: (value) => value || "–", ageOn: () => 77,
      cantonBadge: () => "", cropHtml: () => "", render() { window.VVX.renderResults(root); },
    },
    VVX: {
      VACCINES: ["influenza"], AG_COLOR: { influenza: "#000" },
      vaccineOf: () => null, agTag: () => "", agGlyph: () => "",
      hasBrandComparison: () => false,
    },
    TEAM: { rules: [], documents: [], cantonal_conflicts: [], canton: {}, source: { cantonal_table: "" } },
  };
  const context = {
    window, console,
    document: { addEventListener(type, handler) { (listeners[type] ||= []).push(handler); } },
    matchMedia: () => ({ matches: false }),
    AbortSignal, Date, fetch() { const pending = deferred(); requests.push(pending); return pending.promise; },
  };
  runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/results-x.js"), "utf8"), context);
  runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/tree.js"), "utf8"), context);
  window.VVX.tree.assess = () => {};
  window.VVX.renderResults(root);
  return { window, state, root, requests, listeners };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("what-if failure leaves loading state and offers a retry that can recover", async () => {
  const f = fixture();
  assert.match(f.root.innerHTML, /<p class="muted">…<\/p>/);
  f.requests[0].reject(new Error("offline"));
  await flush();

  assert.match(f.root.innerHTML, /Could not load this comparison\./);
  assert.match(f.root.innerHTML, /data-wiretry/);
  assert.doesNotMatch(f.root.innerHTML, /<p class="muted">…<\/p>/);

  const retry = { closest: (selector) => selector === "[data-wiretry]" ? retry : null };
  for (const listener of f.listeners.click || []) listener({ target: retry });
  assert.equal(f.requests.length, 2);
  f.requests[1].resolve({
    ok: true,
    json: async () => ({ results: [{
      vaccine: "influenza", outcome: "GO", action_due: true,
      layers: { medical: { status: "due_now" } },
    }] }),
  });
  await flush();

  assert.match(f.root.innerHTML, /No change/);
  assert.doesNotMatch(f.root.innerHTML, /Could not load this comparison\.|<p class="muted">…<\/p>/);
});
