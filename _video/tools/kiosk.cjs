const { chromium } = require('/Users/ludovicdelotbravo/Dev/career-ops/node_modules/playwright');
const OUT = __dirname + '/cap/';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })).newPage();
  const btns = async tag => console.log(tag, JSON.stringify([...new Set(await p.$$eval('button,a[href],[role=button],select,input', els => els.filter(e => e.offsetParent && !e.disabled).map(e => (e.tagName === 'SELECT' ? 'SELECT:' + e.id : e.tagName === 'INPUT' ? 'INPUT:' + e.type + ':' + (e.id || e.name) : (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' '))).filter(Boolean)))]));
  const shot = async n => { await p.waitForTimeout(700); await p.screenshot({ path: OUT + n + '.png' }); console.log('shot', n); };
  const tap = async (re, i = 0) => { const l = p.getByRole('button', { name: re }).nth(i); if (await l.count() && await l.isEnabled()) { await l.click(); return true } console.log('miss', re); return false; };
  await p.goto('http://127.0.0.1:8795/kiosk?station=A');
  await shot('k1-start');
  const opts = await p.$$eval('#kiosk-language option', o => o.map(x => x.value + '=' + x.textContent)); console.log(opts); const de = opts.find(o => /Deutsch/.test(o)).split('=')[0]; await p.selectOption('#kiosk-language', de); await shot('k2-lang-de');
  await tap(/^(Start|Starten|Los|Beginnen)$/); await shot('k3-vaccines');
  await tap(/^Grippe$/); await shot('k4-picked');
  await tap(/^Weiter$/); await shot('k5-birthyear');
  for (const d of ['1', '9', '5', '7']) await tap(new RegExp('^' + d + '$'));
  await shot('k5b-1957');
  await tap(/^Weiter$/); await shot('k6-questions'); await btns('questions');
  for (let i = 0; i < 8; i++) { if (!(await tap(/^Nein$/, 0))) break; await p.waitForTimeout(300); }
  await shot('k6b-answered'); await btns('answered');
  for (let k = 0; k < 3; k++) { if (await tap(/Warteschlange|einreihen|Nummer/i)) break; if (!(await tap(/^Weiter$/))) break; await shot('k6c-step' + k); await btns('step' + k); }
  await p.waitForTimeout(800); await shot('k7-ticket'); await btns('ticket');
  await b.close();
})();
