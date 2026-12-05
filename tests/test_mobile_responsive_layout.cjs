const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const emerald = fs.readFileSync(path.join(root, "static/vv/emerald.css"), "utf8");
const review = fs.readFileSync(path.join(root, "static/vv/app.css"), "utf8");
const kiosk = fs.readFileSync(path.join(root, "static/vv/kiosk.css"), "utf8");

test("intake actions move below the heading on phone widths", () => {
  const mobile = emerald.match(/@media\s*\(max-width:\s*600px\)\s*\{[\s\S]*?\.intake-header\s*\{([^}]*)\}[\s\S]*?\.intake-header-actions\s*\{([^}]*)\}/);
  assert.ok(mobile, "mobile intake header rules exist");
  assert.match(mobile[1], /display:\s*grid/);
  assert.match(mobile[1], /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(mobile[2], /justify-self:\s*end/);
});

test("narrow intake action leaves the floating Dosi launcher clear", () => {
  const mobile = emerald.match(/@media\s*\(max-width:\s*380px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(mobile, "narrow intake rules exist");
  assert.match(mobile[1], /\.intake-cta\s*\{[^}]*justify-content:\s*flex-start/);
  assert.match(mobile[1], /\.intake-cta \.btn\s*\{[^}]*width:\s*calc\(100%\s*-\s*70px\)/);
});

test("review date and vaccine labels stack at 320px without a fixed date column", () => {
  const mobile = review.match(/@media\s*\(max-width:\s*380px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(mobile, "narrow review layout exists");
  assert.match(mobile[1], /\.entry-main\s*\{[^}]*grid-template-columns:\s*20px\s+minmax\(0,\s*1fr\)\s+auto/s);
  assert.match(mobile[1], /\.entry \.c-date\s*\{[^}]*grid-row:\s*1/);
  assert.match(mobile[1], /\.entry \.c-vac\s*\{[^}]*grid-row:\s*2/);
});

test("kiosk header and settings use separate rows on phone widths", () => {
  const mobile = kiosk.match(/@media\s*\(max-width:\s*560px\)\s*\{([\s\S]*?)\n\}/g);
  assert.ok(mobile?.length, "mobile kiosk layout exists");
  const lastMobileBlock = mobile.at(-1);
  assert.match(lastMobileBlock, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(lastMobileBlock, /grid-template-rows:\s*auto\s+auto\s+1fr/);
  assert.ok(kiosk.indexOf(".kiosk-body .kiosk-settings:not([hidden])") < kiosk.lastIndexOf(lastMobileBlock), "mobile overrides follow the base header rules");
});
