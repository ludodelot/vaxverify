// Builds assets/icons/catalog.html: every icon at 16/20/24 px, on light, stage (dark) and glass, plus states.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const M = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/icons/icons.json"), "utf8"));
const inline = (f) => fs.readFileSync(path.join(ROOT, "assets/icons", f), "utf8").replace(/<!--.*?-->\n?/s, "").trim();
const rows = M.icons.map((i) => {
  const svg = inline(i.file);
  const sz = (n) => svg.replace("<svg ", `<svg width="${n}" height="${n}" aria-hidden="true" `);
  return `<tr><th scope="row"><code>${i.name}</code>${i.origin === "original" ? ' <span class="orig">eigen</span>' : ""}</th>
    <td>${sz(16)}</td><td>${sz(20)}</td><td>${sz(24)}</td><td class="dark">${sz(20)}</td><td class="glass">${sz(20)}</td>
    <td class="dis">${sz(20)}</td><td>${i.task_de}</td><td><code>${i.lucide_id || "—"}</code></td></tr>`;
}).join("\n");
const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Icon-Katalog · Booklet Reader</title><link rel="stylesheet" href="../../design-system/tokens.css">
<style>
body{margin:0;padding:32px 24px;font:15px/1.5 var(--br-font-family-ui);color:var(--br-color-ink);background:var(--br-color-canvas)}
h1{font-size:26px;margin:0}p{color:var(--br-color-ink-2);max-width:72ch}
.brand{display:flex;gap:16px;align-items:center;margin:20px 0}.brand img{width:64px;height:64px}
table{border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;box-shadow:var(--br-shadow-1);width:100%;max-width:1200px}
th,td{padding:8px 12px;border-bottom:1px solid var(--br-color-line);text-align:left;vertical-align:middle;font-size:14px}
thead th{font-size:12.5px;color:var(--br-color-ink-3);font-weight:600;background:var(--br-color-surface-sunken)}
td svg{display:block;color:var(--br-color-ink)}.dark{background:var(--br-color-stage)}.dark svg{color:#fff}
.glass{background:linear-gradient(135deg,#d9d2c4,#8b7f6b);}.glass svg{color:#fff;background:rgba(20,21,24,.56);border-radius:999px;padding:8px;box-sizing:content-box}
.dis svg{color:var(--br-color-ink-3);opacity:.55}.orig{font-size:11.5px;font-weight:600;padding:1px 6px;border-radius:999px;background:var(--br-state-corrected-bg);color:var(--br-state-corrected-fg)}
code{font-family:var(--br-font-family-data);font-size:13px}.states{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 28px}
.st{display:inline-flex;gap:6px;align-items:center;padding:4px 12px 4px 8px;border-radius:999px;font-weight:600;font-size:13px}
.st svg{width:16px;height:16px}
</style></head><body>
<h1>Icon-Katalog</h1>
<p>${M.icons.length} Icons, abgeleitet aus Aufgaben im Ablauf. Basis: Lucide 0.468.0 (ISC), Strich 2 px auf 24er-Raster, <code>currentColor</code>. Vier eigene Stücke: Ausweis mit Schweizerkreuz, Fundstelle, korrigiert, Vergleich. Icons sind dekorativ (<code>aria-hidden</code>); der zugängliche Name steht im Button-Text oder in <code>.sr-only</code>.</p>
<div class="brand"><img src="brand-mark.svg" alt="Marke: Ausweis mit Schweizerkreuz"><img src="booklet-cover.svg" alt="Leerer Zustand: geschlossener Impfausweis"><span>Marke und Illustration (eigen). Kreuz mit Armlänge = 7/6 Armbreite; nicht das Bundeswappen.</span></div>
<h2>Zustände: Form + Text, nicht nur Farbe</h2>
<div class="states">
<span class="st" style="color:var(--br-state-pending-fg);background:var(--br-state-pending-bg)">${inline("state-pending.svg").replace("<svg ", '<svg aria-hidden="true" ')}Prüfen</span>
<span class="st" style="color:var(--br-state-corrected-fg);background:var(--br-state-corrected-bg)">${inline("state-corrected.svg").replace("<svg ", '<svg aria-hidden="true" ')}Korrigiert</span>
<span class="st" style="color:var(--br-state-confirmed-fg);background:var(--br-state-confirmed-bg)">${inline("state-confirmed.svg").replace("<svg ", '<svg aria-hidden="true" ')}Bestätigt</span>
<span class="st" style="color:var(--br-state-unknown-fg);background:var(--br-state-unknown-bg);border:1px dashed var(--br-state-unknown-edge)">${inline("state-unknown.svg").replace("<svg ", '<svg aria-hidden="true" ')}Unbekannt</span>
<span class="st" style="color:var(--br-state-error-fg);background:var(--br-state-error-bg)">${inline("state-error.svg").replace("<svg ", '<svg aria-hidden="true" ')}Fehler</span>
</div>
<table><thead><tr><th>Name</th><th>16</th><th>20</th><th>24</th><th>Bühne</th><th>Glas</th><th>inaktiv</th><th>Aufgabe</th><th>Lucide-ID</th></tr></thead><tbody>
${rows}
</tbody></table>
<h2>Verwendung</h2>
<pre><code>&lt;button class="btn"&gt;&lt;svg class="ic" aria-hidden="true"&gt;&lt;use href="#i-confirm"/&gt;&lt;/svg&gt;Bestätigen&lt;/button&gt;
&lt;button class="icon-btn"&gt;&lt;svg class="ic" aria-hidden="true"&gt;&lt;use href="#i-zoom-in"/&gt;&lt;/svg&gt;&lt;span class="sr-only"&gt;Vergrössern&lt;/span&gt;&lt;/button&gt;</code></pre>
</body></html>`;
fs.writeFileSync(path.join(ROOT, "assets/icons/catalog.html"), html);
console.log("catalog.html written");
