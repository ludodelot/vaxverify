const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (file) => fs.readFileSync(path.join(__dirname, "../static/vv", file), "utf8");
function intakeMessages() {
  const window = {};
  vm.runInNewContext(read("features/intake-i18n.js"), { window });
  return window.VV_INTAKE_I18N;
}
const shape = (value) => value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, shape(value[key])]))
  : typeof value;

test("staff queue copy has the same complete shape in DE/FR/IT/EN", () => {
  const messages = intakeMessages();
  const baseline = shape(messages.en.queue);
  for (const lang of ["de", "fr", "it"]) {
    assert.deepEqual(shape(messages[lang].queue), baseline, lang);
    const walk = (value) => {
      if (typeof value === "string") assert.ok(value.trim(), lang);
      else Object.values(value).forEach(walk);
    };
    walk(messages[lang].queue);
  }
});

test("the queue popover and intake accessibility labels use localized copy", () => {
  const queue = read("features/queue.js");
  const intake = read("features/intake.js");
  assert.match(queue, /window\.VV_INTAKE_I18N\?\.\[window\.VV\?\.S\?\.lang\]\?\.queue/);
  assert.match(queue, /\$\{esc\(t\("staffKey"\)\)\}/);
  assert.match(queue, /\$\{esc\(t\("review"\)\)\}/);
  assert.match(queue, /\$\{esc\(t\("markCollected"\)\)\}/);
  assert.match(queue, /receiptCopy\(\)/);
  assert.match(intake, /aria-label="\$\{esc\(queueT\("bubble"\)\)\}"/);
});
