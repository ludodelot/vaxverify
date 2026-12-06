/* Vax Verify film · scenes on the song's bars (beat map v3, script.md).
   bt(i, beats) = time of downbeat i (+ beats). Cuts land on downbeats; words land on beats. */
'use strict';
const U = n => 'ui/' + n + '.png';
const DROP = 27.17;
const SVGNS = 'http://www.w3.org/2000/svg';
function svgIn(parent, w = 1920, h = 1080) { const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', 'ev'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', `0 0 ${w} ${h}`); parent.appendChild(s); return s; }
/* a full-view capture shown as a screen inside a camera: world coords = capture CSS px */
function screen(root, srcs) { const cam = new Cam(root); const pics = srcs.map(s => new Pic(cam.el, U(s), { lift: 0 })); return { cam, pics, show(src) { pics.forEach(p => p.place(960, 540, 1, p.src.endsWith('/' + src + '.png') ? 1 : 0)); } }; }
/* element entrance: spring rise + expo-out fade (≈20 frames) */
const enter = (t, t0, d = 40) => ({ a: mv(E.out(prog(t, t0, t0 + 0.8))), dy: (1 - spring(t - t0)) * d });
const noTap = (tap) => tap.render(0, -99, 0, 0);
/* people: Material Symbols bust icons (Apache 2.0, Google) — person, person_2, person_3, person_4 — different hair per person, mirrored for variety */
const PEOPLE_ICONS = {"person": "M480-481q-66 0-108-42t-42-108q0-66 42-108t108-42q66 0 108 42t42 108q0 66-42 108t-108 42ZM160-220v-34q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v34q0 25-17.5 42.5T740-160H220q-25 0-42.5-17.5T160-220Z", "person_2": "M369-480q-27 0-45.5-20.5T309-548l16-120q8-57 52-94.5T480-800q59 0 103 37.5t52 94.5l16 120q4 27-14.5 47.5T591-480H369ZM160-220v-34q0-38 19-65t49-41q67-30 128.5-45T480-420q62 0 123 15.5T731-360q31 14 50 41t19 65v34q0 25-17.5 42.5T740-160H220q-25 0-42.5-17.5T160-220Z", "person_3": "M400-400q-50 0-85-35t-35-85q0-22 7-41.5t21-35.5q-4-10-6-21t-2-22q0-38 20.5-67.5T374-751q20-23 47-36t59-13q32 0 59 13t47 36q33 14 53.5 43.5T660-640q0 11-2 22t-6 21q14 16 21 35.5t7 41.5q0 50-35 85t-85 35H400ZM160-140v-34q0-38 19-65t49-41q67-30 128.5-45T480-340q62 0 123 15.5T731-280q31 14 50 41t19 65v34q0 25-17.5 42.5T740-80H220q-25 0-42.5-17.5T160-140Z", "person_4": "M480-440q-66 0-113-47t-47-113v-140q0-25 17.5-42.5T380-800q15 0 28.5 7t21.5 20q8-13 21.5-20t28.5-7q15 0 28.5 7t21.5 20q8-13 21.5-20t28.5-7q25 0 42.5 17.5T640-740v140q0 66-47 113t-113 47ZM160-180v-34q0-38 19-65t49-41q67-30 128.5-45T480-380q62 0 123 15.5T731-320q31 14 50 41t19 65v34q0 25-17.5 42.5T740-120H220q-25 0-42.5-17.5T160-180Z"};
const PEOPLE_P2D = Object.fromEntries(Object.entries(PEOPLE_ICONS).map(([k, d]) => [k, new Path2D(d)]));
const PEOPLE_ORDER = ['person', 'person_2', 'person_3', 'person_4'];
function personC(cx, x, y, s, col, alpha, v = 0) {
  if (alpha <= 0) return;
  const name = v < 0 ? 'person_2' : PEOPLE_ORDER[v % 4], mirror = v >= 0 && (Math.floor(v / 4) % 2 === 1);
  const k = (9.4 * s) / 640;                       // icon spans 640 units (y −800…−160); keep the previous figure height
  cx.save(); cx.globalAlpha = alpha; cx.fillStyle = col;
  cx.translate(x, y - 3.95 * s); cx.scale(mirror ? -k : k, k); cx.translate(-480, 800);
  cx.fill(PEOPLE_P2D[name]); cx.restore();
}

/* ============ 0 · Opening (approved, ported unchanged from pitch/video/opening) ============ */
scene('opening', 0, DROP, (root) => {
  const BARS = D.slice(0, 17), BEAT0 = 0.418;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 4);
  const cv = el('canvas', '', root, 'position:absolute;inset:0'); cv.width = 3840; cv.height = 2160; cv.style.width = '1920px'; cv.style.height = '1080px';
  const cx = cv.getContext('2d'); cx.scale(2, 2);
  const layer = el('div', '', root, 'position:absolute;inset:0');
  const src = el('div', 'src', root, 'left:104px;top:716px;opacity:0'); src.textContent = 'BAG-commissioned study, 2,058 adults in Switzerland, 2024. Illustrative: 63 of 100 people.';
  const LINES = [
    { t: BARS[0], end: BARS[3] + .8, x: 960, y: 760, size: 84, w: 700, center: true, words: ['Anna.', '69.', 'Zürich.'] },
    { t: BARS[2], end: BARS[4], x: 960, y: 880, size: 40, w: 500, center: true, color: '#6e6e73', words: ['Today,', 'she', 'wants', 'her', 'flu', 'shot.'] },
    { t: BARS[9], end: BARS[13] - .5, x: 96, y: 200, size: 300, w: 700, words: ['63%'], grad: true, count: true },
    { t: BARS[10], end: BARS[13] - .5, x: 104, y: 530, size: 46, w: 600, words: ['find', 'it', 'hard', 'to', 'judge'], lead: true },
    { t: BARS[10] + 5 * BEAT0 / 2, end: BARS[13] - .5, x: 104, y: 588, size: 46, w: 600, words: ['which', 'vaccine', 'information'], lead: true },
    { t: BARS[11] + BEAT0, end: BARS[13] - .5, x: 104, y: 646, size: 46, w: 600, words: ['they', 'can', 'trust.'], grad: true },
    { t: BARS[13] + .45, end: DROP, x: 960, y: 430, size: 120, w: 700, center: true, words: ['Her', 'answer'] },
    { t: BARS[14], end: DROP, x: 960, y: 570, size: 120, w: 700, center: true, words: ['is', 'in', 'her', 'pocket.'], grad: true },
  ];
  LINES.forEach(L => { const d = el('div', 'txt', layer); d.style.cssText = `font-size:${L.size}px;font-weight:${L.w};letter-spacing:${L.size > 100 ? '-.05em' : '-.025em'};line-height:1;${L.color ? 'color:' + L.color : ''}`; d.innerHTML = L.words.map(w => `<span class="w">${w}</span>`).join(L.size > 200 ? '' : ' '); L.el = d; L.spans = [...d.children]; if (L.grad) L.spans.forEach(s => s.classList.add('grad')); });
  function place() { root.style.display = 'block'; LINES.forEach(L => { const r = L.el.offsetWidth; L.el.style.left = (L.center ? L.x - r / 2 : L.x) + 'px'; L.el.style.top = L.y + 'px'; if (L.grad) { const W = L.el.offsetWidth; L.spans.forEach(s => { s.style.backgroundSize = W + 'px 100%'; s.style.backgroundPosition = (-s.offsetLeft) + 'px 0'; }); } }); root.style.display = 'none'; }
  Words.all.push({ layout: place });
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const N = 100, LIT = 63, all = window.__PEOPLE__.map(([x, y]) => ({ x, y })), pick = [all[24]], dist = all.map(p => Math.hypot(p.x - all[24].x, p.y - all[24].y));
  while (pick.length < N) { let j = 0; for (let k = 1; k < all.length; k++) if (dist[k] > dist[j]) j = k; pick.push(all[j]); all.forEach((p, k) => { dist[k] = Math.min(dist[k], Math.hypot(p.x - all[j].x, p.y - all[j].y)); }); }
  const order = pick.slice(1).map((p, k) => [rnd(), k + 1]).sort((a, b) => a[0] - b[0]).slice(0, LIT - 1).map(x => x[1]);
  const P = pick.map((p, i) => ({ x: p.x, y: p.y, i, h: i === 0 || order.includes(i) ? 1 : 0 }));
  const a0 = P[0]; P.forEach(p => { p.d = Math.hypot(p.x - a0.x, p.y - a0.y); p.r = rnd(); p.v = p.i === 0 ? -1 : (p.i * 5 + Math.floor(p.r * 8)) % 8; });
  const maxD = Math.max(...P.map(p => p.d)); P.forEach(p => { p.appear = BARS[4] + (p.d / maxD) * (BARS[7] - BARS[4]) * .92 + p.r * .25; p.lit = BARS[9] + ((p.x - 5) / 990) * (BARS[11] - BARS[9]) + p.r * .3; });
  const MAP = { s: 1.3, ox: 1920 - 1000 * 1.3 - 20, oy: 540 - 320 * 1.3 + 30 };
  const G0 = [10, 92, 67], G1 = [20, 163, 122], G2 = [111, 211, 160], mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const green = x => { const k = (x - 5) / 990; return k < .5 ? mix(G0, G1, k * 2) : mix(G1, G2, (k - .5) * 2); };
  const person = (x, y, s, col, alpha, v) => personC(cx, x, y, s, col, alpha, v);
  const lerpCam = (A, B, k, log) => { const s = log ? Math.exp(Math.log(A.s) + (Math.log(B.s) - Math.log(A.s)) * k) : A.s + (B.s - A.s) * k; const ax = (A.ox + a0.x * A.s) + ((B.ox + a0.x * B.s) - (A.ox + a0.x * A.s)) * k, ay = (A.oy + a0.y * A.s) + ((B.oy + a0.y * B.s) - (A.oy + a0.y * A.s)) * k; return { s, ox: ax - a0.x * s, oy: ay - a0.y * s }; };
  const pr = (t, a, b) => clamp((t - a) / (b - a));
  function camera(t) { const tight = { s: 40, ox: 960 - a0.x * 40, oy: 470 - a0.y * 40 }, mid = { s: MAP.s * 1.15, ox: 960 - 500 * MAP.s * 1.15, oy: 540 - 320 * MAP.s * 1.15 + 10 };
    if (t < BARS[4]) return tight; if (t < BARS[7]) return lerpCam(tight, mid, ease(pr(t, BARS[4], BARS[7])), true); if (t < BARS[9]) return lerpCam(mid, MAP, ease(pr(t, BARS[8], BARS[9]))); if (t < BARS[13]) return MAP; return lerpCam(MAP, { s: MAP.s * 1.25, ox: MAP.ox - 120, oy: MAP.oy - 60 }, ease(pr(t, BARS[13], BARS[13] + 1.4))); }
  window.__OPEN__ = { P, green };
  return {
    render(t) {
      MOVING = true;
      cx.clearRect(0, 0, 1920, 1080);
      const c = camera(t), icon = Math.min(c.s * 4.2, 36), fadeAll = 1 - pr(t, BARS[13] - .4, BARS[13] + .3) * .94;
      P.forEach(p => { if (p.i === 0) return; const ap = out(pr(t, p.appear, p.appear + .55)); if (ap <= 0) return; const X = c.ox + p.x * c.s, Y = c.oy + p.y * c.s; if (X < -40 || X > 1960 || Y < -40 || Y > 1120) return;
        let col = '#d2d2d7'; if (p.h) { const l = pr(t, p.lit, p.lit + .5); if (l > 0) col = `rgb(${mix([210, 210, 215], green(p.x), l)})`; } person(X, Y + (1 - ap) * 14, icon * (.6 + .4 * ap), col, ap * fadeAll, p.v); });
      const X = c.ox + a0.x * c.s, Y = c.oy + a0.y * c.s, ap = out(pr(t, .2, 1.32)), al = pr(t, a0.lit, a0.lit + .5), annaCol = al > 0 ? `rgb(${mix([29, 29, 31], green(a0.x), al)})` : '#1d1d1f', hl = t > BARS[13] ? ease(pr(t, BARS[13], BARS[13] + 1)) : 0;
      if (t > BARS[4] && t < BARS[13] + 2) { cx.globalAlpha = .9 * (1 - pr(t, BARS[6], BARS[7])) + (hl * .9); cx.strokeStyle = '#14a37a'; cx.lineWidth = 3; cx.beginPath(); cx.arc(X, Y + .5 * icon, icon * 7.5 * (1 - pr(t, BARS[4], BARS[6]) * .4) + hl * 8, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
      person(X, Y + (1 - ap) * 30, icon, annaCol, ap * (1 - pr(t, DROP - .3, DROP)), -1);
      LINES.forEach(L => { const vis = t < L.end + .5; L.spans.forEach((s, i) => { const st = L.t + i * (L.lead ? BEAT0 / 2 : BEAT0), k = out(pr(t, st, st + .6)), o = k * (1 - pr(t, L.end, L.end + .45)); s.style.opacity = vis ? o : 0; s.style.transform = `translateY(${(1 - k) * 28}px)`; s.style.filter = `blur(${(1 - k) * 10}px)`; }); if (L.count) { const tq = Math.round(t * 25) / 25, k = ease(pr(tq, L.t, L.t + 2.4)); L.spans[0].textContent = Math.round(63 * k) + '%'; } });
      src.style.opacity = pr(t, BARS[10], BARS[10] + .6) * (1 - pr(t, BARS[13], BARS[13] + .4));
    }
  };
});

/* ============ 1 · Booklet on the drop (0:27–0:35) · one phrase per shot; last shot = GSK data-pack photo ============ */
scene('booklet', DROP, bt(20), (root) => {
  const f = new Foot(root);
  const ph = ['Handwritten.', 'Stamped.', 'Decades~old.'].map(t => new Words(root, { text: t, size: 132, weight: 700, x: 960, y: 880, color: '#fff', css: 'text-shadow:0 2px 28px rgba(0,0,0,.30)' }));
  const shots = [
    { t0: DROP, t1: bt(17), clip: 'swiss-vaccination-booklet', from: 0.2, push: [1.04, 1.075] },
    { t0: bt(17), t1: bt(18), clip: 'swiss-vaccination-booklet', from: 3.1, push: [1.03, 1.07] },
    { t0: bt(18), t1: bt(19), clip: 'swiss-vaccination-booklet', from: 6.0, push: [1.03, 1.07] },
    { t0: bt(19), t1: bt(20), clip: 'swiss-vaccination-booklet', from: 8.4, push: [1.10, 1.15], origin: '38% 46%', step: 3 },
  ];
  // aging layers: paper texture (fibres, foxing, creases), burnt edges; deterministic
  const paper = el('canvas', '', f.box, 'position:absolute;inset:0;width:1920px;height:1080px;mix-blend-mode:multiply;opacity:0;pointer-events:none'); paper.width = 960; paper.height = 540;
  { const g = paper.getContext('2d'); let sd = 11; const R = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    g.fillStyle = '#f3e3c2'; g.fillRect(0, 0, 960, 540);
    const im = g.getImageData(0, 0, 960, 540); for (let i = 0; i < im.data.length; i += 4) { const n = (R() - 0.5) * 34; im.data[i] += n; im.data[i + 1] += n * 0.9; im.data[i + 2] += n * 0.7; } g.putImageData(im, 0, 0);
    for (let k = 0; k < 26; k++) { const x = R() * 960, y = R() * 540, r = 6 + R() * 34; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(150,100,40,.30)'); gr.addColorStop(1, 'rgba(150,100,40,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(120,90,50,.18)'; g.lineWidth = 1; for (let k = 0; k < 140; k++) { const x = R() * 960, y = R() * 540, a = R() * 6.28, l = 6 + R() * 22; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = 'rgba(110,80,40,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 300); g.bezierCurveTo(300, 290, 600, 320, 960, 305); g.stroke(); g.beginPath(); g.moveTo(470, 0); g.bezierCurveTo(480, 200, 460, 360, 485, 540); g.stroke(); }
  const burn = el('div', '', f.box, 'position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,rgba(0,0,0,0) 46%,rgba(85,52,18,.62) 100%);mix-blend-mode:multiply;opacity:0;pointer-events:none');
  f.box.appendChild(f.shade); f.box.appendChild(f.mark);
  return {
    render(t) {
      const end = bt(20);
      const s = f.render(t, shots, 1);
      if (s === shots[3]) {
        const k = E.move(prog(t, bt(19), bt(20) - 0.15)), fr = Math.floor((t - bt(19)) * 25 / 3);
        const flick = ((fr * 7919) % 13 / 13 - 0.5) * 0.05;
        f.img.style.filter = `sepia(${(0.12 + 0.62 * k).toFixed(3)}) saturate(${(1 - 0.45 * k).toFixed(3)}) contrast(${(1.03 + 0.08 * k).toFixed(3)}) brightness(${(1 - 0.1 * k + flick * k).toFixed(3)})`;
        paper.style.opacity = (0.75 * k).toFixed(3); burn.style.opacity = (0.95 * k).toFixed(3);
        paper.style.transform = `translate(${((fr % 3) - 1) * 2}px,${((fr % 2) - 0.5) * 2}px)`; mv(0.5);
      } else { f.img.style.filter = 'none'; paper.style.opacity = 0; burn.style.opacity = 0; }
      ph.forEach((w, i) => w.render(t, [bt(17 + i)], (i < 2 ? bt(18 + i) : end) - 0.34));
    }
  };
}, { dark: true });

/* ============ 2 · Four questions, 8 × 26 (0:35–0:43) ============ */
scene('questions', bt(20), bt(25), (root) => {
  const q = new Words(root, { text: 'Safe? Due? Allowed? Covered?', size: 112, weight: 700, x: 960, y: 520 });
  const h = new Words(root, { text: '8~vaccines. 26~cantons.', size: 72, weight: 700, x: 960, y: 236, grad: [1] });
  const CANT = 'AG AI AR BE BL BS FR GE GL GR JU LU NE NW OW SG SH SO SZ TG TI UR VD VS ZG ZH'.split(' ');
  const VAC = ['Influenza', 'COVID-19', 'TBE', 'Shingles', 'Diphtheria-tetanus', 'Pneumococcal', 'Meningococcal', 'RSV'];
  const g = el('div', '', root, 'position:absolute;left:0;top:0');
  const cell = 34, gx = 960 - (26 * cell) / 2 + 110, gy = 400;
  const cells = [], labs = [];
  VAC.forEach((v, r) => { const l = el('div', 'src', g, `left:${gx - 22}px;top:${gy + r * cell + 5}px;transform:translateX(-100%);font-size:20px;font-weight:500;color:#1d1d1f`); l.textContent = v; labs.push(l); });
  CANT.forEach((c, k) => { const l = el('div', 'src', g, `left:${gx + k * cell + cell / 2}px;top:${gy - 34}px;transform:translateX(-50%);font-size:15px;font-weight:600;color:#86868b`); l.textContent = c; labs.push(l); });
  for (let r = 0; r < 8; r++) for (let k = 0; k < 26; k++) cells.push({ r, k, e: el('div', '', g, `position:absolute;left:${gx + k * cell + 5}px;top:${gy + r * cell + 5}px;width:${cell - 10}px;height:${cell - 10}px;border-radius:7px;background:#d2d2d7;opacity:0`) });
  const G0 = [10, 92, 67], G1 = [20, 163, 122], G2 = [111, 211, 160], GR = [210, 210, 215], mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const gcol = k => { const u = k / 25; return u < .5 ? mixc(G0, G1, u * 2) : mixc(G1, G2, (u - .5) * 2); };
  const foot = el('div', 'src', g, `left:${gx + 13 * cell}px;top:${gy + 8 * cell + 26}px;transform:translateX(-50%);font-size:22px;font-weight:600;color:#1d1d1f;opacity:0`); foot.innerHTML = '208 combinations. <span style="color:#14a37a">Each one needs a source.</span>';
  return {
    render(t) {
      q.render(t, [bt(20), bt(20, 2), bt(21), bt(21, 2)], bt(23) - 0.34);
      h.render(t, [bt(23), bt(23, 2)], bt(25) - 0.34);
      const f0 = bt(23, 1), f1 = bt(24, 1), out = E.in(prog(t, bt(25) - 0.34, bt(25)));
      cells.forEach(c => { const st = f0 + (c.k / 25) * (f1 - f0) * 0.55 + c.r * 0.025, k = mv(E.out(prog(t, st, st + 0.5))); const lit = mv(E.out(prog(t, st + 0.55 + c.r * 0.03, st + 1.0 + c.r * 0.03)));
        c.e.style.opacity = (k * (1 - out)).toFixed(3); c.e.style.transform = `scale(${(0.6 + 0.4 * k).toFixed(3)})`; c.e.style.background = `rgb(${mixc(GR, gcol(c.k), lit)})`; });
      const la = E.out(prog(t, f0 - 0.2, f0 + 0.5)) * (1 - out); labs.forEach(l => l.style.opacity = la.toFixed(3));
      foot.style.opacity = (E.out(prog(t, f1 + 0.1, f1 + 0.7)) * (1 - out)).toFixed(3);
    }
  };
}, { outFade: true });

/* ============ 3 · Meet Vax Verify (0:43–0:48) · concept film ============ */
scene('meet', bt(25), bt(28), (root) => {
  const f = new Foot(root);
  const shots = [
    { t0: bt(25), t1: bt(26), clip: 'pharmacy-kiosk-concept', from: 0.2, push: [1.03, 1.07] },
    { t0: bt(26), t1: bt(27), clip: 'pharmacy-kiosk-concept', from: 2.9, push: [1.03, 1.07] },
    { t0: bt(27), t1: bt(28), clip: 'pharmacy-kiosk-concept', from: 6.0, push: [1.04, 1.09], origin: '60% 40%' },
  ];
  return { render(t) { f.render(t, shots, 0.6); } };
}, { dark: true });

/* ============ 4 · Kiosk (0:48–0:58) · real kiosk UI (latest main, portrait 650×1160), four languages, the kiosk speaks (ElevenLabs) ============ */
const KIOSK_VOICE_T = 50.05;   // vo_build.py EXTERN '11k' start
scene('kiosk', bt(28), bt(34), (root) => {
  const TOT = [[811, 201], [1113, 200], [1121, 739], [803, 739]];
  const plate = new Plate(root, 'anna-totem-plate', [{ w: 650, h: 1160, corners: TOT, srcs: ['en', 'de', 'fr', 'it'].map(l => U('kq-start-' + l)).concat([U('kq-result-de')]) }], 'Concept film · real kiosk UI on screen');
  // language words, one per beat, in sync with the screen
  const LW = ['English', 'Deutsch', 'Français', 'Italiano'].map((t, i) => new Words(plate.box, { text: t, size: 92, weight: 700, x: 150, y: 330 + i * 118, align: 'left', color: '#fff', css: 'text-shadow:0 2px 30px rgba(0,0,0,.35)' }));
  const B = el('div', '', root, 'position:absolute;inset:0;background:#fff');
  const cam = new Cam(B);
  const KS = ['k3-vaccines', 'k4-picked', 'k5-birthdate', 'k5b-1957'].map(n => new Pic(cam.el, U('kq-' + n), { dsf: 3, lift: 0, radius: 28, shadow: '0 40px 90px rgba(13,31,23,.10)' }));
  const tick = new Pic(cam.el, U('k7r-ticket'), { lift: 0 });
  const tap = new Tap(cam.el);
  const chip = new VoiceChip(root, 'kiosk', KIOSK_VOICE_T, 'Kiosk voice · ElevenLabs', 'Fixed phrases, in her language', 150, 742);
  const W = (x, y) => [635 + x, y - 40];   // portrait capture CSS → world (capture centred on 960,540)
  const A1 = { t0: bt(28), t1: bt(30), from: 180, speed: 0.835, push: [1.0, 1.16], at: [962, 470], show: t => { let cur = 0; for (let i = 0; i < 4; i++) if (t >= bt(28, i)) cur = i; if (t >= bt(29)) cur = 1; return [cur]; } };
  const A2 = { t0: bt(32), t1: bt(33), from: 4, push: [1.18, 1.5], at: [962, 470], show: [4] };
  return {
    render(t) {
      const plateOn = (t < bt(30)) || (t >= bt(32) && t < bt(33));
      plate.render(t, t < bt(30) ? A1 : A2);
      LW.forEach((w, i) => { w.render(t, [bt(28, i)], i === 1 ? bt(30) - 0.34 : bt(29, 1.5)); if (t >= bt(28, i)) { const cur = t >= bt(29) ? 1 : Math.min(3, Math.floor((t - bt(28)) / BEAT)); w.el.style.opacity = (i === cur ? 1 : 0.38).toFixed(2); } });
      chip.render(t, KIOSK_VOICE_T + 2.95);
      B.style.display = plateOn ? 'none' : 'block';
      if (plateOn) return;
      const ticket = t >= bt(33);
      const seq = [[bt(30), 0], [bt(30, 2) + 2 * FR, 1], [bt(31) + 2 * FR, 2], [bt(31, 2) + 2 * FR, 3]];
      let cur = 0; seq.forEach(([s0, i]) => { if (t >= s0) cur = i; });
      KS.forEach((p, i) => p.place(960, 540, 1, !ticket && i === cur ? 1 : 0));
      tick.place(960, 540, 1, ticket ? 1 : 0);
      if (!ticket) cam.render(t, [{ t: bt(30), x: 850, y: 735, z: 1.12 }, { t: bt(30, 3), x: 850, y: 735, z: 1.12 }, { t: bt(31), t0: bt(30, 3) + 3 * FR, x: 900, y: 690, z: 1.42 }]);
      else cam.render(t, [{ t: bt(33), x: 1216, y: 585, z: 1.45 }, { t: bt(34), x: 1216, y: 585, z: 1.55 }]);
      const taps = [[bt(30, 2), ...W(184, 783)], [bt(30, 3), ...W(165, 1122)], [bt(31, 1), ...W(277, 793)], [bt(31, 3), ...W(164, 880)]];
      const tp = !ticket && taps.find(([s0]) => t > s0 - 0.12 && t < s0 + 0.42); tp ? tap.render(t, ...tp) : noTap(tap);
    }
  };
}, { outFade: true, dark: t => t < bt(30) || (t >= bt(32) && t < bt(33)) });

/* ============ 5 · Counter (0:58–1:03) · her request is waiting ============ */
scene('counter', bt(34), bt(37), (root) => {
  const KL = [[652, 247], [831, 247], [831, 532], [652, 532]], KR = [[1088, 247], [1269, 247], [1269, 531], [1088, 531]];
  const two = new Plate(root, 'pharmacy-kiosk-concept', [{ w: 650, h: 1160, corners: KL, src: U('kq-start-de') }, { w: 650, h: 1160, corners: KR, src: U('kq-start-fr') }], 'Concept film · real kiosk UI on screen');
  const S2 = { t0: bt(34), t1: bt(35), from: 205, push: [1.0, 1.08], at: [960, 420], show: [0, 0] };
  const W = el('div', '', root, 'position:absolute;inset:0');
  const scr = screen(W, ['c2r-queue', 'c3r2-request']);
  const tap = new Tap(scr.cam.el);
  const veil = new Veil(scr.cam.el);
  return {
    render(t) {
      const tw = two.render(t, S2); W.style.display = tw ? 'none' : 'block'; if (tw) return;
      const e = E.out(prog(t, bt(35) - 2 * FR, bt(35) + 0.4)); W.style.opacity = e.toFixed(3); mv(prog(t, bt(35), bt(35) + 0.4));
      scr.show(t >= bt(36) + 2 * FR ? 'c3r2-request' : 'c2r-queue');
      // latest UI: the queue is a panel under the people icon (2168CB · Kiosk B, 7FDB63 · Kiosk A); Anna's request opens as a small dialog
      scr.cam.render(t, [{ t: bt(35), x: 1265, y: 262, z: 1.9 }, { t: bt(36), x: 1265, y: 262, z: 1.95 }, { t: bt(37), t0: bt(36) + 3 * FR, x: 960, y: 540, z: 1.9 }]);
      veil.render(t, bt(35, 1), bt(36) - 0.3, [936, 140, 664, 248], 12);
      const tp = [[bt(36), 1500, 236]].find(([s]) => t > s - 0.12 && t < s + 0.42);
      tp ? tap.render(t, ...tp) : noTap(tap);
    }
  };
}, { outFade: true, dark: t => t < bt(35) });

/* ============ 6 · Chapter: Asks. Never guesses. ============ */
scene('ch-asks', bt(37), bt(39), (root) => {
  const w = new Words(root, { text: 'Asks. Never guesses.', size: 200, weight: 700, x: 960, y: 520, grad: [1, 2] });
  return { render(t) { w.render(t, [bt(37), bt(37, 2), bt(37, 3)], bt(39) - 0.34); } };
}, { inFade: true, outFade: true });

/* ============ 7 · One photo (1:06–1:11): FPV concept → the GSK data-pack booklet photo ============ */
scene('scan', bt(39), bt(42), (root) => {
  const f = new Foot(root);
  const shots = [{ t0: bt(39), t1: bt(40), clip: 'pharmacy-scan-fpv', from: 0.4, push: [1.03, 1.07] }];
  const W = el('div', '', root, 'position:absolute;inset:0');
  const cam = new Cam(W);
  const photo = new Pic(cam.el, 'stills/gsk-B3-p3-4.jpg', { dsf: 1, lift: 0 });
  const word = new Words(W, { text: 'One~photo.', size: 96, weight: 700, x: 150, y: 540, align: 'left' });
  const label = el('div', 'src', W, 'left:96px;top:56px'); label.textContent = 'GSK data pack · fictional booklet';
  const s = 0.6, PX = 1250, PY = 540;
  const LAP = [[1135, 580], [1557, 584], [1503, 905], [1072, 864]];
  const lap = new Plate(root, 'counter-laptop-plate', [{ w: 1920, h: 1200, corners: LAP, src: U('v1-review'), r: 2, filter: 'saturate(.92) brightness(1.0) contrast(.94) blur(.4px)' }], 'Concept film · real Vax Verify UI on screen');
  const LS = { t0: bt(41), t1: bt(42), from: 10, push: [1.0, 1.18], at: [1310, 740], show: [0] };
  return {
    render(t) {
      const foot = t < bt(40);
      f.render(t, shots, 0.4);
      const lp = lap.render(t, LS);
      W.style.display = foot || lp ? 'none' : 'block';
      if (foot || lp) return;
      const k = spring(t - bt(40)); mv(prog(t, bt(40), bt(40) + 0.7));
      photo.place(PX, PY + (1 - k) * 36, s * (1.035 - 0.035 * k), E.out(prog(t, bt(40) - 2 * FR, bt(40) + 0.5)));
      word.render(t, [bt(40, 1)], 999);
      label.style.opacity = E.out(prog(t, bt(40), bt(40) + 0.6)).toFixed(3);
      // push onto the Grippe page: Efluelda 24.10.23 · 29.10.24 · 21.10.25
      cam.render(t, [{ t: bt(40), x: 960, y: 540, z: 1.0 }, { t: bt(41), x: 960, y: 540, z: 1.04 }]);
    }
  };
}, { dark: t => t < bt(40) || t >= bt(41), outFade: false });

/* ============ 8 · Review (1:11–1:25): page beside every entry, smudged date flagged, pharmacist decides ============ */
scene('review', bt(42), bt(51), (root) => {
  const scr = screen(root, ['v1-review', 'v2-row4-open', 'v3-review-done']);
  const tap = new Tap(scr.cam.el);
  const veil = new Veil(scr.cam.el);
  return {
    render(t) {
      scr.show(t >= bt(48) ? 'v3-review-done' : t >= bt(44, 2) + 2 * FR ? 'v2-row4-open' : 'v1-review');
      if (t < bt(48)) scr.cam.render(t, [
        { t: bt(42), x: 960, y: 540, z: 1.0 },
        { t: bt(43), x: 960, y: 540, z: 1.0 },
        { t: bt(44), t0: bt(43), x: 1300, y: 600, z: 1.5 },
        { t: bt(45), x: 1300, y: 600, z: 1.5 },
        { t: bt(46), t0: bt(45), x: 1485, y: 590, z: 1.95 },
      ]);
      else scr.cam.render(t, [{ t: bt(48), x: 1480, y: 420, z: 1.75 }, { t: bt(51), x: 1480, y: 420, z: 1.82 }]);
      const tp = [[bt(44, 2), 1137, 573], [bt(47, 2), 1835, 666]].find(([s]) => t > s - 0.12 && t < s + 0.42);
      tp ? tap.render(t, ...tp) : noTap(tap);
      if (t >= bt(46) && t < bt(48)) veil.render(t, bt(46), bt(48) - 0.3, [1086, 448, 812, 52], 10);
      else if (t >= bt(48)) veil.render(t, bt(48, 1), bt(51), [1060, 372, 850, 38], 8);
      else veil.render(t, -9, -8, [0, 0, 0, 0]);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 9 · Only what matters (1:25–1:32): questions for this vaccine; missing fact → next question ============ */
scene('intake', bt(51), bt(55), (root) => {
  const cam = new Cam(root);
  const q = new Pic(cam.el, U('i1-questions'), { crop: [490, 724, 630, 262], radius: 22, shadow: true, lift: 0, bg: '#f3f8f5' });
  // latest review screen: what the booklet does not show becomes the next question to ask
  const r = new Pic(cam.el, U('v1-review'), { crop: [1050, 936, 660, 50], radius: 16, shadow: true, lift: 0, bg: '#fff' });
  const veil = new Veil(cam.el);
  return {
    render(t) {
      const second = t >= bt(53);
      if (!second) cam.render(t, [{ t: bt(51), x: 960, y: 540, z: 1.0 }]);
      else cam.render(t, [{ t: bt(53), x: 960, y: 520, z: 1.0 }, { t: bt(55), x: 960, y: 520, z: 1.06 }]);
      const e1 = enter(t, bt(51) - 2 * FR), x1 = E.in(prog(t, bt(53) - 8 * FR, bt(53))); mv(prog(t, bt(53) - 8 * FR, bt(53)));
      q.place(960, 520 + e1.dy, 2.25 * (1 - 0.02 * x1), second ? 0 : e1.a * (1 - x1));
      const e2 = enter(t, bt(53) - 2 * FR);
      r.place(960, 520 + e2.dy, 2.55, second ? e2.a : 0);
      veil.render(t, -9, -8, [0, 0, 0, 0]);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 10 · Refer to a doctor (1:32–1:40): the refer row, then the referral note (first sentence only) ============ */
scene('refer', bt(55), bt(60), (root) => {
  const cam = new Cam(root);
  // latest results table: "Not eligible here: refer, 1" + the Diphtheria-tetanus block (CSS y 615–836 of the 626-wide table)
  const m = new Pic(cam.el, U('r10b-matrix-refer'), { crop: [0, 615, 626, 221], radius: 18, shadow: true, bg: '#fff' });
  const note = new Pic(cam.el, U('r11-referral-note'), { crop: [0, 0, 760, 226], radius: 22, shadow: true, lift: 0, bg: '#fff' });
  note.box.style.maskImage = note.box.style.webkitMaskImage = 'linear-gradient(180deg,#000 72%,transparent 100%)';
  const veil = new Veil(cam.el);
  const MS = 2.3, NS = 2.1;
  return {
    render(t) {
      const second = t >= bt(57, 2);
      const e1 = enter(t, bt(55) - 2 * FR), x1 = E.in(prog(t, bt(57, 2) - 8 * FR, bt(57, 2))); mv(prog(t, bt(57, 2) - 8 * FR, bt(57, 2)));
      m.place(960, 500 + e1.dy, MS * (1 - 0.02 * x1), second ? 0 : e1.a * (1 - x1));
      cam.render(t, [{ t: bt(55), x: 960, y: 520, z: 1.0 }, { t: bt(56), x: 960, y: 520, z: 1.0 }, { t: bt(57), t0: bt(56), x: 960, y: 480, z: 1.08 }]);
      const mx = 960 - 313 * MS, my = 500 - 110.5 * MS;
      if (!second) veil.render(t, bt(55, 2), bt(57, 2) - 0.2, [mx, my, 626 * MS, 41 * MS], 6);
      else veil.render(t, bt(58), bt(60), [960 - 380 * NS + 24 * NS, 470 - 113 * NS + 168 * NS, 712 * NS, 46 * NS], 8);
      const e2 = enter(t, bt(57, 2));
      note.place(960, 470 + e2.dy, NS, second ? e2.a : 0);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 11 · Chapter: Exactly sourced. ============ */
scene('ch-sourced', bt(60), bt(62), (root) => {
  const w = new Words(root, { text: 'Exactly sourced.', size: 236, weight: 700, x: 960, y: 520, grad: [1] });
  return { render(t) { w.render(t, [bt(60), bt(60, 2)], bt(62) - 0.34); } };
}, { inFade: true, outFade: true });

/* ============ 12 · A status for all eight vaccines (1:45–1:48): the real table in two columns, cut at its section headers ============ */
scene('status', bt(62), bt(64), (root) => {
  const cam = new Cam(root);
  const S = 1.12;
  const L = new Pic(cam.el, U('r2x-matrix'), { dsf: 4, crop: [0, 0, 626, 836], radius: 16, shadow: true, bg: '#fff' });     // header · eligible (3) · refer (1)
  const R = new Pic(cam.el, U('r2x-matrix'), { dsf: 4, crop: [0, 836, 626, 801], radius: 16, shadow: true, bg: '#fff' });   // needs information (3) · not needed now (1)
  const LX = 960 - 25 - 313 * S, RX = 960 + 25 + 313 * S, TOP = 60;
  return {
    render(t) {
      cam.render(t, [{ t: bt(62), x: 960, y: 540, z: 1.0 }, { t: bt(63), x: 960, y: 540, z: 1.0 }, { t: bt(64), t0: bt(63), x: LX, y: TOP + 165 * S, z: 1.45 }]);
      const a = enter(t, bt(62) - 2 * FR, 30), b = enter(t, bt(62, 1.5), 30);
      L.place(LX, TOP + 418 * S + a.dy, S, a.a);
      R.place(RX, TOP + 35 * S + 400.5 * S + b.dy, S, b.a);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 13 · Four parts, never blended (1:48–1:53) ============ */
scene('layers', bt(64), bt(67), (root) => {
  const stage = el('div', '', root, 'position:absolute;inset:0;perspective:2000px');
  const head = new Pic(stage, U('r3x-head'), { dsf: 4 });
  const T = [[0, 0, 166, 66], [174, 0, 165, 66], [0, 74, 166, 66], [174, 74, 165, 66]];
  const tiles = T.map(c => new Pic(stage, U('r3x-layers'), { dsf: 4, crop: c, radius: 8, lift: 0 }));
  const S = 2.9;
  return {
    render(t) {
      head.place(960, 250, 2.6, enter(t, bt(64) - 2 * FR).a);
      const settle = E.move(prog(t, bt(66), bt(66) + 1.2)); mv(prog(t, bt(66), bt(66) + 1.2));
      tiles.forEach((p, i) => {
        const st = bt(64, 2 + i), k = spring(t - st); mv(prog(t, st, st + 0.7));
        const c = T[i], gx = (c[0] + c[2] / 2 - 169.5), gy = (c[1] + c[3] / 2 - 70);
        const sep = 1 + 0.42 * k;
        const ry = (i % 2 ? -1 : 1) * 7 * k * (1 - settle), rx = (i < 2 ? -1 : 1) * 5 * k * (1 - settle);
        p.place(960 + gx * S * sep, 600 + gy * S * sep, S, E.out(prog(t, bt(64), bt(64) + 0.7)), `rotateY(${ry.toFixed(3)}deg) rotateX(${rx.toFixed(3)}deg)`);
        p.box.style.boxShadow = k > 0.01 ? `0 ${(40 * k).toFixed(1)}px ${(80 * k).toFixed(1)}px rgba(13,31,23,${(0.12 * k).toFixed(3)})` : 'none';
      });
    }
  };
}, { inFade: true, outFade: true });

/* ============ 14 · Evidence chain: booklet row → rule → exact passage (1:53–2:01) ============ */
scene('evidence', bt(67), bt(72), (root) => {
  const cam = new Cam(root);
  const W = cam.el;
  const rows = new Pic(W, U('r5x-ev-0'), { dsf: 4 });
  const pass = new Pic(W, U('r5x-ev-1'), { dsf: 4 });
  const svg = svgIn(W);
  const R = { s: 2.05, cx: 423, cy: 540 }, P = { s: 2.7, cx: 1393, cy: 540 };
  const rl = R.cx - 319 * R.s / 2, rt = R.cy - 208 * R.s / 2, pl = P.cx - 319 * P.s / 2, pt = P.cy - 245 * P.s / 2;
  const r2 = [rl + 246 * R.s, rt + 39 * R.s], r3 = [rl + 205 * R.s, rt + 131 * R.s];
  const chip = [pl + 6, pt + 46 * P.s];
  const L1 = new Line(svg, `M${r2[0]},${r2[1]} C${r2[0] + 200},${r2[1]} ${chip[0] - 220},${chip[1]} ${chip[0] - 14},${chip[1]}`);
  const L2 = new Line(svg, `M${r3[0]},${r3[1]} C${r3[0] + 430},${r3[1]} ${chip[0] - 130},${chip[1] + 4} ${chip[0] - 14},${chip[1] + 2}`);
  const t0 = bt(67);
  return {
    render(t) {
      cam.render(t, [
        { t: t0, x: 960, y: 540, z: 1.0 },
        { t: bt(70), x: 960, y: 540, z: 1.0 },
        { t: bt(71), t0: bt(70), x: P.cx - 30, y: P.cy + 34, z: 1.24 },
      ]);
      rows.place(R.cx, R.cy + (1 - spring(t - t0)) * 40, R.s, E.out(prog(t, t0, t0 + 0.8)) * (1 - E.in(prog(t, bt(70), bt(70) + 0.6))));
      const tp = bt(68, 1.5);
      pass.place(P.cx + (1 - spring(t - tp)) * 60, P.cy, P.s, E.out(prog(t, tp, tp + 0.7)));
      mv(prog(t, tp, tp + 0.7));
      L1.render(t, bt(68));
      L2.render(t, bt(68) + 3 * FR);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 15 · Live test: switch to French, one tap (2:01–2:04) ============ */
scene('french', bt(72), bt(74), (root) => {
  const en = new Pic(root, U('r2x-matrix'), { dsf: 4, crop: [0, 0, 626, 255] }), fr = new Pic(root, U('f2x-matrix-fr'), { dsf: 4, crop: [0, 0, 626, 255] });
  const lang = new Words(root, { text: 'Passer~au~français.', size: 72, weight: 700, x: 960, y: 190, grad: [0] });
  const S = 2.35;
  return {
    render(t) {
      const sw = t >= bt(73) + 2 * FR, e = enter(t, bt(72) - 2 * FR, 30);
      en.place(960, 620 + e.dy, S, sw ? 0 : e.a); fr.place(960, 620 + e.dy, S, sw ? 1 : 0);
      lang.render(t, [bt(73)], bt(74) - 0.34);
    }
  };
}, { inFade: true, outFade: true });

/* ============ 16 · Anna leaves (2:04–2:13): concept shot → patient view in her language → printed summary ============ */
scene('anna', bt(74), bt(79), (root) => {
  const f = new Foot(root);
  const shots = [{ t0: bt(74), t1: bt(75), clip: 'pharmacy-kiosk-concept', from: 14.2, push: [1.03, 1.07] }];
  const W = el('div', '', root, 'position:absolute;inset:0');
  const cards = ['de', 'fr', 'it', 'en'].map(l => new Pic(W, U('p5x-dlg-' + l), { dsf: 4, crop: [540, 8, 840, 492], radius: 22, shadow: true, lift: 0 }));
  const row = new Words(W, { text: 'Klar. Clair. Chiaro. Clear.', size: 104, weight: 700, x: 960, y: 210, grad: [0, 1, 2, 3] });
  const tap = new Tap(W);
  // printed summary: a printer slot line, the paper slides out on one bar, then the camera reads her next step
  const P = el('div', '', root, 'position:absolute;inset:0');
  const cam = new Cam(P);
  const slot = el('div', '', cam.el, 'position:absolute;left:430px;top:118px;width:1060px;height:10px;border-radius:5px;background:#1d1d1f;opacity:0');
  const clip = el('div', '', cam.el, 'position:absolute;left:0;top:123px;width:1920px;height:1200px;overflow:hidden');
  const paper = new Pic(clip, U('q3x-patient-summary'), { dsf: 4, crop: [16, 10, 708, 590], radius: 0, shadow: '0 30px 60px rgba(13,31,23,.14)', lift: 0 });
  const S = 1.42, PW = 708 * S, PH = 590 * S;
  return {
    render(t) {
      const foot = t < bt(75), pr = t >= bt(77);
      f.render(t, shots, 0.4); W.style.display = !foot && !pr ? 'block' : 'none'; P.style.display = pr ? 'block' : 'none';
      if (foot) return;
      if (!pr) {
        const ws = [bt(75), bt(75, 1), bt(75, 2), bt(75, 3)];
        row.render(t, ws, bt(77) - 0.34);
        let cur = 0; ws.forEach((s, i) => { if (t >= s + 2 * FR) cur = i; }); if (t >= bt(76, 2) + 2 * FR) cur = 0;
        const e = enter(t, bt(75) - 2 * FR), x = E.in(prog(t, bt(77) - 8 * FR, bt(77))); mv(prog(t, bt(77) - 8 * FR, bt(77)));
        cards.forEach((p, i) => p.place(960, 650 + e.dy, 1.42 * (1 - 0.02 * x), i === cur ? e.a * (1 - x) : 0));
        tap.render(t, bt(76, 2), 960 + (618 - 960) * 1.42, 650 + (466 - 242) * 1.42);
        return;
      }
      slot.style.opacity = E.out(prog(t, bt(77), bt(77) + 0.4)).toFixed(3);
      const k = E.move(prog(t, bt(77, 1), bt(78))); mv(k > 0 && k < 1 ? 0.5 : 0);
      paper.place(960, -PH / 2 + k * (PH + 40), S, 1);
      cam.render(t, [{ t: bt(77), x: 960, y: 540, z: 1.0 }, { t: bt(78), x: 960, y: 540, z: 1.0 }, { t: bt(79) - 0.1, t0: bt(78), x: 960, y: 123 + 40 + (440 - 10) * S, z: 1.45 }]);
    }
  };
}, { dark: t => t < bt(75), outFade: true });

/* ============ 17 · Dosi for both sides, then the whole pharmacy (2:13–2:27): one shot per bar ============ */
const DOSI_VOICE_T = 143.95;   // vo_build.py EXTERN '27' start
scene('peak', bt(79), bt(88), (root) => {
  // Dosi plate: arms open to Anna's side (patient view card) and to the pharmacist's side (sourced answer)
  const dosi = new Foot(root);
  const DS = [
    { t0: bt(79), t1: bt(80), clip: 'dosi-both-sides', from: 1.3, push: [1.0, 1.0] },
    { t0: bt(80), t1: bt(82), clip: 'dosi-both-sides', from: 6.2, push: [1.0, 1.0] },
  ];
  const DC = el('div', '', root, 'position:absolute;inset:0;display:none');
  const cardA = new Pic(DC, U('p5x-dlg-de'), { dsf: 4, crop: [540, 8, 840, 492], radius: 20, shadow: true, lift: 0 });
  const cardP = new Pic(DC, U('s5-assistant-why'), { crop: [0, 0, 410, 315], radius: 20, shadow: true });
  const wA = new Words(DC, { text: 'For~Anna.', size: 64, weight: 700, x: 430, y: 160, grad: [0] });
  const wP = new Words(DC, { text: 'For~the~pharmacist.', size: 64, weight: 700, x: 1490, y: 160, grad: [0] });
  const f = new Foot(root);
  const W = el('div', '', root, 'position:absolute;inset:0');
  const shotsF = [];
  const mk = (src, o) => new Pic(W, U(src), Object.assign({ radius: 22, shadow: true }, o));
  const P = [
    { b: 82, pic: mk('s8-askview-full', { crop: [300, 540, 1060, 270] }), s: 1.12, word: 'Ask.', cx: 1230 },
    { b: 83, pic: mk('r7x-canton-map', { dsf: 4, crop: [-10, -4, 351, 254], bg: '#fff' }), s: 2.4, word: 'Any~canton.' },
    { b: 84, pic: mk('a3-analytics-sample', { crop: [580, 70, 1030, 560], lift: 0 }), s: 1.12, word: 'Plan.' },
    { b: 85, n: 3, pic: mk('l3-learning-askme', { crop: [650, 20, 880, 680], lift: 0 }), s: 1.12, word: 'Learn.' },
  ];
  // Dosi speaks in the learning section with the voice the app ships (recorded with ElevenLabs, played offline)
  const dchip = new VoiceChip(root, 'dosi', DOSI_VOICE_T, 'Dosi’s voice · ElevenLabs', 'Recorded once, played offline', 150, 650);
  P.forEach(p => { p.w = new Words(W, { text: p.word, size: 96, weight: 700, x: 150, y: 540, align: 'left' }); });
  return {
    render(t) {
      const inD = t < bt(82);
      dosi.render(t, DS, 0); DC.style.display = inD ? 'block' : 'none';
      if (inD) {
        dosi.mark.textContent = 'Concept film · real Vax Verify UI';
        const a = enter(t, bt(79, 1.2), 30), p = enter(t, bt(80, 1.2), 30);
        cardA.place(430, 560 + a.dy, 0.66, a.a); cardP.place(1490, 580 + p.dy, 1.32, p.a);
        wA.render(t, [bt(79, 1.6)], bt(82) - 0.3); wP.render(t, [bt(80, 1.6)], bt(82) - 0.3);
      }
      const fs = shotsF.find(s => t >= s.t0 && t < s.t1);
      f.render(t, shotsF, 0.3); W.style.display = !inD && !fs ? 'block' : 'none';
      P.forEach(p => {
        const n = p.n || 1, last = p === P[P.length - 1];
        const on = t >= bt(p.b) && t < bt(p.b + n);
        const e = enter(t, bt(p.b) - 2 * FR, 30), x = last ? 0 : E.in(prog(t, bt(p.b + n) - 8 * FR, bt(p.b + n)));
        p.pic.place(p.cx || 1180, 540 + e.dy, p.s * (1 + 0.035 * prog(t, bt(p.b), bt(p.b + n))) * (1 - 0.02 * x), on ? e.a * (1 - x) : 0);
        p.w.render(t, [bt(p.b, 0.5)], bt(p.b + n) - 0.3);
      });
      dchip.render(t, Math.min(bt(88) - 0.4, DOSI_VOICE_T + 3.3));
    }
  };
}, { outFade: true });

/* ============ 18 · Technical close (2:27–2:33): the counter laptop plate, then the two facts on white ============ */
scene('tech', bt(88), bt(91), (root) => {
  const LAP = [[1135, 580], [1557, 584], [1503, 905], [1072, 864]];
  const lap = new Plate(root, 'counter-laptop-plate', [{ w: 1920, h: 1200, corners: LAP, src: U('r1-results-top'), r: 2, filter: 'saturate(.92) contrast(.94) blur(.4px)' }]);
  const shade = el('div', '', lap.box, 'position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 50%,rgba(10,14,12,.5) 100%)');
  const l1 = new Words(lap.box, { text: 'One~laptop.', size: 120, weight: 700, x: 150, y: 870, align: 'left', color: '#fff', css: 'text-shadow:0 2px 28px rgba(0,0,0,.3)' });
  const W = el('div', '', root, 'position:absolute;inset:0');
  const l2 = new Words(W, { text: 'Local~models.', size: 120, weight: 700, x: 960, y: 450 });
  const l3 = new Words(W, { text: 'No~database.', size: 120, weight: 700, x: 960, y: 600, grad: [0] });
  const LS = { t0: bt(88), t1: bt(89), from: 70, push: [1.0, 1.08], at: [1310, 740], show: [0] };
  return {
    render(t) {
      const lp = lap.render(t, LS); W.style.display = lp ? 'none' : 'block';
      l1.render(t, [bt(88, 0.5)], bt(89) - 0.3);
      l2.render(t, [bt(89)], bt(91) - 0.34); l3.render(t, [bt(89, 2)], bt(91) - 0.34);
    }
  };
}, { outFade: true, dark: t => t < bt(89) });

/* ============ 19 · Next patient: nothing kept (2:33–2:36) ============ */
scene('wipe', bt(91), bt(93), (root) => {
  const UI = el('div', '', root, 'position:absolute;inset:0');
  const full = new Pic(UI, U('c6-consult'), { lift: 0 }), empty = new Pic(UI, U('c0-empty'), { lift: 0 });
  const tap = new Tap(UI);
  const w1 = new Words(root, { text: 'Next~patient.', size: 120, weight: 700, x: 960, y: 470 });
  const w2 = new Words(root, { text: 'Nothing~kept.', size: 120, weight: 700, x: 960, y: 610, grad: [0] });
  return {
    render(t) {
      full.place(960, 540, 1, 1); empty.place(960, 540, 1, 1);
      const k = mv(E.move(prog(t, bt(91, 1) + 2 * FR, bt(92) - 0.3)));
      empty.box.style.clipPath = `inset(0 0 ${(100 - k * 100).toFixed(2)}% 0)`;
      tap.render(t, bt(91, 1), 138, 936);
      const x = mv(E.in(prog(t, bt(92) - 8 * FR, bt(92))));
      UI.style.opacity = (1 - x).toFixed(4); UI.style.transform = `scale(${(1 - 0.02 * x).toFixed(4)})`; UI.style.display = x >= 1 ? 'none' : 'block';
      w1.render(t, [bt(92)], bt(93) - 0.34); w2.render(t, [bt(92, 2)], bt(93) - 0.34);
    }
  };
}, { inFade: true });

/* ============ 20 · Close + logo (2:36–2:46): people map returns, Anna green → mark on the last beat ============ */
scene('close', bt(93), 166.8, (root) => {
  const cv = el('canvas', '', root, 'position:absolute;inset:0'); cv.width = 3840; cv.height = 2160; cv.style.width = '1920px'; cv.style.height = '1080px';
  const cx = cv.getContext('2d'); cx.scale(2, 2);
  const l1 = new Words(root, { text: 'Evidence for the pharmacist.', size: 76, weight: 700, x: 960, y: 820 });
  const l2 = new Words(root, { text: 'Clarity for the patient.', size: 76, weight: 700, x: 960, y: 912, grad: true });
  const logo = el('div', '', root, 'position:absolute;left:0;top:0;width:1920px;height:1080px');
  logo.innerHTML = `<svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;inset:0"><g transform="translate(960 470) scale(5.2) translate(-32 -32)"><g id="syr" transform="rotate(-45 32 32)" fill="none" stroke="#0F1E3D" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 32h10" stroke-width="3.4"/><path d="M11.5 28.8v6.4" stroke-width="3.4"/><rect x="14" y="25.2" width="33" height="13.6" rx="5.5" stroke-width="3.8"/><path d="M20.5 25.2v5.2M25.5 25.2v3.4M30.5 25.2v5.2M35.5 25.2v3.4M40.5 25.2v5.2" stroke-width="2.8"/><path d="M47 32h8.5" stroke-width="3.8"/><path d="M55.5 24.5v15" stroke-width="4.2"/></g><g id="chk"><path d="M33.5 46l6.5 6.5L56.5 36" fill="none" stroke="#FFFFFF" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M33.5 46l6.5 6.5L56.5 36" fill="none" stroke="#14A39A" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/></g></g></svg>`;
  const word = new Words(root, { text: 'Vax~Verify', size: 96, weight: 700, x: 960, y: 760, color: '#0F1E3D', track: '-.035em' });
  const credit = el('div', 'src', root, 'left:0;right:0;top:846px;text-align:center;font-size:20px;opacity:0'); credit.textContent = 'Voice-over, kiosk voice and Dosi’s voice made with ElevenLabs';
  const sy = [...logo.querySelectorAll('#syr > *')]; sy.forEach(p => { p.len = p.getTotalLength(); p.style.strokeDasharray = p.len; });
  const chk = [...logo.querySelectorAll('#chk path')]; chk.forEach(p => { p.len = p.getTotalLength(); p.style.strokeDasharray = p.len; });
  const LAST = bt(95);
  return {
    render(t) {
      const O = window.__OPEN__; cx.clearRect(0, 0, 1920, 1080);
      const mapOut = E.in(prog(t, bt(94) + 0.6, bt(94) + 0.95)); mv(prog(t, bt(94) + 0.6, bt(94) + 0.95));
      if (O && mapOut < 1) {
        const a0 = O.P[0], k = E.move(prog(t, bt(93), bt(94) + 0.6)), s = lerp(1.15, 1.6, k), ox = 960 - a0.x * s, oy = 380 - a0.y * s, icon = s * 4.2;
        const ap = E.out(prog(t, bt(93) - 2 * FR, bt(93) + 0.7)); mv(k);
        O.P.forEach(p => { if (p.i === 0) return; personC(cx, ox + p.x * s, oy + p.y * s, icon * 0.9, '#e3e3e8', ap * (1 - mapOut), p.v); });
        personC(cx, ox + a0.x * s, oy + a0.y * s, icon * 1.25, `rgb(${O.green(a0.x)})`, (1 - mapOut), -1);
      }
      l1.render(t, [bt(93), bt(93, 1), bt(93, 2), bt(93, 3)], bt(94) + 0.6);
      l2.render(t, [bt(93, 4), bt(93, 5), bt(93, 6), bt(93, 7)], bt(94) + 0.6);
      const d0 = bt(94) + 0.95;
      sy.forEach((p, i) => { const k = mv(E.move(prog(t, d0 + i * 0.06, LAST - 0.1))); p.style.strokeDashoffset = (p.len * (1 - k)).toFixed(2); p.style.opacity = k > 0 ? 1 : 0; });
      chk.forEach(p => { const k = mv(E.out(prog(t, LAST - 0.14, LAST + 0.22))); p.style.strokeDashoffset = (p.len * (1 - k)).toFixed(2); p.style.opacity = k > 0 ? 1 : 0; });
      const pk = t > LAST ? Math.sin(clamp((t - LAST) / 0.4) * Math.PI) : 0; if (pk > 0) mv(0.5);
      logo.style.transform = pk > 0 ? `translate(960px,470px) scale(${(1 + 0.03 * pk).toFixed(4)}) translate(-960px,-470px)` : 'none';
      word.render(t, [LAST + 2 * BEAT], 999);
      credit.style.opacity = E.out(prog(t, LAST + 4 * BEAT, LAST + 4 * BEAT + 0.8)).toFixed(3);
    }
  };
}, {});

/* ============ Subtitles: script.md lines, placeholder timing on the picture; retimed to the VO later ============ */
CAPS = [
  [1.0, 2.9, 'This is Anna.'],
  [3.0, 7.9, 'Sixty-nine. Zürich. Today, she’d like her flu shot.'],
  [8.0, 12.9, 'Simple enough. Except Anna isn’t sure what she still needs.'],
  [13.0, 22.9, 'And she isn’t alone. Sixty-three percent of adults in Switzerland say it’s hard to tell whether vaccine information can be trusted.'],
  [23.0, 27.1, 'Yet Anna has carried her answer for years.'],
  [DROP + 0.4, bt(17), 'Right here.'],
  [bt(20), bt(23), 'For the pharmacist, it raises four questions. Is it safe? Is it due? Is it allowed in this canton? Is it covered?'],
  [bt(23), bt(25), 'Eight vaccines. Twenty-six cantons. Every answer needs a source.'],
  [bt(25), bt(27), 'This is Vax Verify.'],
  [bt(27), bt(30), 'It starts at the kiosk, in English, Deutsch, français or italiano.'],
  [bt(30), bt(34), 'Anna picks the flu shot, answers a few questions and takes a number. No name on the ticket.'],
  [bt(34), bt(37), 'Two kiosks, one queue. When Anna reaches the counter, her answers are already waiting.'],
  [bt(39), bt(42), 'One photo of the booklet, read by a model on this laptop.'],
  [bt(42), bt(45), 'The original page stays beside every entry it read.'],
  [bt(45), bt(51), 'A smudged date stays flagged until the pharmacist confirms it. Nothing is guessed.'],
  [bt(51), bt(55), 'It asks only what matters for this vaccine. A missing fact becomes the next question.'],
  [bt(55), bt(60), 'And when a case isn’t for the pharmacy, it says so: refer to a doctor.'],
  [bt(62), bt(64), 'Then the answer: a status for all eight vaccines.'],
  [bt(64), bt(67), 'Each one in four parts: safety, clinical need, canton, insurance. Never blended into one green tick.'],
  [bt(67), bt(72), 'Each part traces to its source: the booklet row, the rule, and the exact passage, with document and page, quoted in the original.'],
  [bt(72), bt(74), 'Switch to French. One tap.'],
  [bt(74), bt(77), 'Anna leaves with her next step in plain words, in her language. Read aloud, if she wants.'],
  [bt(77), bt(79), 'And a printed summary: what she asked for, and what comes next.'],
  [bt(79), bt(80), 'Dosi guides both sides: Anna, in her language,'],
  [bt(80), bt(81), 'and the pharmacist, with answers and their source.'],
  [bt(81), bt(82), 'Any of the twenty-six cantons.'],
  [bt(82), bt(83), 'A plan for next season.'],
  [bt(83), bt(84), 'And the rules, to learn with Dosi.'],
  [bt(84), bt(85), 'Quick questions, answered with their source.'],
  [bt(85), bt(87), 'Built for the whole pharmacy.'],
  [bt(87), bt(91), 'It all runs on one laptop. Local models. No database.'],
  [bt(91), bt(93), 'Next patient, and nothing about Anna is kept.'],
];
/* subtitles timed to the generated voice-over (film/caps.json, written by vo.py) override the placeholder timing */
// every spoken line is burned in (Ludovic, 2026-12-06: subtitles all the time)
if (window.__CAPS__ && window.__CAPS__.length) CAPS = window.__CAPS__.slice();
