// Automated checks on the prototype (local Chromium + local axe-core). Writes _tools/validation-results.json.
// NODE_PATH must contain playwright and axe-core.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = (p, q = "") => pathToFileURL(path.join(ROOT, p)).href + q;
const out = { axe: [], keyboard: [], targets: [], overflow: [], network: [], errors: [] };
const browser = await chromium.launch();

async function page(w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!opts.touch, isMobile: !!opts.touch, reducedMotion: opts.rm ? "reduce" : "no-preference" });
  await ctx.route(/^https?:/, (r) => { out.network.push(r.request().url()); r.abort(); });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => out.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && out.errors.push(m.text()));
  return { p, ctx };
}
async function axe(name, p) {
  await p.addScriptTag({ content: AXE });
  const r = await p.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  });
  out.axe.push({ name, violations: r });
}

// 1 · axe on each view/state, DE + FR (+ IT/EN on review)
const states = [
  ["empty DE", "prototype/index.html", "?sc=empty"],
  ["reading DE", "prototype/index.html", "?sc=reading"],
  ["error FR", "prototype/index.html", "?sc=error&lang=fr"],
  ["offline DE", "prototype/index.html", "?sc=offline"],
  ["review DE sel 4", "prototype/index.html", "?sc=partial&sel=4"],
  ["review FR no-coords", "prototype/index.html", "?sc=partial&sel=8&coords=none&lang=fr"],
  ["review IT", "prototype/index.html", "?sc=partial&sel=8&lang=it"],
  ["review EN", "prototype/index.html", "?sc=partial&sel=5&lang=en"],
  ["facts DE", "prototype/index.html", "?sc=partial&prep=confirmed&facts=sample&view=facts"],
  ["results DE + assistant", "prototype/index.html", "?sc=partial&prep=confirmed&facts=sample&results=1&view=results&ask=missing,why"],
  ["results FR stale", "prototype/index.html", "?sc=partial&prep=confirmed&facts=sample&results=1&stale=1&view=results&lang=fr"],
  ["concept B review", "concepts/concept-b-fokus/review.html", ""],
  ["concept B results FR", "concepts/concept-b-fokus/results.html", "?lang=fr"],
  ["icon catalog", "assets/icons/catalog.html", ""],
];
for (const [name, f, q] of states) {
  const { p, ctx } = await page(1440, 900);
  await p.goto(url(f, q)); await p.waitForTimeout(700);
  // open details so their content is checked too
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await axe(name, p); await ctx.close();
}

// 2 · keyboard walkthrough (no mouse)
{
  const { p, ctx } = await page(1440, 900);
  const log = (step, ok, info = "") => out.keyboard.push({ step, ok, info });
  await p.goto(url("prototype/index.html", "?sc=empty")); await p.waitForTimeout(400);
  // Tab until the sample button is focused
  let found = false;
  for (let i = 0; i < 25 && !found; i++) { await p.keyboard.press("Tab"); found = await p.evaluate(() => document.activeElement?.dataset?.act === "sample"); }
  log("reach «Fiktives Beispiel laden» with Tab", found);
  await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  log("Enter loads sample, focus moves to «Ausweis lesen»", await p.evaluate(() => document.activeElement?.dataset?.act === "read"));
  await p.keyboard.press("Enter"); await p.waitForTimeout(4200);
  log("reading finishes and opens review", await p.evaluate(() => location.hash === "#review"));
  const open0 = await p.evaluate(() => window.__proto.S.entries.filter((e) => e.review === "open").length);
  const sel0 = await p.evaluate(() => window.__proto.S.sel);
  await p.evaluate(() => document.querySelector(".entry.is-sel .entry-main").focus());
  const vis = await p.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2; });
  log("focus indicator visible on selected entry (outline ≥2px)", vis);
  await p.keyboard.press("ArrowDown"); await p.waitForTimeout(150);
  log("ArrowDown moves selection", await p.evaluate((s) => window.__proto.S.sel === s + 1, sel0));
  await p.keyboard.press("ArrowUp"); await p.waitForTimeout(150);
  await p.keyboard.press("e"); await p.waitForTimeout(100);
  log("E focuses the date field", await p.evaluate(() => document.activeElement?.dataset?.k === "date"));
  await p.keyboard.press("Escape");
  await p.evaluate(() => document.querySelector(".entry.is-sel .entry-main").focus());
  await p.keyboard.press("Enter"); await p.waitForTimeout(250);
  const open1 = await p.evaluate(() => window.__proto.S.entries.filter((e) => e.review === "open").length);
  log("Enter confirms selected entry", open1 === open0 - 1, `${open0} → ${open1}`);
  log("focus moves to next open entry", await p.evaluate(() => document.activeElement?.classList.contains("entry-main") && document.activeElement.closest(".entry").classList.contains("is-sel")));
  log("live region announced", await p.evaluate(() => new Promise((r) => setTimeout(() => r(document.querySelector("#live").textContent.length > 0), 80))));
  await p.keyboard.press("?"); await p.waitForTimeout(150);
  log("? opens shortcuts dialog", await p.evaluate(() => document.querySelector("#dlg-kbd").open));
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  log("Escape closes dialog and returns focus", await p.evaluate(() => !document.querySelector("#dlg-kbd").open && document.activeElement !== document.body));
  // correct a date via keyboard
  await p.evaluate(() => { const i = window.__proto.S.entries.findIndex((e) => e.row === 8); document.querySelector(`[data-sel="${i}"]`).click(); });
  await p.waitForTimeout(200); await p.keyboard.press("e"); await p.keyboard.press("Meta+A"); await p.keyboard.type("02.07.2025"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  log("typing a date + Enter marks entry corrected", await p.evaluate(() => { const e = window.__proto.S.entries.find((x) => x.row === 8); return e.date === "2025-07-02"; }));
  await p.keyboard.type("31.02.2020"); // into whichever field still focused? ensure date field
  await p.evaluate(() => { const el = document.querySelector("#f-date-8"); el.value = "31.02.2020"; el.dispatchEvent(new Event("change", { bubbles: true })); });
  await p.waitForTimeout(150);
  log("invalid date shows error and disables confirm", await p.evaluate(() => document.querySelector("#f-date-8")?.getAttribute("aria-invalid") === "true" && document.querySelector('[data-fk="confirm-8"]').disabled));
  // language switch keeps work
  await p.evaluate(() => document.querySelector('[data-lang="fr"]').click()); await p.waitForTimeout(150);
  log("switching to FR keeps corrections and state", await p.evaluate(() => window.__proto.S.entries.find((x) => x.row === 8)._dateErr === true && document.documentElement.lang === "fr"));
  await ctx.close();
}

// 3 · touch targets on phone (frequent controls)
{
  const { p, ctx } = await page(390, 844, { touch: true });
  for (const q of ["?sc=partial&sel=8", "?sc=partial&prep=confirmed&facts=sample&view=facts", "?sc=partial&prep=confirmed&facts=sample&results=1&view=results"]) {
    await p.goto(url("prototype/index.html", q)); await p.waitForTimeout(800);
    const small = await p.evaluate(() => [...document.querySelectorAll("button, a[href], input[type=radio] + span, select, input.input, label.btn")].filter((el) => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") return false;
      if (el.closest("dialog:not([open]), [hidden]")) return false; return r.height < 44 || r.width < 24;
    }).map((el) => `${el.tagName.toLowerCase()}${el.dataset.act ? "[" + el.dataset.act + "]" : ""}${el.className ? "." + String(el.className).split(" ")[0] : ""} ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)} «${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24)}»`));
    out.targets.push({ q, under44: small });
  }
  await ctx.close();
}

// 4 · overflow at sizes and 200 % zoom
// 200 % browser zoom == CSS viewport halved (CSS `zoom` would not trigger media queries)
for (const [w, h, q, z] of [[1440, 900, "?sc=partial&sel=8", 1], [1100, 800, "?sc=partial&sel=8&lang=fr", 1], [768, 1024, "?sc=partial&sel=8", 1], [390, 844, "?sc=partial&sel=8", 1], [720, 450, "?sc=partial&sel=8&lang=fr", 2], [640, 400, "?sc=partial&prep=confirmed&facts=sample&results=1&view=results&lang=fr", 2]]) {
  const { p, ctx } = await page(w, h);
  await p.goto(url("prototype/index.html", q)); await p.waitForTimeout(600);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const topbarOverflow = await p.evaluate(() => { const t = document.querySelector("#topbar"); return [...t.querySelectorAll("*")].some((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1; }); });
  out.overflow.push({ w, h, q, zoomEquivalent: z, horizontalOverflowPx: ov, topbarOverflow });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(ROOT, "_tools/validation-results.json"), JSON.stringify(out, null, 2));
const axeN = out.axe.reduce((a, s) => a + s.violations.length, 0);
console.log(`axe states: ${out.axe.length}, violations: ${axeN}`);
out.axe.filter((s) => s.violations.length).forEach((s) => console.log(" ", s.name, s.violations.map((v) => `${v.id}(${v.impact},${v.n}) ${v.sample[0]}`).join(" | ")));
out.keyboard.forEach((k) => console.log(k.ok ? "PASS" : "FAIL", k.step, k.info));
out.targets.forEach((t) => console.log("targets <44", t.q, t.under44.length, t.under44.slice(0, 8).join("; ")));
out.overflow.forEach((o) => console.log("overflow", o.w, "zoom", o.zoomEquivalent, o.horizontalOverflowPx, "topbar", o.topbarOverflow));
console.log("network:", out.network.length, "errors:", out.errors.length, out.errors.slice(0, 3));
