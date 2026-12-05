import fs from "node:fs";

const source = fs.readFileSync("static/vv/assets/swiss-map.js", "utf8");
const assignment = "window.SWISS_MAP = ";
const start = source.indexOf(assignment);
if (start < 0) throw new Error("Could not find the generated Switzerland map data.");
const data = JSON.parse(source.slice(start + assignment.length).trim().replace(/;\s*$/, ""));

const all = Object.entries(data.dots).flatMap(([canton, points]) => points.map(([x, y]) => ({ canton, x, y })));
const rowStep = data.step * Math.sqrt(3) / 2;
const sampled = all.filter(({ x, y }) => {
  const row = Math.round((y - data.step / 2) / rowStep);
  const offset = row % 2 ? data.step : data.step / 2;
  const column = Math.round((x - offset) / data.step);
  return row % 2 === 0 && column % 2 === 0;
});

// Preserve the small urban cantons if the regular thinning leaves one empty.
const represented = new Set(sampled.map(({ canton }) => canton));
for (const [canton, points] of Object.entries(data.dots)) {
  if (!represented.has(canton) && points.length) {
    const [x, y] = points[Math.floor(points.length / 2)];
    sampled.push({ canton, x, y });
  }
}

let seed = 20261205;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const order = sampled.map((_, i) => i);
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}
const highlightedCount = Math.round(sampled.length * 0.63);
const highlighted = new Set(order.slice(0, highlightedCount));

function person({ x, y }, active) {
  const color = active ? "#bde0ca" : "#527367";
  const opacity = active ? "1" : "0.64";
  return `<g fill="${color}" opacity="${opacity}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle cy="-2.4" r="1.45"/><path d="M-3.4 5.4V4.1a3.4 3.4 0 0 1 6.8 0v1.3Z"/></g>`;
}

const people = sampled.map((point, i) => person(point, highlighted.has(i))).join("");
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${data.w} ${data.h}" role="img" aria-labelledby="map-title map-description">
  <title id="map-title">Switzerland formed by people, with 63 percent highlighted</title>
  <desc id="map-description">An illustrative national graphic, not a map of individual survey responses or canton-level results. Exactly ${highlightedCount} of ${sampled.length} person figures are highlighted, rounded to 63 percent.</desc>
  <metadata>Swiss boundary and canton geometry: Bundesamt für Statistik (BFS), GEOSTAT 2024, via swiss-maps 4.5.0. Projection follows the source generator: equirectangular, scaled at 46.8 degrees north. Person icons are a presentation illustration; highlighted share is rounded to 63 percent and is not geographically mapped survey data.</metadata>
  <g aria-hidden="true">${people}</g>
</svg>
`;
fs.mkdirSync("final_pitch_deck/assets/visual", { recursive: true });
fs.writeFileSync("final_pitch_deck/assets/visual/switzerland-people-63.svg", svg);
console.log(`Wrote ${sampled.length} people; ${highlightedCount} highlighted (${(highlightedCount / sampled.length * 100).toFixed(1)}%).`);
