// Run with node --test tests/test_intake.cjs. Uses real bundled cantonal data.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
function fixture(pharmacy) {
  const key = "vaxverify.pharmacy.v1";
  const storage = new Map(pharmacy ? [[key, JSON.stringify(pharmacy)]] : []);
  const listeners = {};
  const window = { VVX: {} };
  const factsFields = [
    { dataset: { fact: "chronic_condition" }, value: "true", checked: true },
    { dataset: { fact: "chronic_condition" }, value: "false", checked: false },
  ];
  const safetyFields = [
    { dataset: { safety: "immuno" }, value: "true", checked: true },
    { dataset: { safety: "immuno" }, value: "false", checked: false },
  ];
  const context = vm.createContext({
    window,
    document: {
      addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
      querySelectorAll(selector) {
        if (selector === "#view-facts [data-fact]") return factsFields;
        if (selector === "#view-facts [data-safety]") return safetyFields;
        return [];
      },
      querySelector() { return { remove() {} }; },
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    setTimeout,
    clearTimeout,
    Blob,
    Image: class { async decode() {} },
    URL,
  });
  for (const file of [
    "data/team-data.js",
    "features/intake-i18n.js",
    "vendor/qrcode-generator.js",
    "features/tree-questions.js",
    "features/results-x.js",
    "features/booklet.js",
    "features/intake.js",
    "features/brands.js",
    "features/prescription.js",
    "features/analytics.js",
  ])
    vm.runInContext(
      fs.readFileSync(path.join(__dirname, "../static/vv", file), "utf8"),
      context,
    );
  window.qrcode = context.qrcode;
  const S = {
    lang: "en",
    person: { birth: "1957-03-14", canton: "ZH", ref: "2026-12-05" },
    safety: { immuno: false, pregnant: false, postexp: false, basic_dt: false },
    facts: { chronic_condition: true },
    extraSafety: { allergy: false, acute: false },
    // the decision tree's per-vaccine questions (features/tree-questions.js): at 69, flu only needs this gate
    treeFacts: { autoimmune: false },
    entries: [
      { review: "confirmed", date: "2022-10-19", antigens: ["influenza"] },
    ],
    requestedVaccines: ["influenza"],
    patientNotes: "",
    notesReviewed: false,
    demoFlow: true,
    results: { items: [{ vaccine: "influenza", status: "booster_due" }] },
  };
  window.VV = {
    S,
    ageOn: () => 69,
    SC: { results: [{ vaccine: "influenza", status: "booster_due" }] },
    T: (k) => k,
    render() {},
    esc: (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    TT: (g, k) => k,
  };
  return {
    S,
    V: window.VV,
    X: window.VVX,
    browser: window,
    listeners,
    factsFields,
    safetyFields,
    prescription: window.VV_PRESCRIPTION,
    readProfile: () => JSON.parse(storage.get(key) || "null"),
    check: () => window.VVX.requestCheck("influenza"),
  };
}
test("the Facts bulk No button updates visible answers and invalidates assessment", () => {
  const { S, listeners, factsFields, safetyFields } = fixture();
  S.facts.chronic_condition = true;
  S.results = { items: [] };
  const button = { dataset: { fillNo: "facts" } };
  const event = { target: { closest: (selector) => selector === "[data-fill-no]" ? button : null } };
  for (const listener of listeners.click) listener(event);

  assert.equal(S.facts.chronic_condition, false);
  assert.equal(S.safety.immuno, false);
  assert.deepEqual(factsFields.map((field) => field.checked), [false, true]);
  assert.deepEqual(safetyFields.map((field) => field.checked), [false, true]);
  assert.equal(S.assessmentDirty, true);
});
test("changing the prescription answer after an assessment invalidates its result", () => {
  const { S, listeners } = fixture();
  S.assessmentDirty = false;
  const answer = {
    value: "false",
    dataset: {},
    hasAttribute: (name) => name === "data-prescription-answer",
    matches: () => false,
  };

  for (const listener of listeners.change) listener({ target: answer });

  assert.equal(S.prescription, false);
  assert.equal(S.assessmentDirty, true);
});
test("running the demo asks before replacing an active consultation", () => {
  const { S, V, browser, listeners } = fixture();
  S.demoFlow = false;
  const originalEntries = S.entries;
  let prompted = 0;
  let reset = 0;
  browser.confirm = () => { prompted += 1; return false; };
  V.resetAll = () => { reset += 1; };
  V.loadSample = () => assert.fail("demo sample must not load after cancellation");
  const button = { hasAttribute: (name) => name === "data-intake-demo" };
  for (const listener of listeners.click) {
    listener({ target: { closest: (selector) => selector.includes("data-intake-demo") ? button : null } });
  }
  assert.equal(prompted, 1);
  assert.equal(reset, 0);
  assert.equal(S.entries, originalEntries);
  assert.equal(S.requestedVaccines[0], "influenza");
});
test("a fully reviewed fictional scenario is a demo discussion candidate, never clinical clearance", () => {
  const { check } = fixture();
  assert.equal(check().kind, "candidate");
  assert.ok(check().checks.every((x) => x.ok));
});

test("adding booklet photos never exceeds the four-page API limit", async () => {
  const { S, browser, listeners } = fixture();
  S.phase = "loaded";
  S.scannerConnection = "offline";
  S.entries = [];
  S.original = {};
  S.pages = [1, 2, 3].map((n) => ({ name: `existing-${n}.jpg`, url: `blob:existing-${n}`, file: {} }));
  const files = [
    new File(["page 4"], "page-4.jpg", { type: "image/jpeg" }),
    new File(["page 5"], "page-5.jpg", { type: "image/jpeg" }),
  ];
  const input = {
    matches: (selector) => selector === "[data-booklet-file]",
    files,
    dataset: { bookletFile: "add" },
    value: "selected",
  };
  const uploadHandler = listeners.change.find((listener) => listener.toString().includes("data-booklet-file"));
  assert.ok(uploadHandler, "booklet upload handler is registered");
  uploadHandler({ target: input });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(S.pages.length, 4);
  assert.equal(S.pages.at(-1).name, "page-4.jpg");
  assert.equal(S.photoMessage, "maxBookletPages");
  assert.equal(input.value, "");
});
test("unknown safety answers for a selected vaccine need information", () => {
  for (const key of ["immuno", "pregnant", "postexp"]) {
    const { S, check } = fixture();
    S.safety[key] = null;
    assert.equal(check().kind, "missing", key);
  }
  for (const key of ["allergy", "acute"]) {
    const { S, check } = fixture();
    S.extraSafety[key] = null;
    assert.equal(check().kind, "missing", key);
  }
});
test("dT intake omits post-exposure and does not request a prescription for case contact", () => {
  const { S, X } = fixture();
  S.requestedVaccines = ["dt"];
  S.safety.postexp = true;
  assert.deepEqual(Array.from(X.intakeSafetyKeys("dt")), ["immuno", "pregnant", "basic_dt", "wound"]);
  assert.equal(X.prescriptionNeeded(), false);
  S.requestedVaccines = ["influenza", "dt"];
  assert.equal(X.prescriptionNeeded(), true);
  assert.ok(Array.from(X.intakeSafetyKeys("influenza")).includes("postexp"));
});
test("a stated safety concern always requires professional review", () => {
  for (const key of ["allergy", "acute"]) {
    const { S, check } = fixture();
    S.extraSafety[key] = true;
    assert.equal(check().kind, "refer", key);
  }
});
test("notes cannot silently satisfy safety requirements", () => {
  const { S, check } = fixture();
  S.patientNotes = "No allergies, according to patient";
  assert.equal(check().kind, "missing");
  S.notesReviewed = true;
  assert.equal(check().kind, "candidate");
});
test("missing or unreviewed history is never accepted", () => {
  const { S, check } = fixture();
  S.entries = [];
  assert.equal(check().kind, "missing");
  S.entries = [{ review: "open" }];
  assert.equal(check().kind, "missing");
});
test("non-demo consultations never inherit medical clearance from the sample", () => {
  const { S, check } = fixture();
  S.demoFlow = false;
  assert.equal(check().kind, "missing");
  assert.equal(
    check().checks.find((x) => x.label.startsWith("l_medical")).ok,
    false,
  );
});
test("missing canton or birth date stays incomplete", () => {
  for (const key of ["birth", "canton"]) {
    const { S, check } = fixture();
    S.person[key] = "";
    assert.equal(check().kind, "missing", key);
  }
});
test("a real cantonal age restriction prevents a demo candidate", () => {
  const { S, V, check } = fixture();
  S.person.birth = "2015-01-01";
  V.ageOn = () => 11;
  assert.ok(check().L.canton.minAge > 11);
  assert.equal(check().kind, "refer");
});

test("QR identifies the public patient guide and contains no patient date", () => {
  const { X, V } = fixture();
  // Both generation and metadata use the same constant URL.
  const qr = X.ticketQr();
  assert.match(qr, /viewBox=/);
  assert.match(qr, /Official vaccination information/);
  assert.match(qr, /vaccinations-and-prevention/);
  assert.ok(!qr.includes("1957"));
});

test("editing an assessed patient invalidates the demo medical outcome", () => {
  const { S, check } = fixture();
  S.assessmentDirty = true;
  assert.equal(check().kind, "missing");
});

test("a tetanus-only safety question does not block influenza", () => {
  const { S, check } = fixture();
  S.safety.basic_dt = null;
  assert.equal(check().kind, "candidate");
});

test("inline confirmation requires a legible date and known vaccine without reader warnings", () => {
  const { X } = fixture();
  const clean = {
    date: "2022-10-19",
    date_precision: "day",
    antigens: ["influenza"],
    confidence: 0.92,
    flags: [],
  };
  assert.equal(X.requiresPhotoReview(clean), false);
  for (const change of [
    { date: null },
    { date_precision: "year" },
    { antigens: [] },
    { confidence: 0.68 },
    { flags: ["undocumented"] },
    { _traps: [{ kind: "exp" }] },
  ]) {
    assert.equal(X.requiresPhotoReview({ ...clean, ...change }), true);
  }
});

test("stock planning combines seasonal and recent records without counting follow-ups twice", () => {
  const { X } = fixture();
  const totals = {
    "2025-01": { influenza: 30 },
    "2025-10": { influenza: 18 },
    // Blank November must not be interpreted as zero.
    "2025-12": { influenza: 22 },
  };
  const plan = X.demandPlan(totals, "2026-01", "influenza", {
    followUps: 27,
    stock: 12,
  });
  assert.equal(plan.recentCount, 2);
  assert.equal(plan.expected, 25);
  assert.equal(plan.target, 27);
  assert.equal(plan.gap, 15);
});

test("demand planning distinguishes a missing record from a confirmed zero", () => {
  const { X } = fixture();
  assert.equal(X.demandPlan({}, "2026-01", "influenza").target, null);
  const zero = X.demandPlan(
    { "2025-12": { influenza: 0 } },
    "2026-01",
    "influenza",
    { stock: 0 },
  );
  assert.equal(zero.expected, 0);
  assert.equal(zero.gap, 0);
});

test("planned incoming stock offsets a buffered demand target", () => {
  const { X } = fixture();
  const plan = X.demandPlan({}, "2026-01", "influenza", {
    followUps: 30, stock: 10, incoming: 15, buffer: 10,
  });
  assert.equal(plan.expected, null);
  assert.equal(plan.target, 33);
  assert.equal(plan.gap, 8);
});


test("START Pharmacy replaces legacy and sample names while keeping saved pharmacy data", () => {
  const totals = { "2026-12": { influenza: 8 } };
  for (const name of ["Fictional QA Pharmacy", "START Pharma", "Bellevue Pharmacy"]) {
    const data = { profile: { name, canton: "ZH" }, totals, plans: {} };
    const { X, readProfile } = fixture(data);
    const expected = name === "Bellevue Pharmacy" ? name : "START Pharmacy";
    assert.equal(X.profileName(), expected);
    assert.deepEqual(readProfile(), { ...data, profile: { ...data.profile, name: expected } });
  }
  assert.equal(fixture().X.profileName(), "START Pharmacy");
});


test("every vaccine has an alphabetical market list with an official source for each product", () => {
  const { X, V } = fixture();
  const counts = { influenza: 12, covid19: 5, tbe: 4, zoster: 1, dt: 10, pneumococcal: 5, meningococcal: 3, rsv: 3 };
  for (const [vaccine, count] of Object.entries(counts)) {
    assert.equal(X.hasBrandComparison(vaccine), true);
    const table = X.brandComparison(vaccine);
    assert.equal([...table.matchAll(/Swissmedic product information ↗<\/a>/g)].length, count);
    assert.equal([...table.matchAll(/<tr>\n\s*<th scope="row">/g)].length, count);
    assert.equal([...table.matchAll(/href="https:\/\/www\.swissmedicinfo-pro\.ch\/showText\.aspx\?/g)].length, count);
    assert.doesNotMatch(table, /compendium\.ch/);
    assert.match(table, /Swissmedic authorization/);
    assert.match(table, /Market availability/);
    assert.match(table, /To verify/);
  }
  const influenza = X.brandComparison("influenza");
  assert.ok(influenza.indexOf("Celldemic") < influenza.indexOf("Efluelda Tetra"));
  assert.ok(influenza.indexOf("Vaxigrip") < influenza.indexOf("VaxigripTetra"));
  assert.match(X.brandComparison("tbe"), /No\. 450, listed 31 Oct 2026/);
  assert.match(X.brandComparison("rsv"), /Beyfortus and Enflonsia are RSV antibodies/);
  const select = X.brandComparison("influenza", 1);
  assert.equal([...select.matchAll(/<option value="/g)].length, 9);
  assert.match(select, /Swissmedic product information/);
  const translations = {
    en: ["Vaccines authorised in Switzerland", "Swissmedic number / listing date", "Market availability", "To verify", "lang=EN"],
    de: ["In der Schweiz zugelassene Impfstoffe", "Swissmedic-Nr. / Verzeichnisdatum", "Marktverfügbarkeit", "Zu überprüfen", "lang=DE"],
    fr: ["Vaccins autorisés en Suisse", "N° Swissmedic / date du registre", "Disponibilité sur le marché", "À vérifier", "lang=FR"],
    it: ["Vaccini omologati in Svizzera", "N. Swissmedic / data del registro", "Disponibilità sul mercato", "Da verificare", "lang=IT"],
  };
  for (const [lang, phrases] of Object.entries(translations)) {
    V.S.lang = lang;
    const table = X.brandComparison("influenza");
    for (const phrase of phrases) assert.ok(table.includes(phrase), `${lang} market list missing ${phrase}`);
    assert.match(X.brandComparison("tbe"), lang === "en" ? /No\. 450, listed 31 Oct 2026/ :
      lang === "de" ? /Nr\. 450, aufgeführt am 31\.10\.2026/ :
      lang === "fr" ? /N° 450, répertorié le 31\.10\.2026/ : /N\. 450, nell’elenco del 31\.10\.2026/);
  }
});

test("prescription information separates canton conditions from the coverage change", () => {
  const { prescription } = fixture();
  const before = prescription.details("en", "2026-12-31", "ZH", true);
  const after = prescription.details("en", "2027-01-01", "ZH", false);
  assert.match(before.cantonNote, /during pregnancy/);
  assert.match(before.coverageNote, /doctor’s prescription is required/);
  assert.match(after.cantonNote, /when cantonal conditions are met/);
  assert.match(after.coverageNote, /some pharmacy vaccinations can be reimbursed/);
  assert.equal(prescription.details("en", "2027-01-01", "VD", true).cantonSource, "");
});

test("an unanswered decision-tree question for the vaccine still needs information", () => {
  const { S, check } = fixture();
  S.treeFacts = {};
  assert.equal(check().kind, "missing");
});
