// node stills.cjs  TIMES=27.5,31 OUT=dir DSF=2  → <OUT>/t<time>.png (stage at DSF×1920)
const { chromium } = require(process.env.HOME + '/Dev/career-ops/node_modules/playwright');
const times = (process.env.TIMES || '30').split(',').map(Number);
const OUT = process.env.OUT || __dirname + '/../_stills'; const DSF = +(process.env.DSF || 2);
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: DSF })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://127.0.0.1:8797/film/index.html?render=1');
  await p.waitForFunction(() => window.__LOADED, null, { timeout: 60000 });
  for (const t of times) {
    await p.evaluate(async t => { render(t); await ready(); render(t); await ready(); }, t);
    await p.waitForTimeout(60);
    await (await p.$('#stage')).screenshot({ path: `${OUT}/t${t.toFixed(2).padStart(6, '0')}.png` });
  }
  if (errs.length) console.log('errors', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
