// tokens.json -> tokens.css (+ prototype copy) and a contrast report.
// Run: node _tools/build-tokens.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const T = JSON.parse(fs.readFileSync(path.join(ROOT, "design-system/tokens.json"), "utf8"));

const lines = [];
const walk = (obj, prefix) => {
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith("$")) continue;
    if (v && typeof v === "object" && "$value" in v) lines.push(`  --br-${prefix}${k}: ${v.$value};`);
    else if (v && typeof v === "object") walk(v, `${prefix}${k}-`);
  }
};
walk(T, "");
const fonts = `@font-face { font-family: "Inter Var"; font-style: normal; font-weight: 100 900; font-display: swap;
  src: url("../assets/fonts/inter-latin-wght-normal.woff2") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Inter Var"; font-style: normal; font-weight: 100 900; font-display: swap;
  src: url("../assets/fonts/inter-latin-ext-wght-normal.woff2") format("woff2"); unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-weight: 400; font-display: swap; src: url("../assets/fonts/ibm-plex-mono-latin-400-normal.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-weight: 500; font-display: swap; src: url("../assets/fonts/ibm-plex-mono-latin-500-normal.woff2") format("woff2"); }
`;
const css = `/* GENERATED from tokens.json by _tools/build-tokens.mjs – do not edit by hand. */\n${fonts}\n:root {\n${lines.join("\n")}\n}\n`;
fs.writeFileSync(path.join(ROOT, "design-system/tokens.css"), css);
// prototype gets its own copy with font paths relative to prototype/
fs.mkdirSync(path.join(ROOT, "prototype/assets/fonts"), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "assets/fonts")).filter((f) => f.endsWith(".woff2")))
  fs.copyFileSync(path.join(ROOT, "assets/fonts", f), path.join(ROOT, "prototype/assets/fonts", f));
fs.writeFileSync(path.join(ROOT, "prototype/tokens.css"), css.replaceAll("../assets/fonts/", "assets/fonts/"));

// ---- contrast report (WCAG 2.x relative luminance) ----
const hex = (h) => h.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255);
const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const L = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const c = (k) => T.color[k].$value, s = (k) => T.state[k].$value, m = (k) => T.material[k].$value;
const checks = [
  ["white on brand (top bar)", "#FFFFFF", c("brand"), 4.5], ["white on brand-deep", "#FFFFFF", c("brand-deep"), 4.5],
  ["ink on surface", c("ink"), c("surface"), 4.5], ["ink on canvas", c("ink"), c("canvas"), 4.5],
  ["ink-2 on surface", c("ink-2"), c("surface"), 4.5], ["ink-2 on canvas", c("ink-2"), c("canvas"), 4.5],
  ["ink-3 on surface", c("ink-3"), c("surface"), 4.5], ["ink-3 on canvas", c("ink-3"), c("canvas"), 4.5],
  ["ink-3 on surface-sunken", c("ink-3"), c("surface-sunken"), 4.5],
  ["white on ink (primary button)", "#FFFFFF", c("ink"), 4.5], ["link on surface", c("link"), c("surface"), 4.5],
  ["line-strong on surface (control edge)", c("line-strong"), c("surface"), 3], ["focus on surface", c("focus"), c("surface"), 3],
  ["focus on canvas", c("focus"), c("canvas"), 3], ["white on stage", "#FFFFFF", c("stage"), 4.5],
  ["white on opaque-dark", "#FFFFFF", m("opaque-dark"), 4.5], ["ink on opaque-light", c("ink"), m("opaque-light"), 4.5],
  ...["pending", "corrected", "confirmed", "unknown", "error", "action", "sim"].flatMap((k) => [
    [`${k}-fg on ${k}-bg`, s(`${k}-fg`), s(`${k}-bg`), 4.5],
    [`${k}-fg on surface`, s(`${k}-fg`), c("surface"), 4.5],
    [`${k}-edge on surface (indicator)`, s(`${k}-edge`), c("surface"), 3],
  ]),
];
// glass composited over worst-case backgrounds (blur averages, it does not darken)
const rgba = (v) => v.match(/[\d.]+/g).map(Number);
const toHex = (a) => "#" + a.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const over = (v, bg) => { const [r, g, b, a] = rgba(v); const B = hex(bg).map((x) => x * 255); return toHex([r, g, b].map((c, i) => a * c + (1 - a) * B[i])); };
checks.push(
  ["white on glass-dark over WHITE paper (worst)", "#FFFFFF", over(m("glass-dark"), "#FFFFFF"), 4.5],
  ["white on glass-dark over booklet paper #EFE9DC", "#FFFFFF", over(m("glass-dark"), "#EFE9DC"), 4.5],
  ["white on glass-dark-elevated over WHITE", "#FFFFFF", over(m("glass-dark-elevated"), "#FFFFFF"), 4.5],
  ["ink on glass-light over BLACK (worst)", c("ink"), over(m("glass-light"), "#000000"), 4.5],
  ["white on glass-brand over WHITE (worst)", "#FFFFFF", over(m("glass-brand"), "#FFFFFF"), 4.5],
);
let rows = "| Pair | Ratio | Needed | Result |\n|---|---:|---:|---|\n", fails = 0;
for (const [name, fg, bg, need] of checks) {
  const r = ratio(fg, bg); const ok = r >= need; if (!ok) fails++;
  rows += `| ${name} (${fg} / ${bg}) | ${r.toFixed(2)} | ${need} | ${ok ? "pass" : "**FAIL**"} |\n`;
}
fs.writeFileSync(path.join(ROOT, "design-system/contrast-report.md"),
  `---\ntype: report\nlast_updated: 2026-12-04\ntags: [hackathon, accessibility]\n---\n\n# Contrast report (generated)\n\nComputed from \`tokens.json\` with the WCAG 2.x relative-luminance formula. Solid colors plus glass composited over worst-case backgrounds (blur averages colour; it does not add contrast).\n\n${rows}\nFailures: ${fails}\n`);
console.log(`tokens.css: ${lines.length} vars · contrast fails: ${fails}`);
