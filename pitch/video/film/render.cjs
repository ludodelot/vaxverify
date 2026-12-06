// node render.cjs  A=<first frame> B=<last frame excl> OUT=<dir> DSF=1|2 SUB=1..8 FMT=jpg|png
// SUB>1: renders SUB subframes across the shutter (180°) only where the engine reports motion, writes them as f00000_s0..; averaging happens in blend.py
const { chromium } = require(process.env.HOME + '/Dev/career-ops/node_modules/playwright');
const A = +process.env.A, B = +process.env.B, OUT = process.env.OUT, DSF = +(process.env.DSF || 1), SUB = +(process.env.SUB || 1), FMT = process.env.FMT || 'jpg';
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb'] });
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: DSF })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8797/film/index.html?render=1');
  await p.waitForFunction(() => window.__LOADED, null, { timeout: 120000 });
  const stage = await p.$('#stage');
  const shot = async (path) => FMT === 'png' ? stage.screenshot({ path }) : stage.screenshot({ path, type: 'jpeg', quality: 95 });
  const t0 = Date.now();
  for (let f = A; f < B; f++) {
    const name = `${OUT}/f${String(f).padStart(5, '0')}`;
    if (fs.existsSync(`${name}.${FMT}`) || fs.existsSync(`${name}_s0.${FMT}`)) continue;
    const T = f / 25;
    const moving = await p.evaluate(async T => { const m = render(T); await ready(); render(T); return m; }, T);
    if (SUB > 1 && moving) {
      for (let s = 0; s < SUB; s++) { const ts = T + ((s + 0.5) / SUB - 0.5) * 0.5 / 25; await p.evaluate(async ts => { render(ts); await ready(); render(ts); }, ts); await shot(`${name}_s${s}.${FMT}`); }
    } else await shot(`${name}.${FMT}`);
    if ((f - A) % 100 === 0) console.log(`[${A}-${B}] f${f} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  if (errs.length) console.log('errors', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
