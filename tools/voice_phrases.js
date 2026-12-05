// Lists every fixed line Dosi says in the learning section (DE/FR/IT/EN + the English rule texts)
// into static/vv/assets/voice/phrases.json, the input of tools/build_voice.py.
// Run again after changing the rule sheet or Dosi's texts:  node tools/voice_phrases.js
// Needs Playwright (pre-installed in the dev container; elsewhere: npm i -g playwright).
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

(async () => {
  const root = path.resolve(__dirname, "..");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("file://" + path.join(root, "static/vv/index.html"));
  await page.waitForFunction(() => window.VVX?.learningChat?.voicePhrases && window.TEAM?.rules && window.VV?.S);
  const phrases = await page.evaluate(() => window.VVX.learningChat.voicePhrases());
  await browser.close();
  const out = path.join(root, "static/vv/assets/voice/phrases.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(phrases, null, 1) + "\n");
  const chars = phrases.reduce((n, p) => n + p.text.length, 0);
  console.log(`${phrases.length} lines, ${chars} characters -> ${path.relative(root, out)}`);
})().catch((e) => { console.error(e); process.exit(1); });
