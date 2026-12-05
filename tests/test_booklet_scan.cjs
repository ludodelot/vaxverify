const assert = require("node:assert/strict");
const { test } = require("node:test");
const scan = require("../static/vv/features/booklet-scan.js");

function makeFrame(width, height, draw) {
  const gray = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      gray[y * width + x] = draw(x, y);
    }
  }
  return gray;
}

test("guideRect keeps the open-booklet landscape ratio inside any frame", () => {
  const g1 = scan.guideRect(1920, 1440);
  assert.ok(g1.w > g1.h);
  const ratio = (g1.w * 1920) / (g1.h * 1440);
  assert.ok(Math.abs(ratio - scan.SPREAD_ASPECT) < 0.02);

  const g2 = scan.guideRect(1080, 1920);
  const ratio2 = (g2.w * 1080) / (g2.h * 1920);
  assert.ok(Math.abs(ratio2 - scan.SPREAD_ASPECT) < 0.02);
});

test("analyze detects a bright, sharp booklet aligned with the guide and rejects blank frames", () => {
  const w = 160;
  const h = 120;
  const guide = scan.guideRect(w, h);
  const x0 = Math.round(guide.x * w);
  const x1 = Math.round((guide.x + guide.w) * w);
  const y0 = Math.round(guide.y * h);
  const y1 = Math.round((guide.y + guide.h) * h);

  const booklet = makeFrame(w, h, (x, y) => {
    const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
    if (!inside) return 60;
    // crisp text-like stripes inside the booklet
    return (x % 6 < 2 && y % 8 < 3) ? 40 : 220;
  });
  const mGood = scan.analyze({ gray: booklet, width: w, height: h, guide, prev: booklet });
  assert.equal(mGood.sides, 4);
  assert.ok(mGood.sharpness > 50);
  assert.equal(mGood.motion, 0);

  const blank = makeFrame(w, h, () => 120);
  const mBlank = scan.analyze({ gray: blank, width: w, height: h, guide, prev: blank });
  assert.equal(mBlank.sides, 0);
  assert.equal(mBlank.sharpness, 0);
});

test("detector auto-captures only after holding steady and re-arms after page turn", () => {
  const d = scan.createDetector();
  const good = { sides: 4, brightness: 180, motion: 1, sharpness: 120 };
  assert.equal(d.step(good, 0).capture, false);
  assert.equal(d.step(good, 300).state, "hold");
  assert.equal(d.step(good, 650).capture, true);

  d.captured(650);
  // Still same page: stays in wait
  assert.equal(d.step(good, 1200).state, "wait");
  // Page turned (high motion) after REARM_MS -> re-arms
  assert.equal(d.step({ ...good, motion: 25 }, 1800).capture, false);
  assert.equal(d.step(good, 1900).state, "hold");
  assert.equal(d.step(good, 2550).capture, true);
});
