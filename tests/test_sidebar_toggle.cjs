const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "static/vv/index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "static/vv/emerald.css"), "utf8");

test("sidebar toggle uses a centered SVG chevron in desktop and mobile states", () => {
  assert.match(html, /<button id="sidebar-toggle"[^>]*><svg aria-hidden="true" viewBox="0 0 24 24"[^>]*><path d="m14\.5 5\.5-6\.5 6\.5 6\.5 6\.5"\s*\/><\/svg><\/button>/);
  assert.doesNotMatch(html, /id="sidebar-toggle"[^>]*>[^<]*[‹›]/);
  assert.match(css, /\.sidebar-toggle\s*\{[^}]*display:\s*grid;[^}]*place-items:\s*center;/s);
  assert.match(css, /\.sidebar-toggle\[aria-expanded="false"\]\s+svg\s*\{[^}]*rotate\(180deg\)/s);
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?\.sidebar-toggle\s+svg\s*\{[^}]*rotate\(90deg\)/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?\.sidebar-toggle\[aria-expanded="false"\]\s+svg\s*\{[^}]*rotate\(-90deg\)/);
});
