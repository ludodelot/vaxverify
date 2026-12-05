// Run with node --test tests/test_booklet_reading.cjs. The real static/vv/features/booklet.js with a fake server.
// Regression: a scan that fails or reads nothing must show the server's reason and never a blank
// "Row 1 / no date / not recognised" entry.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function fixture(booklet, { fetch: fetchOverride, imageDecode } = {}) {
  const S = { pages: [], entries: [], original: {}, phase: "empty", page: 0, view: "photo" };
  const window = { VVX: { bookletText: (s) => s, scanSummaryText: () => "" },
                   VV: { S, render() {}, clone: (x) => structuredClone(x), announce() {} } };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const createdUrls = [];
  const revokedUrls = [];
  const context = vm.createContext({
    window, location: { hostname: "127.0.0.1" }, console: { ...console, error() {} }, setTimeout, clearTimeout,
    AbortController, FormData, File,
    URL: {
      createObjectURL: (file) => {
        const url = `blob:${createdUrls.length + 1}`;
        createdUrls.push({ file, url });
        return url;
      },
      revokeObjectURL: (url) => revokedUrls.push(url),
    },
    Image: class { decode() { return imageDecode ? imageDecode(this.src) : Promise.resolve(); } },
    document: { addEventListener() {}, querySelector: () => null },
    fetch: fetchOverride || (async (url) => (url === "/api/health" ? json(200, { java: { up: true } }) : booklet())),
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/booklet.js"), "utf8"), context);
  return { S, X: window.VVX, json, createdUrls, revokedUrls };
}

async function scan(booklet) {
  const f = fixture(() => booklet(f.json));
  await f.X.addBookletPhotos([new File(["x"], "B9_Wicki_p3-4.jpg", { type: "image/jpeg" })]);
  await f.X.scanBooklet();
  return f.S;
}

test("a reader error shows the server's reason and adds no row", async () => {
  const S = await scan((json) => json(502, { title: "Bad Gateway", detail: "Model did not return valid JSON" }));
  assert.equal(S.photoMessage, "scanFailed");
  assert.equal(S.photoDetail, "HTTP 502: Model did not return valid JSON");
  assert.deepEqual(S.entries, []);
  assert.equal(S.phase, "loaded");
});

test("an empty reading says so and adds no row", async () => {
  const S = await scan((json) => json(200, { model: "gemma4:12b", pages: 1, entries: [], unreadable_notes: null }));
  assert.equal(S.photoMessage, "scanEmpty");
  assert.deepEqual(S.entries, []);
});

test("a demo-mode server is named as the reason", async () => {
  const S = await scan((json) => json(200, { model: "demo (pre-recorded answer)", entries: [] }));
  assert.match(S.photoDetail, /BOOKLET_MOCK/);
});

test("the rows read by the model are shown as read", async () => {
  const S = await scan((json) => json(200, { model: "gemma4:12b", pages: 1, seconds: 17, entries: [
    { page: 1, raw_text: "FSME-Immun", date: "2016-04-02", date_precision: "day", product_name: "FSME-Immun", antigens: ["tbe"], flags: [] },
    { page: 1, raw_text: "Vaxigrip Tetra", date: "2023-01-10", date_precision: "day", product_name: "Vaxigrip Tetra", antigens: ["influenza"], flags: [] },
  ] }));
  assert.equal(S.phase, "done");
  assert.deepEqual(S.entries.map((e) => [e.row, e.date, e.antigens[0]]), [[1, "2016-04-02", "tbe"], [2, "2023-01-10", "influenza"]]);
});

test("cancelling a mixed upload revokes pages decoded before HEIC conversion", async () => {
  let markConversionStarted;
  const conversionStarted = new Promise((resolve) => { markConversionStarted = resolve; });
  let resolveConversion;
  const conversion = new Promise((resolve) => { resolveConversion = resolve; });
  const f = fixture(() => {}, {
    fetch: async (url) => {
      if (url === "/api/image/jpeg") {
        markConversionStarted();
        return conversion;
      }
      return f.json(200, { java: { up: true } });
    },
    imageDecode: (url) => {
      const file = f.createdUrls.find((entry) => entry.url === url)?.file;
      return file?.type === "image/heic" ? Promise.reject(new Error("unsupported format")) : Promise.resolve();
    },
  });
  const upload = f.X.addBookletPhotos([
    new File(["one"], "one.jpg", { type: "image/jpeg" }),
    new File(["two"], "two.jpg", { type: "image/jpeg" }),
    new File(["three"], "three.jpg", { type: "image/jpeg" }),
    new File(["four"], "four.heic", { type: "image/heic" }),
  ]);

  await conversionStarted;
  f.X.cancelBookletWork();
  resolveConversion(new Response(new Blob(["converted"]), { status: 200 }));
  await upload;

  assert.equal(f.createdUrls.length, 4);
  assert.deepEqual(f.revokedUrls.sort(), f.createdUrls.map(({ url }) => url).sort());
});

test("the intake never inserts a blank placeholder entry", () => {
  const src = fs.readFileSync(path.join(__dirname, "../static/vv/features/intake.js"), "utf8");
  assert.doesNotMatch(src, /addManualEntry\(\)/);
});
