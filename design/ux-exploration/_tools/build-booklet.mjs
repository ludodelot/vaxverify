// Generates a FICTIONAL vaccination booklet spread (no real person, doctor or batch)
// plus the simulated row regions used only by the prototype.
// Output: prototype/assets/booklet-demo.svg, prototype/assets/booklet-regions.js
// The JPG "photo" is rendered from the SVG by _tools/shoot.mjs (Chromium).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1600, H = 1100, ROT = -1.2, CX = 800, CY = 550;
const INK = "#1f2c6e", HAND = "'Bradley Hand', 'Noteworthy', 'Marker Felt', cursive";
const PRINT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

let s = [];
const regions = {};
const add = (x) => s.push(x);

function section(x, y, titleDe, titleFr, rows) {
  add(`<text x="${x + 14}" y="${y}" font-family="${PRINT}" font-size="19" font-weight="700" fill="#2b2b2b">${titleDe}</text>`);
  add(`<text x="${x + 14}" y="${y + 20}" font-family="${PRINT}" font-size="14" fill="#6b665c">${titleFr}</text>`);
  const hy = y + 32;
  add(`<rect x="${x + 10}" y="${hy}" width="660" height="28" fill="#e6dfcf"/>`);
  const cols = [[x + 18, "Datum / Date"], [x + 188, "Impfstoff · Lot / Vaccin · Lot"], [x + 488, "Arzt · Stempel / Médecin"]];
  cols.forEach(([cx, t]) => add(`<text x="${cx}" y="${hy + 19}" font-family="${PRINT}" font-size="12.5" fill="#4d483f">${t}</text>`));
  for (let i = 0; i <= rows; i++) add(`<line x1="${x + 10}" y1="${hy + 28 + i * 68}" x2="${x + 670}" y2="${hy + 28 + i * 68}" stroke="#cfc6b3" stroke-width="1.2"/>`);
  [x + 180, x + 480].forEach((vx) => add(`<line x1="${vx}" y1="${hy}" x2="${vx}" y2="${hy + 28 + rows * 68}" stroke="#cfc6b3" stroke-width="1.2"/>`));
  return (i) => ({ x: x + 10, y: hy + 28 + i * 68, w: 660, h: 68 });
}
function hand(x, y, text, size = 30, rot = 0, extra = "") {
  add(`<text x="${x}" y="${y}" font-family="${HAND}" font-size="${size}" fill="${INK}" transform="rotate(${rot} ${x} ${y})" ${extra}>${text}</text>`);
}
function sticker(x, y, name, lot, rot = 0) {
  add(`<g transform="rotate(${rot} ${x} ${y})"><rect x="${x}" y="${y}" width="232" height="50" rx="3" fill="#fbfbf8" stroke="#d9d6cc" filter="url(#stk)"/>
    <text x="${x + 10}" y="${y + 21}" font-family="${PRINT}" font-size="16" font-weight="700" fill="#222">${name}</text>
    <text x="${x + 10}" y="${y + 40}" font-family="'Courier New', monospace" font-size="12.5" fill="#333">Lot ${lot}</text>
    ${Array.from({ length: 22 }, (_, i) => `<rect x="${x + 150 + i * 3.4}" y="${y + 28}" width="${i % 3 ? 1.4 : 2.2}" height="15" fill="#333"/>`).join("")}</g>`);
}
function stamp(x, y, rot = -8) {
  add(`<g transform="rotate(${rot} ${x} ${y})" opacity=".62"><rect x="${x}" y="${y}" width="150" height="44" rx="6" fill="none" stroke="#5b3f8c" stroke-width="2"/>
    <text x="${x + 75}" y="${y + 19}" text-anchor="middle" font-family="${PRINT}" font-size="11.5" font-weight="700" fill="#5b3f8c">PRAXIS MUSTERWEG</text>
    <text x="${x + 75}" y="${y + 35}" text-anchor="middle" font-family="${PRINT}" font-size="10.5" fill="#5b3f8c">Beispielstadt · fiktiv</text></g>`);
  add(`<path d="M${x + 20} ${y + 40} c 12 -22, 22 10, 34 -6 s 18 -14, 26 4 s 16 -10, 30 -2" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`);
}

// ---- left page ----
const L = 110, R = 810;
const tet = section(L, 150, "Tetanus · Diphtherie · Pertussis", "Tétanos · Diphtérie · Coqueluche", 3);
const flu = section(L, 448, "Grippe / Influenza", "Grippe saisonnière", 5);
// ---- right page ----
const tbe = section(R, 150, "FSME", "Encéphalite à tiques", 2);
const pne = section(R, 380, "Pneumokokken", "Pneumocoques", 1);
const zos = section(R, 542, "Herpes zoster", "Zona", 1);
const cov = section(R, 704, "Covid-19", "Covid-19", 1);

const reg = (id, r, page) => (regions[id] = { ...r, page });

// entry 1 – dT booster, sticker
let r = tet(0); reg(1, r, "left");
hand(r.x + 14, r.y + 46, "12.05.11", 31, -2); sticker(r.x + 184, r.y + 9, "Boostrix", "AC37B204AA", -1); stamp(r.x + 484, r.y + 12);
// entry 2 – flu sticker
r = flu(0); reg(2, r, "left");
hand(r.x + 14, r.y + 46, "19.10.22", 31, 1); sticker(r.x + 184, r.y + 9, "Vaxigrip Tetra", "V4K19-2", 1.5); stamp(r.x + 490, r.y + 10, 6);
// entry 3 – flu handwritten, no product
r = flu(1); reg(3, r, "left");
hand(r.x + 18, r.y + 46, "8.11.23", 31, -1); hand(r.x + 196, r.y + 46, "Grippe", 30, -2); stamp(r.x + 486, r.y + 12, -4);
// entry 4 – illegible (smudged + stain)
r = flu(2); reg(4, r, "left");
add(`<g filter="url(#smudge)">`); hand(r.x + 16, r.y + 44, "1?.1?.2?", 30, 2); hand(r.x + 196, r.y + 44, "Infl…", 30, 1); add(`</g>`);
add(`<ellipse cx="${r.x + 170}" cy="${r.y + 34}" rx="150" ry="46" fill="#8a5a2b" opacity=".16"/><ellipse cx="${r.x + 170}" cy="${r.y + 34}" rx="150" ry="46" fill="none" stroke="#7a4a1f" stroke-opacity=".22" stroke-width="3"/>`);
// entry 5 – TBE month-only date
r = tbe(0); reg(5, r, "right");
hand(r.x + 18, r.y + 46, "3/2019", 31, -1); hand(r.x + 196, r.y + 46, "Encepur", 30, -1); stamp(r.x + 486, r.y + 12, -6);
// entry 6 – TBE sticker
r = tbe(1); reg(6, r, "right");
hand(r.x + 14, r.y + 46, "14.04.19", 31, 1); sticker(r.x + 184, r.y + 9, "FSME-Immun", "NT8E77B", -1); stamp(r.x + 488, r.y + 10, 5);
// entry 7 – pneumococcal, year only, no type
r = pne(0); reg(7, r, "right");
hand(r.x + 24, r.y + 46, "2017", 32, -2); hand(r.x + 194, r.y + 46, "Pneumokokken", 29, -1); stamp(r.x + 486, r.y + 12, -3);
// entry 8 – zoster sticker, ambiguous 7 vs 2
r = zos(0); reg(8, r, "right");
hand(r.x + 14, r.y + 46, "02.0", 31, 0); add(`<path d="M${r.x + 76} ${r.y + 25} q 10 -4 18 -1 q -6 9 -12 22" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`);
hand(r.x + 98, r.y + 46, ".25", 31, 0); sticker(r.x + 184, r.y + 9, "Shingrix", "A9ZX2210", 1); stamp(r.x + 490, r.y + 12, 4);
// entry 9 – covid sticker
r = cov(0); reg(9, r, "right");
hand(r.x + 14, r.y + 46, "21.10.24", 31, -1); sticker(r.x + 184, r.y + 9, "Comirnaty", "HK0291", -1.5); stamp(r.x + 486, r.y + 10, -7);

const body = s.join("\n");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<!-- FICTIONAL booklet for the Booklet Reader UX exploration. No real person, practice or batch. -->
<defs>
  <radialGradient id="desk" cx="45%" cy="40%" r="80%"><stop offset="0" stop-color="#5c5a55"/><stop offset="1" stop-color="#262522"/></radialGradient>
  <linearGradient id="gutter" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <linearGradient id="light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>
  <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .35  0 0 0 .07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-opacity=".45"/></filter>
  <filter id="stk" x="-5%" y="-10%" width="110%" height="130%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-opacity=".18"/></filter>
  <filter id="smudge"><feGaussianBlur stdDeviation="2.4"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#desk)"/>
<g transform="rotate(${ROT} ${CX} ${CY})">
  <rect x="${L - 6}" y="64" width="1392" height="972" rx="10" fill="#efe9dc" filter="url(#shadow)"/>
  <rect x="${L - 6}" y="64" width="1392" height="972" rx="10" fill="#fff" filter="url(#paper)"/>
  <rect x="770" y="64" width="80" height="972" fill="url(#gutter)"/>
  <text x="${L + 14}" y="108" font-family="${PRINT}" font-size="13" letter-spacing="1.5" fill="#8a8273">IMPFAUSWEIS · CERTIFICAT DE VACCINATION</text>
  <text x="${R + 14}" y="108" font-family="${PRINT}" font-size="13" letter-spacing="1.5" fill="#8a8273">BEISPIEL, ANNA · 14.03.1957 · FIKTIV</text>
  <text x="440" y="1016" font-family="${PRINT}" font-size="13" fill="#8a8273">4</text>
  <text x="1150" y="1016" font-family="${PRINT}" font-size="13" fill="#8a8273">5</text>
${body}
  <rect x="${L - 6}" y="64" width="1392" height="972" rx="10" fill="url(#light)"/>
</g>
</svg>`;
fs.writeFileSync(path.join(ROOT, "prototype/assets/booklet-demo.svg"), svg);
fs.writeFileSync(path.join(ROOT, "prototype/assets/booklet-regions.js"),
  `// SIMULATED regions (prototype only). The current backend returns no image coordinates.\n` +
  `window.BOOKLET_SIM = ${JSON.stringify({ width: W, height: H, rotate: ROT, cx: CX, cy: CY, regions }, null, 1)};\n`);
console.log("booklet + regions written:", Object.keys(regions).length);
