const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const languages = ["de", "fr", "it", "en"];

function load(lang, fetcher = async () => ({ ok: true, json: async () => ({ total: 0, by_vaccine: {} }) })) {
  const window = {};
  const context = { window };
  vm.runInNewContext(read("static/vv/i18n.js"), context);
  vm.runInNewContext(read("static/vv/features/i18n-x.js"), context);
  vm.runInNewContext(read("static/vv/features/dashboard-i18n.js"), context);
  const checksBody = { innerHTML: "" };
  const operationsBody = { innerHTML: "" };
  const updateSection = { innerHTML: "" };
  const messages = window.I18N;
  const interpolate = (message, values = {}) => String(message).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
  const V = {
    S: { lang, view: "analytics", pharmacyCanton: "ZH", demoFlow: true },
    CANTONS: ["ZH"],
    CANTON_NAMES: { ZH: "Zürich" },
    esc: (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]),
    ic: () => "",
    T: (key, values) => interpolate(messages[lang][key] ?? messages.de[key] ?? key, values),
    TT: (group, key) => messages[lang][group]?.[key] ?? messages.de[group]?.[key] ?? key,
    render() {},
  };
  window.VV = V;
  window.VVX = { VACCINES: ["influenza", "dt"] };
  const document = {
    hidden: false,
    addEventListener() {},
    getElementById(id) {
      if (id === "analytics-checks-body") return checksBody;
      if (id === "analytics-operations-body") return operationsBody;
      return null;
    },
    querySelector(selector) {
      if (selector === "#software-update-settings") return updateSection;
      return null;
    },
  };
  Object.assign(context, {
    window,
    document,
    localStorage: { getItem: () => null, setItem() {} },
    fetch: fetcher,
  });
  vm.runInNewContext(read("static/vv/features/analytics.js"), context);
  vm.runInNewContext(read("static/vv/features/software-update.js"), context);
  return { window, checksBody, operationsBody, updateSection, V };
}

test("dashboard translation bundles have complete matching EN/DE/FR/IT keys", () => {
  const { window } = load("en");
  const shape = (value) => Object.fromEntries(Object.keys(value).sort().map((key) => [
    key,
    value[key] && typeof value[key] === "object" ? shape(value[key]) : typeof value[key],
  ]));
  const expected = JSON.stringify(shape(window.VV_DASHBOARD_I18N.en));
  for (const lang of languages) {
    assert.equal(JSON.stringify(shape(window.VV_DASHBOARD_I18N[lang])), expected, lang);
    const walk = (value) => {
      if (typeof value === "string") assert.ok(value.trim(), lang);
      else Object.values(value).forEach(walk);
    };
    walk(window.VV_DASHBOARD_I18N[lang]);
  }
  const analyticsKeys = [...read("static/vv/features/analytics.js").matchAll(/\bt\("([A-Za-z0-9]+)"/g)].map((match) => match[1]);
  const updateKeys = [
    "notice", "demo", "title", "checking", "unconfigured", "current", "available", "installing", "locked",
    "unavailable", "installed", "availableVersion", "try", "install", "check", "finishConsultation", "requestFailed",
  ];
  for (const lang of languages) {
    for (const key of analyticsKeys) assert.ok(window.VV_DASHBOARD_I18N[lang].analytics[key], `${lang}.analytics.${key}`);
    for (const key of updateKeys) assert.ok(window.VV_DASHBOARD_I18N[lang].update[key], `${lang}.update.${key}`);
  }
});

test("dashboard empty and access-error states are localized too", async () => {
  for (const lang of languages) {
    const { window, checksBody, operationsBody } = load(lang, async () => { throw new Error("offline"); });
    window.VVX.kioskInsights = async () => { throw Object.assign(new Error("locked"), { status: 401 }); };
    const root = { innerHTML: "", querySelectorAll: () => [] };
    window.VVX.analytics(root);
    await new Promise((resolve) => setImmediate(resolve));

    const copy = window.VV_DASHBOARD_I18N[lang].analytics;
    assert.ok(root.innerHTML.includes(copy.addMonthlyTotal), lang);
    assert.ok(root.innerHTML.includes(copy.noDosesYear), lang);
    assert.ok(root.innerHTML.includes(copy.loadingQueue), lang);
    assert.ok(operationsBody.innerHTML.includes(copy.unlockQueue.split("{link}")[0]), lang);
    assert.ok(operationsBody.innerHTML.includes(copy.consultationPage), lang);
    assert.ok(checksBody.innerHTML.includes(window.I18N[lang].analytics_checks_unavailable), lang);
    assert.ok(checksBody.innerHTML.includes(window.I18N[lang].analytics_checks_retry), lang);
  }
});

test("Analytics, Pharmacy settings, and software updates use the selected locale", async () => {
  const englishOnly = [
    "Show sample data", "Average per recorded month", "Monthly doses", "Vaccine mix",
    "No doses recorded for this year.", "Kiosk activity", "Demand planning", "Record monthly doses",
    "Street address", "Save profile", "Software update", "New update available", "Try update",
  ];

  for (const lang of languages) {
    const { window, checksBody, updateSection, V } = load(lang);
    const analyticsRoot = { innerHTML: "", querySelectorAll: () => [] };
    window.VVX.setAnalyticsSample(true);
    window.VVX.analytics(analyticsRoot);
    await new Promise((resolve) => setImmediate(resolve));
    const analyticsText = analyticsRoot.innerHTML + checksBody.innerHTML;
    assert.ok(analyticsText.includes(window.VV_DASHBOARD_I18N[lang].analytics.title), lang);
    assert.ok(analyticsText.includes(window.VV_DASHBOARD_I18N[lang].analytics.kioskActivity), lang);
    assert.ok(analyticsText.includes(window.VV_DASHBOARD_I18N[lang].analytics.sampleNotSaved), lang);

    V.S.view = "pharmacy";
    const pharmacyRoot = { innerHTML: "" };
    window.VVX.pharmacy(pharmacyRoot);
    await new Promise((resolve) => setImmediate(resolve));
    const settingsText = pharmacyRoot.innerHTML + updateSection.innerHTML;
    assert.ok(settingsText.includes(window.VV_DASHBOARD_I18N[lang].analytics.pharmacyName), lang);
    assert.ok(settingsText.includes(window.VV_DASHBOARD_I18N[lang].update.title), lang);
    assert.ok(settingsText.includes(window.VV_DASHBOARD_I18N[lang].update.try), lang);

    if (lang !== "en") {
      for (const phrase of englishOnly) {
        assert.ok(!analyticsText.includes(phrase) && !settingsText.includes(phrase), `${lang} still shows: ${phrase}`);
      }
    }
  }
});
