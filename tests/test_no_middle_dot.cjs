const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const roots = ["static", "app"];
const textAsset = /\.(?:css|html|js|json|md|py|svg|txt)$/i;
const forbidden = /\u00b7|&middot;/i;

function checkDirectory(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      checkDirectory(file);
      continue;
    }
    if (!textAsset.test(file)) continue;

    const content = fs.readFileSync(file, "utf8");
    assert.equal(forbidden.test(content), false, `${file} contains a middle-dot separator`);
  }
}

for (const root of roots) checkDirectory(root);
console.log("No middle-dot separators in app/ or static/ text assets");
