const { chromium } = require('/Users/ludovicdelotbravo/Dev/career-ops/node_modules/playwright');
const times = (process.env.TIMES || '0.8,2.6,5.5,8.6,10.5,12.5,15,17.5,20.5,23.5,25.5,29').split(',').map(Number);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1144 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://127.0.0.1:8797/opening/index.html');
  await p.waitForTimeout(1500);
  for (const t of times) {
    await p.evaluate(t => { const f = document.getElementById('film'); f.currentTime = Math.max(0, t - 27.17 + .2); window.render(t); }, t);
    await p.waitForTimeout(400);
    await p.evaluate(t => window.render(t), t);
    await (await p.$('#stage')).screenshot({ path: `${__dirname}/op/t${t.toFixed(1).padStart(4, '0')}.png` });
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
