const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.join(__dirname, "..");

test("the skip link keeps an accessible, localized name in every language", () => {
  const window = {};
  const context = { window };
  vm.runInNewContext(fs.readFileSync(path.join(root, "static/vv/i18n.js"), "utf8"), context);
  vm.runInNewContext(fs.readFileSync(path.join(root, "static/vv/features/i18n-x.js"), "utf8"), context);

  const html = fs.readFileSync(path.join(root, "static/vv/index.html"), "utf8");
  const match = html.match(/<a class="skip" href="#main" data-t="([^"]+)"/);
  assert.ok(match, "skip link exists and uses the shared translation system");
  assert.equal(match[1], "skip_main");

  const expected = {
    de: "Zum Hauptinhalt springen",
    fr: "Aller au contenu principal",
    it: "Vai al contenuto principale",
    en: "Skip to main content",
  };
  for (const [lang, label] of Object.entries(expected)) {
    assert.equal(window.I18N[lang][match[1]], label, lang);
    assert.notEqual(window.I18N[lang][match[1]], window.I18N[lang].rev_title, lang);
  }
});
