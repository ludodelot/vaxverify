// Run with node --test tests/test_assessment_confirm.cjs.
// Counter screen, canton TI, born 12.03.1961, shingles requested, 7 booklet rows confirmed, every question "No".
// Regressions: (1) the card stayed on "Needs information" because the engine's CONFIRM (TI permission only
// from pharmaSuisse) was shown as missing data; (2) "Facts still needed" listed questions already answered;
// (3) no insurance verdict on the card or the receipt; (4) the receipt said "Zürich" for a TI pharmacy.
// Real tree-questions.js, results-x.js, tree.js, intake.js and analytics.js; /api/decision is stubbed with
// the engine's answer for this patient (checked against app/tree.py in tests/test_assessment_ti_zoster.py).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const zosterResult = (outcome, reason, ask = []) => ({
  vaccine: "zoster", outcome, reason, ask, action_due: true, rules: ["HZ-01", "HZ-06"], doses_found: [],
  layers: {
    gates: ask.map((fact) => ({ id: "G6a", outcome: "ASK", fact })),
    medical: { status: "due_now", reason: "dose_1", next_due: "2026-12-05" },
    canton: { status: "allowed", outcome: "CONFIRM", reason: "pharmasuisse_only", note: "From pharmaSuisse overview only" },
    insurance: { cover: "okp" },
  },
});

async function consult({ engine, pharmacy, deferred = false } = {}) {
  const storage = new Map(pharmacy ? [["vaxverify.pharmacy.v1", JSON.stringify(pharmacy)]] : []);
  const window = { VVX: { VACCINES: ["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"] } };
  const requests = [];
  let releaseDecision;
  const context = vm.createContext({
    window, console, setTimeout, clearTimeout, Blob, URL,
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null },
    localStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    fetch: async (url, init) => {
      requests.push({ url, body: init?.body && JSON.parse(init.body) });
      if (deferred)
        return new Promise((resolve) => {
          releaseDecision = () =>
            resolve({ ok: true, json: async () => ({ canton: "TI", results: [engine] }) });
        });
      return { ok: true, json: async () => ({ canton: "TI", results: [engine] }) };
    },
  });
  for (const file of ["data/team-data.js", "features/intake-i18n.js", "vendor/qrcode-generator.js",
    "features/tree-questions.js", "features/results-x.js", "features/tree.js", "features/booklet.js",
    "features/intake.js", "features/analytics.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv", file), "utf8"), context);
  }
  window.qrcode = context.qrcode;
  const S = {
    lang: "en", pharmacyCanton: "TI",
    person: { birth: "1961-03-12", canton: "TI", ref: "2026-12-05" },
    safety: { immuno: false, pregnant: false, postexp: false, basic_dt: false, wound: null },
    facts: {}, extraSafety: { allergy: false, acute: false },
    treeFacts: { autoimmune: false, active_shingles: false },
    entries: Array.from({ length: 7 }, (_, i) => ({ review: "confirmed", date: `201${i}-05-01`, antigens: ["tbe"], flags: [] })),
    requestedVaccines: ["zoster"], patientNotes: "", notesReviewed: false, demoFlow: false,
    results: { items: [{ vaccine: "zoster", status: "booster_due" }] },
  };
  const ageOn = (b, r) => { const [by, bm, bd] = b.split("-").map(Number), [ry, rm, rd] = r.split("-").map(Number); return ry - by - (rm < bm || (rm === bm && rd < bd) ? 1 : 0); };
  window.VV = {
    S, ageOn, T: (k) => k, TT: (g, k) => k, render() {}, fmtDate: (d) => d, ic: () => "",
    esc: (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    CANTON_NAMES: { TI: "Ticino", ZH: "Zürich" },
    SC: { results: [] },
  };
  const assessment = window.VVX.tree.assess();
  if (!deferred) await assessment;
  return {
    X: window.VVX,
    S,
    requests,
    assessment,
    releaseDecision: () => releaseDecision?.(),
  };
}

test("all questions answered in TI: eligible after a pharmacist check, not 'Needs information'", async () => {
  const { X, requests } = await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only") });
  assert.equal(requests[0].url, "/api/decision");
  assert.equal(requests[0].body.person.autoimmune, false);
  assert.equal(requests[0].body.person.active_shingles, false);
  const r = X.requestCheck("zoster");
  assert.equal(r.kind, "toConfirm");
  assert.match(r.next, /Only pharmaSuisse confirms this canton/);
  assert.doesNotMatch(r.next, /No eligibility decision/);
  assert.ok(r.checks.every((c) => c.ok), JSON.stringify(r.checks));
  assert.equal(r.insurance, "OKP covered (no deductible, 10% co-payment)");
  // full assessment page: same answer, grouped as due (with the check named), not "missing"
  const L = X.layers("zoster", { canton: "TI", age: 65, safety: {} });
  assert.equal(L.verdict, "due");
  assert.match(X.tree.next(L), /confirm the open check.*Only pharmaSuisse confirms this canton/);
});

test("answered questions are not listed as 'Facts still needed'", async () => {
  const { X } = await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only") });
  const html = X.tree.questions(["zoster"]);
  assert.doesNotMatch(html, /Facts still needed/);
  assert.match(html, /Answers given \(2\)/);
});

test("a fact the engine still asks is the only one under 'Facts still needed'", async () => {
  const { X } = await consult({ engine: zosterResult("ASK", "case_contact", ["case_contact"]) });
  assert.equal(X.requestCheck("zoster").kind, "missing");
  const html = X.tree.questions(["zoster"]);
  const [needed, given] = html.split("Answers given");
  assert.match(needed, /Facts still needed/);
  assert.match(needed, /data-tree-fact="case_contact"/);
  assert.doesNotMatch(needed, /data-tree-fact="autoimmune"|data-tree-fact="active_shingles"/);
  assert.match(given, /data-tree-fact="autoimmune"/);
});

test("a duplicate assessment while the same decision request is pending does not throw", async () => {
  const c = await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only"), deferred: true });
  const duplicate = c.X.tree.assess();
  await assert.doesNotReject(duplicate);
  assert.equal(c.requests.filter(({ url }) => url === "/api/decision").length, 1);
  c.releaseDecision();
  await assert.doesNotReject(c.assessment);
});

test("the receipt states the insurance verdict and names TI without an invented Zürich", async () => {
  const { X } = await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only") });
  const text = X.receiptText();
  assert.match(text, /Eligible after one pharmacist check/);
  assert.match(text, /Insurance \(OKP\): OKP covered \(no deductible, 10% co-payment\)/);
  assert.match(text, /TI, Ticino/);
  assert.doesNotMatch(text, /Zürich/);
});

test("an old saved profile with only the built-in default city loses it; a typed address keeps it", async () => {
  const old = { profile: { name: "START Pharmacy", city: "Zürich" }, totals: {}, plans: {} };
  assert.doesNotMatch((await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only"), pharmacy: old })).X.receiptText(), /Zürich/);
  const real = { profile: { name: "Farmacia Test", address: "Via Nassa 1", postal: "6900", city: "Lugano" }, totals: {}, plans: {} };
  assert.match((await consult({ engine: zosterResult("CONFIRM", "pharmasuisse_only"), pharmacy: real })).X.receiptText(), /6900 Lugano/);
});
