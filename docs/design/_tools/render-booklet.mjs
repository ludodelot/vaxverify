// Renders the fictional booklet SVG to a JPG "photo" with local Chromium (Playwright).
// NODE_PATH must point to a node_modules that contains playwright (nothing is installed here).
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const svg = path.join(ROOT, "prototype/assets/booklet-demo.svg");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(svg).href);
await page.screenshot({ path: path.join(ROOT, "prototype/assets/booklet-demo.jpg"), type: "jpeg", quality: 86 });
await browser.close();
console.log("booklet-demo.jpg rendered");
