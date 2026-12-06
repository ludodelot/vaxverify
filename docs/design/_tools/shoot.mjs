// Screenshot runner (local Chromium via Playwright, no network).
// Usage: NODE_PATH=<node_modules with playwright> node _tools/shoot.mjs <jobs.json> [filter]
// jobs.json: [{ "page": "prototype/index.html", "q": "?sc=partial&sel=8", "w": 1440, "h": 900, "out": "previews/x.png",
//               "zoom": 1, "full": false, "reducedMotion": false, "clickSel": ".foo", "keys": ["Tab"] }]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).filter((j) => !process.argv[3] || j.out.includes(process.argv[3]));
const browser = await chromium.launch();
const problems = [];
for (const j of jobs) {
  const ctx = await browser.newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: j.dpr || 1,
    reducedMotion: j.reducedMotion ? "reduce" : "no-preference", hasTouch: !!j.touch, isMobile: !!j.touch });
  await ctx.route(/^https?:/, (r) => { problems.push(`${j.out}: blocked network ${r.request().url()}`); r.abort(); });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(`${j.out}: console ${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${j.out}: pageerror ${e.message}`));
  await page.goto(pathToFileURL(path.join(ROOT, j.page)).href + (j.q || ""));
  if (j.zoom && j.zoom !== 1) await page.evaluate((z) => (document.documentElement.style.zoom = z), j.zoom);
  await page.waitForTimeout(j.wait ?? 450);
  for (const s of j.clicks || []) { await page.click(s); await page.waitForTimeout(250); }
  for (const k of j.keys || []) { await page.keyboard.press(k); await page.waitForTimeout(120); }
  if (j.eval) await page.evaluate(j.eval);
  await page.waitForTimeout(j.after ?? 350);
  fs.mkdirSync(path.dirname(path.join(ROOT, j.out)), { recursive: true });
  await page.screenshot({ path: path.join(ROOT, j.out), fullPage: !!j.full });
  const hs = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (hs > 0) problems.push(`${j.out}: horizontal overflow ${hs}px`);
  await ctx.close();
  console.log("ok", j.out);
}
await browser.close();
console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "no console errors, no network, no horizontal overflow");
