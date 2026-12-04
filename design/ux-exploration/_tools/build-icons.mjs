// Builds the Booklet Reader exploration icon set.
// Base family: Lucide 0.468.0 (ISC) read from a local node_modules copy; 4 original pieces.
// Output: assets/icons/*.svg, assets/icons/icons.json, prototype/assets/icons.svg (sprite).
// Run: node _tools/build-icons.mjs  (from the UX_UI_Exploration folder)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LUCIDE = process.env.LUCIDE_DIR; // e.g. <node_modules>/lucide-react/dist/esm/icons (lucide-react 0.468.0)
if (!LUCIDE) throw new Error("Set LUCIDE_DIR to lucide-react/dist/esm/icons");

// name -> [source, lucide id | null, task in the flow]
const INVENTORY = [
  ["capture", "camera", "Foto mit der Kamera aufnehmen (mobil)"],
  ["upload", "upload", "Bild vom Gerät laden"],
  ["image", "file-image", "Geladene Seite / Bildquelle"],
  ["retake", "rotate-ccw", "Foto erneut aufnehmen"],
  ["rotate", "rotate-cw", "Bild um 90° drehen"],
  ["reading", "scan-line", "Lesen läuft"],
  ["fit", "scan", "Ganze Seite einpassen"],
  ["zoom-in", "zoom-in", "Vergrössern"],
  ["zoom-out", "zoom-out", "Verkleinern"],
  ["edit", "pencil", "Eintrag korrigieren"],
  ["confirm", "check", "Eintrag bestätigen"],
  ["add", "plus", "Eintrag manuell hinzufügen"],
  ["delete", "trash-2", "Eintrag entfernen"],
  ["prev", "chevron-left", "Vorheriger Eintrag"],
  ["next", "chevron-right", "Nächster Eintrag"],
  ["disclosure", "chevron-down", "Details auf-/zuklappen"],
  ["next-action", "arrow-right", "Nächster Schritt"],
  ["language", "languages", "Sprache wechseln"],
  ["date", "calendar", "Datumsfeld"],
  ["person", "user", "Angaben zur Person"],
  ["sources", "book-open-text", "Quellen anzeigen"],
  ["calculation", "calculator", "Berechnung anzeigen"],
  ["info", "info", "Hinweis"],
  ["warning", "triangle-alert", "Warnung / Konflikt"],
  ["offline", "server-off", "Lokaler Dienst nicht verfügbar"],
  ["local-only", "shield-check", "Nur lokal, nichts gespeichert"],
  ["clear-session", "eraser", "Sitzung löschen"],
  ["recalculate", "refresh-cw", "Neu berechnen"],
  ["close", "x", "Schliessen"],
  ["external", "external-link", "Quelle extern öffnen"],
  ["clinical", "syringe", "Achse: klinischer Status"],
  ["canton", "map-pin", "Achse: kantonale Zulassung"],
  ["coverage", "receipt-text", "Achse: Kostenübernahme"],
  ["keyboard", "keyboard", "Tastenkürzel"],
  ["ask", "message-circle-question", "Assistent öffnen: Fragen zum Ergebnis"],
  ["send", "send-horizontal", "Frage senden"],
  ["patient", "user-round", "Erklärung für die Person"],
  ["transparency", "contrast", "Transparenz reduzieren"],
  ["state-pending", "circle-dashed", "Status: offen (zu prüfen)"],
  ["state-confirmed", "circle-check", "Status: bestätigt"],
  ["state-unknown", "circle-help", "Status: unbekannt"],
  ["state-error", "circle-x", "Status: Fehler"],
  // Original pieces (own work for this exploration)
  ["booklet", null, "Impfausweis (Identität, leerer Zustand)"],
  ["locate-entry", null, "Fundstelle des Eintrags auf dem Bild"],
  ["state-corrected", null, "Status: korrigiert, noch nicht bestätigt"],
  ["compare", null, "Bild und Daten nebeneinander vergleichen"],
];

const CUSTOM = {
  booklet: `<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 2.5v19"/><path d="M13.75 9v6"/><path d="M10.75 12h6"/>`,
  "locate-entry": `<path d="M3 8V5a2 2 0 0 1 2-2h3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M21 16v3a2 2 0 0 1-2 2h-3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><rect x="6.5" y="9.5" width="11" height="5" rx="1"/>`,
  "state-corrected": `<circle cx="12" cy="12" r="10"/><path d="M14.2 7.8l2 2L10.4 15.6 8 16l.4-2.4z"/>`,
  compare: `<rect x="2" y="4" width="9" height="16" rx="2"/><path d="M2 16l3.5-3.5L9 16"/><circle cx="7" cy="8.5" r="1.25"/><path d="M15 8h6"/><path d="M15 12h6"/><path d="M15 16h4"/>`,
};

const ATTR = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

function lucideInner(id) {
  const src = fs.readFileSync(path.join(LUCIDE, `${id}.js`), "utf8");
  const m = src.match(/createLucideIcon\(\s*"[^"]+",\s*(\[[\s\S]*?\])\s*\);/);
  if (!m) throw new Error(`cannot parse ${id}`);
  const nodes = Function(`return ${m[1]}`)();
  return nodes.map(([tag, attrs]) => {
    const a = Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ");
    return `<${tag} ${a}/>`;
  }).join("");
}

const outDir = path.join(ROOT, "assets/icons");
const manifest = [];
let sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n`;
for (const [name, lucide, task] of INVENTORY) {
  const inner = lucide ? lucideInner(lucide) : CUSTOM[name];
  const origin = lucide ? `Lucide ${lucide} (v0.468.0, ISC)` : "Original – Booklet Reader UX exploration 2026-12-04";
  const svg = `<!-- ${name} · ${origin} -->\n<svg ${ATTR}>${inner}</svg>\n`;
  fs.writeFileSync(path.join(outDir, `${name}.svg`), svg);
  sprite += `<symbol id="i-${name}" viewBox="0 0 24 24">${inner}</symbol>\n`;
  manifest.push({ name, file: `${name}.svg`, origin: lucide ? "lucide" : "original", lucide_id: lucide, task_de: task });
}
sprite += `</svg>\n`;
fs.writeFileSync(path.join(outDir, "icons.json"), JSON.stringify({ stroke_width: 2, grid: 24, icons: manifest }, null, 2));
fs.writeFileSync(path.join(ROOT, "prototype/assets/icons.svg"), sprite);
fs.writeFileSync(path.join(ROOT, "prototype/assets/icons-sprite.js"),
  `// Inline sprite so the prototype also works from file:// without fetch.\ndocument.addEventListener("DOMContentLoaded",()=>{const d=document.createElement("div");d.innerHTML=${JSON.stringify(sprite)};document.body.prepend(d.firstElementChild);});\n`);
console.log(`${manifest.length} icons (${manifest.filter((i) => i.origin === "original").length} original)`);
