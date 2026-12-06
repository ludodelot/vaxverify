const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { test } = require("node:test");

function deferred() {
  let resolve;
  return { promise: new Promise((done) => { resolve = done; }), resolve };
}

function fixture(lang) {
  const requests = [];
  const listeners = {};
  const body = { innerHTML: "" };
  const root = { innerHTML: "", querySelectorAll: () => [] };
  const window = {
    VV: {
      S: { lang, view: "analytics", pharmacyCanton: "ZH", demoFlow: false },
      T: (key) => window.I18N[window.VV.S.lang][key] || key,
      TT: (_group, key) => key,
      esc: (value) => String(value ?? ""),
      ic: () => "",
      render() {},
      setView() {},
    },
    VVX: { VACCINES: ["influenza"] },
    I18N: { de: {}, fr: {}, it: {}, en: {} },
    VV_MOTION: null,
  };
  const context = {
    window, console, Date, Intl,
    localStorage: { getItem: () => null, setItem() {} },
    document: {
      addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
      getElementById(id) { return id === "analytics-checks-body" ? body : null; },
      querySelector() { return null; },
    },
    fetch() { const pending = deferred(); requests.push(pending); return pending.promise; },
    requestAnimationFrame() {},
  };
  runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/i18n-x.js"), "utf8"), context);
  runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/dashboard-i18n.js"), "utf8"), context);
  runInNewContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/analytics.js"), "utf8"), context);
  window.VVX.analytics(root);
  return { body, listeners, requests, window };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("analytics 503 shows localized retry UI instead of reporting zero checks", async () => {
  for (const lang of ["de", "fr", "it", "en"]) {
    const f = fixture(lang);
    const strings = f.window.I18N[lang];
    f.requests[0].resolve({ ok: false, status: 503, json: async () => ({ detail: "Analytics totals are unavailable." }) });
    await flush();

    assert.match(f.body.innerHTML, new RegExp(strings.analytics_checks_unavailable));
    assert.match(f.body.innerHTML, /data-retry-completed-checks/);
    assert.doesNotMatch(f.body.innerHTML, /No completed checks recorded yet\./);

    const retry = { closest: (selector) => selector === "[data-retry-completed-checks]" ? retry : null };
    for (const listener of f.listeners.click || []) listener({ target: retry });
    assert.equal(f.requests.length, 2);
    assert.match(f.body.innerHTML, new RegExp(strings.analytics_checks_loading));
    assert.doesNotMatch(f.body.innerHTML, new RegExp(strings.analytics_checks_unavailable));
    f.requests[1].resolve({ ok: true, json: async () => ({ total: 2, by_vaccine: { influenza: 2 } }) });
    await flush();
    assert.ok(f.body.innerHTML.includes(`<strong>2</strong> ${f.window.VV_DASHBOARD_I18N[lang].analytics.vaccineResultsRecorded}`));
    assert.doesNotMatch(f.body.innerHTML, /unavailable|data-retry-completed-checks/i);
  }
});
