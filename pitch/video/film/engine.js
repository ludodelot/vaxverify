/* Vax Verify film engine: one deterministic timeline, render(T) for T in seconds of the song.
   Primitives follow pitch/video/CRAFT.md (curves, durations, word reveal, taps, veil, evidence line). */
'use strict';
const BEATS = window.__BEATS__;                       // injected from audio-beats.json
const BPM = 143.6, BEAT = 60 / BPM, BAR = 4 * BEAT;
const D = BEATS.downbeats.slice();
while (D.length < 110) D.push(+(D[D.length - 1] + BAR).toFixed(3));
/** time of downbeat i (fractional i = fraction of a bar), plus optional beats */
const bt = (i, beats = 0) => { const k = Math.floor(i), f = i - k; return D[k] + f * BAR + beats * BEAT; };
const FPS = 25, FR = 1 / FPS;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;

/* cubic-bezier(x1,y1,x2,y2) → easing function */
function bez(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = t => ((ax * t + bx) * t + cx) * t, Y = t => ((ay * t + by) * t + cy) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x; for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6) break; if (Math.abs(d) < 1e-6) break; t -= e / d; } t = clamp(t); return Y(t); };
}
const E = { out: bez(.16, 1, .3, 1), in: bez(.7, 0, .84, 0), move: bez(.65, 0, .35, 1) };
/* spring (stiffness 170, damping 26, mass 1), t in seconds since start → 0..1 (+ tiny overshoot) */
function spring(t, k = 170, c = 26, m = 1) {
  if (t <= 0) return 0; const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
  if (z >= 1) return 1 - (1 + w0 * t) * Math.exp(-w0 * t);
  const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
}

/* ---- motion bookkeeping: anything mid-animation flags the frame for motion-blur subframes ---- */
let MOVING = false;
const mv = k => { if (k > 0.0005 && k < 0.9995) MOVING = true; return k; };

/* ---- DOM helpers ---- */
function el(tag, cls, parent, css) { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; if (parent) parent.appendChild(e); return e; }
const IMG_DSF = {};                                   // natural px per CSS px for each capture
function capDsf(src) { return /\/[a-z]\d+x-/.test(src) ? 4 : 2; }

/* ---- Words: one line, word-by-word reveal on beats; gradient spans the whole line ---- */
class Words {
  constructor(parent, o) {
    this.o = Object.assign({ size: 120, weight: 680, x: 960, y: 540, align: 'center', color: '#1d1d1f', grad: null, gap: null }, o);
    const L = this.o;
    this.el = el('div', 'txt', parent);
    const track = L.size >= 100 ? '-.045em' : L.size >= 40 ? '-.025em' : '-.01em';
    this.el.style.cssText = `font-size:${L.size}px;font-weight:${L.weight};letter-spacing:${L.track || track};line-height:1.02;color:${L.color};${L.css || ''}`;
    const words = Array.isArray(L.text) ? L.text : L.text.split(' ');
    this.spans = words.map((w, i) => { const s = el('span', 'w', this.el); s.innerHTML = w.replace(/~/g, '&nbsp;'); if (i < words.length - 1) this.el.appendChild(document.createTextNode(' ')); return s; });
    this.gradIdx = L.grad === true ? words.map((_, i) => i) : (L.grad || []);
    this.gradIdx.forEach(i => this.spans[i].classList.add('grad'));
    Words.all.push(this);
  }
  layout() {
    const hidden = []; for (let n = this.el.parentElement; n && n.id !== 'stage'; n = n.parentElement) { if (getComputedStyle(n).display === 'none') { hidden.push([n, n.style.display]); n.style.display = 'block'; } }
    const L = this.o, w = this.el.offsetWidth, h = this.el.offsetHeight;
    this.el.style.left = (L.align === 'center' ? L.x - w / 2 : L.align === 'right' ? L.x - w : L.x) + 'px';
    this.el.style.top = (L.y - h / 2) + 'px';
    this.gradIdx.forEach(i => { const s = this.spans[i]; s.style.backgroundSize = w + 'px 100%'; s.style.backgroundPosition = (-s.offsetLeft) + 'px 0'; });
    hidden.forEach(([n, d]) => { n.style.display = d; });
  }
  /** starts: absolute start time per word (array) or first start (number, 1 beat stagger); tOut: exit start */
  render(t, starts, tOut = Infinity, o = {}) {
    const n = this.spans.length, st = Array.isArray(starts) ? starts : this.spans.map((_, i) => starts + i * (o.stagger ?? BEAT));
    const dur = o.dur ?? 0.6, xd = o.exit ?? 0.34;
    const ko = mv(E.in(prog(t, tOut, tOut + xd)));
    let any = false;
    this.spans.forEach((s, i) => {
      const k = mv(E.out(prog(t, st[i], st[i] + dur)));
      const a = k * (1 - ko); if (a > 0) any = true;
      s.style.opacity = a.toFixed(4);
      const dy = (1 - k) * 0.35 - ko * 0.12, bl = (1 - k) * 8 + ko * 6;
      s.style.transform = (dy !== 0) ? `translateY(${dy.toFixed(4)}em)` : 'none';
      s.style.filter = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : 'none';
    });
    this.el.style.visibility = any ? 'visible' : 'hidden';
  }
}
Words.all = [];

/* ---- Pic: a UI capture (or crop of one) shown as an object. Coordinates in CSS px of the capture. ---- */
class Pic {
  constructor(parent, src, o = {}) {
    this.o = Object.assign({ crop: null, radius: 0, shadow: false, bg: null }, o);
    this.box = el('div', 'pic', parent);
    this.img = el('img', '', this.box); this.img.decoding = 'sync'; this.img.src = src; this.src = src;
    this.dsf = o.dsf || capDsf(src);
    if (this.o.radius) this.box.style.borderRadius = this.o.radius + 'px';
    if (this.o.shadow) this.box.style.boxShadow = this.o.shadow === true ? '0 40px 80px rgba(13,31,23,.12), 0 6px 18px rgba(13,31,23,.06)' : this.o.shadow;
    if (this.o.bg) this.box.style.background = this.o.bg;
    if (this.o.lift !== 0) this.img.style.filter = `brightness(${this.o.lift || 1.017})`;
    this.ready = this.img.decode().catch(() => {}).then(() => this.fit());
    Pic.all.push(this);
  }
  fit() {
    const nw = this.img.naturalWidth / this.dsf, nh = this.img.naturalHeight / this.dsf;
    const c = this.o.crop || [0, 0, nw, nh];
    this.w = c[2]; this.h = c[3];
    this.box.style.width = c[2] + 'px'; this.box.style.height = c[3] + 'px';
    this.img.style.width = nw + 'px'; this.img.style.height = nh + 'px';
    this.img.style.transform = `translate(${-c[0]}px,${-c[1]}px)`;
  }
  swap(src) { if (this.src !== src) { this.src = src; this.img.src = src; } }
  /** place: x,y = centre in parent coords, s = scale, a = opacity */
  place(x, y, s = 1, a = 1, extra = '') {
    this.box.style.transform = `translate(${(x - this.w / 2).toFixed(2)}px,${(y - this.h / 2).toFixed(2)}px) scale(${s.toFixed(5)}) ${extra}`;
    this.box.style.transformOrigin = '50% 50%';
    this.box.style.opacity = a.toFixed(4);
    this.box.style.visibility = a > 0.001 ? 'visible' : 'hidden';
  }
}
Pic.all = [];

/* ---- Camera: a world div moved with keyframes [{t, x, y, z}], eased with E.move between keys ---- */
class Cam {
  constructor(parent) { this.el = el('div', 'world', parent); }
  render(t, keys) {
    let k = keys[0];
    if (t >= keys[keys.length - 1].t) k = keys[keys.length - 1];
    else for (let i = 0; i < keys.length - 1; i++) {
      const A = keys[i], B = keys[i + 1];
      if (t >= A.t && t < B.t) {
        const e = mv((B.ease || E.move)(prog(t, B.t0 ?? A.t, B.t)));
        const zA = Math.log(A.z || 1), zB = Math.log(B.z || 1);
        k = { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e), z: Math.exp(lerp(zA, zB, e)) };
        break;
      }
    }
    this.el.style.transform = `translate(960px,540px) scale(${k.z.toFixed(5)}) translate(${(-k.x).toFixed(2)}px,${(-k.y).toFixed(2)}px)`;
    return k;
  }
}

/* ---- Footage: pre-graded 25 fps JPEG frames (film/footage/<clip>/0001.jpg) ---- */
class Foot {
  constructor(parent) { this.box = el('div', 'foot', parent); this.img = el('img', '', this.box); this.cur = ''; this.mark = el('div', 'mark', this.box); this.mark.textContent = 'Concept film'; this.shade = el('div', 'shade', this.box); }
  /** shots: [{t0,t1,clip,from,push:[s0,s1],ox,oy}] — cut on t0 */
  render(t, shots, shade = 0) {
    const sh = shots.find(s => t >= s.t0 && t < s.t1);
    this.box.style.visibility = sh ? 'visible' : 'hidden';
    if (!sh) return null;
    let src;
    if (sh.src) src = sh.src;
    else { const max = Foot.len[sh.clip] || 250; let f = clamp(Math.round((sh.from + (t - sh.t0) * (sh.speed || 1)) * FPS) + 1, 1, max); if (sh.step) f = Math.floor((f - 1) / sh.step) * sh.step + 1; src = `footage/${sh.clip}/${String(f).padStart(4, '0')}.jpg`; }
    const mk = sh.mark ?? 'Concept film'; if (this.mark.textContent !== mk) this.mark.textContent = mk;
    this.img.style.objectPosition = sh.pos || '50% 50%';
    if (src !== this.cur) { this.cur = src; this.img.src = src; }
    const p = sh.push || [1.0, 1.04];
    const k = prog(t, sh.t0, sh.t1);
    const s = lerp(p[0], p[1], sh.pushEase ? sh.pushEase(k) : k);
    this.img.style.transform = `translate(${(sh.ox || 0)}px,${(sh.oy || 0)}px) scale(${s.toFixed(5)})`;
    this.img.style.transformOrigin = sh.origin || '50% 50%';
    this.shade.style.opacity = shade;
    return sh;
  }
}
Foot.len = { 'pharmacy-kiosk-concept': 500 };

/* ---- Tap: soft 44px dark circle at 12%, scales in from .85 and out ---- */
class Tap {
  constructor(parent) { this.e = el('div', 'tap', parent); }
  render(t, t0, x, y) {
    const a = prog(t, t0 - 0.12, t0), b = prog(t, t0 + 0.08, t0 + 0.42);
    const on = t > t0 - 0.12 && t < t0 + 0.42;
    this.e.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    mv(0.5);
    const s = 0.85 + 0.15 * E.out(a) + 0.1 * E.out(b);
    this.e.style.opacity = (0.12 * E.out(a) * (1 - E.in(b)) / 0.12).toFixed(3);
    this.e.style.transform = `translate(${x - 22}px,${y - 22}px) scale(${s.toFixed(4)})`;
  }
}

/* ---- Veil: white 55% everywhere except a focus rect ---- */
class Veil {
  constructor(parent) { this.e = el('div', 'veil', parent); }
  render(t, a, b, r, radius = 14) {
    const k = mv(E.out(prog(t, a, a + 0.6))) * (1 - mv(E.in(prog(t, b, b + 0.3))));
    this.e.style.visibility = k > 0.001 ? 'visible' : 'hidden';
    this.e.style.opacity = k.toFixed(4);
    Object.assign(this.e.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px', borderRadius: radius + 'px' });
  }
}

/* ---- Evidence line: orange stroke drawn with stroke-dashoffset, ending in a 6px dot ---- */
class Line {
  constructor(svg, d) {
    this.p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); this.p.setAttribute('d', d); this.p.setAttribute('class', 'evline'); svg.appendChild(this.p);
    this.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); this.dot.setAttribute('r', 6); this.dot.setAttribute('class', 'evdot'); svg.appendChild(this.dot);
    this.len = this.p.getTotalLength(); this.p.style.strokeDasharray = this.len;
  }
  render(t, t0, dur = BAR, a = 1) {
    const k = mv(E.move(prog(t, t0, t0 + dur)));
    this.p.style.strokeDashoffset = (this.len * (1 - k)).toFixed(2);
    this.p.style.opacity = k > 0 ? a : 0;
    const pt = this.p.getPointAtLength(this.len * k);
    this.dot.setAttribute('cx', pt.x); this.dot.setAttribute('cy', pt.y);
    this.dot.style.opacity = k > 0.02 ? a : 0;
  }
}

/* ---- Voice chip: speaker icon + bars driven by the clip's real envelope (voice-env.json) + label ---- */
class VoiceChip {
  constructor(parent, key, t0, label, sub, x, y) {
    this.key = key; this.t0 = t0; this.x = x; this.y = y;
    this.e = el('div', 'vchip', parent);
    this.e.innerHTML = `<span class="ico"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="#fff"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></span><span class="bars">${'<i></i>'.repeat(9)}</span><span><b>${label}</b><small>${sub}</small></span>`;
    this.bars = [...this.e.querySelectorAll('.bars i')];
  }
  render(t, tOut) {
    const env = (window.__VENV__ || {})[this.key] || [], len = env.length / 50;
    const a = mv(E.out(prog(t, this.t0 - 0.35, this.t0 + 0.2))) * (1 - mv(E.in(prog(t, tOut, tOut + 0.35))));
    this.e.style.visibility = a > 0.001 ? 'visible' : 'hidden'; if (a <= 0.001) return;
    this.e.style.opacity = a.toFixed(3);
    this.e.style.transform = `translate(${this.x}px,${(this.y + (1 - a) * 18).toFixed(1)}px)`;
    const i = Math.floor((t - this.t0) * 50);
    this.bars.forEach((b, k) => { const j = i - Math.abs(k - 4) * 2; const v = (j >= 0 && j < env.length) ? env[j] : 0; b.style.height = (6 + 34 * v * (1 - Math.abs(k - 4) * 0.08)).toFixed(1) + 'px'; });
    if (t > this.t0 && t < this.t0 + len) mv(0.5);
  }
}

/* ---- Scene registry ---- */
const SCENES = [];
/* o.inFade / o.outFade: white scenes enter (3-frame overlap with the previous exit) and exit over 8 frames; footage hard-cuts */
function scene(name, t0, t1, build, o = {}) { const root = el('div', 'scene', document.getElementById('scenes')); root.dataset.name = name; const s = Object.assign({ name, t0, t1, root, pre: 0, post: 0, dark: false, inFade: false, outFade: false }, o); if (s.inFade) s.pre = Math.max(s.pre, 3 * FR); s.api = build(root, s) || {}; SCENES.push(s); return s; }
function sceneFade(s, T) {
  const ki = s.inFade ? E.out(prog(T, s.t0 - 3 * FR, s.t0 + 0.32)) : 1, ko = s.outFade ? E.in(prog(T, s.t1 - 8 * FR, s.t1)) : 0;
  if (ki < 1 || ko > 0) { mv(0.5); s.root.style.opacity = (ki * (1 - ko)).toFixed(4); s.root.style.transform = `scale(${(1 + 0.012 * (1 - ki) - 0.02 * ko).toFixed(5)})`; s.root.style.filter = ko > 0.02 || ki < 0.98 ? `blur(${(4 * ko + 3 * (1 - ki)).toFixed(2)}px)` : 'none'; }
  else { s.root.style.opacity = 1; s.root.style.transform = 'none'; s.root.style.filter = 'none'; }
}

/* ---- Subtitles (timed to the VO; placeholder timing from script.md until the VO exists) ---- */
let CAPS = [];
function splitCaps(list) {
  const out = [];
  for (const [a, b, text] of list) {
    if (!text) continue;
    const parts = []; let cur = '';
    for (const sent of text.match(/[^.!?:]+[.!?:]+|[^.!?:]+$/g).map(x => x.trim())) {
      if ((cur + ' ' + sent).trim().length <= 84) cur = (cur + ' ' + sent).trim();
      else if (sent.length > 84) { if (cur) parts.push(cur); const ws = sent.split(' '); cur = ''; for (const w of ws) { if ((cur + ' ' + w).trim().length > 60 && cur) { parts.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } }
      else { if (cur) parts.push(cur); cur = sent; }
    }
    if (cur) parts.push(cur);
    const tot = parts.reduce((n, p) => n + p.length, 0); let t = a;
    parts.forEach(p => { const d = (b - a) * p.length / tot; out.push([t, t + d, p]); t += d; });
  }
  return out;
}
function renderCaps(T, dark) {
  if (!CAPS.split) { CAPS = splitCaps(CAPS); CAPS.split = true; }
  const c = CAPS.find(c => T >= c[0] && T < c[1]);
  const cap = document.getElementById('cap');
  cap.textContent = c ? c[2] : '';
  cap.classList.toggle('dark', !!dark);
  document.getElementById('band').style.opacity = (!dark && c && c[2]) ? 1 : 0;
}

function render(T) {
  MOVING = false;
  let dark = false;
  for (const s of SCENES) {
    const on = T >= s.t0 - s.pre && T < s.t1 + s.post;
    s.root.style.display = on ? 'block' : 'none';
    if (on) { sceneFade(s, T); s.api.render && s.api.render(T, s); if (T >= s.t0 && T < s.t1 && (typeof s.dark === 'function' ? s.dark(T) : s.dark)) dark = true; }
  }
  renderCaps(T, dark);
  window.__T = T;
  return MOVING;
}
/* resolves once every visible image has decoded (offline renderer waits on this) */
async function ready() {
  const imgs = [...document.querySelectorAll('#stage img')].filter(i => i.offsetParent !== null || i.closest('.scene')?.style.display === 'block');
  await Promise.all(imgs.map(i => (i.complete && i.naturalWidth) ? null : i.decode().catch(() => {})));
  await document.fonts.ready;
  return true;
}
window.render = render; window.ready = ready;

/* ---- Corner pin: map an element of size w×h onto 4 points [[x,y]×4: TL, TR, BR, BL] (screen replacement on plates) ---- */
function homography(w, h, p) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = p[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
  // solve 8×8 by Gaussian elimination
  const n = 8; for (let i = 0; i < n; i++) { let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; [B[i], B[m]] = [B[m], B[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; } }
  const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = B[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  const [a, b, c, d, e, f, g, hh] = x;
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}
/* deterministic monochrome grain tile for screens pinned on plates */
const GRAIN = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256); let sd = 3; for (let i = 0; i < im.data.length; i += 4) { sd = (sd * 16807) % 2147483647; const v = 128 + ((sd / 2147483647) - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c.toDataURL(); })();
function pin(elm, w, h, pts) { elm.style.transformOrigin = '0 0'; elm.style.transform = homography(w, h, pts); }

/* ---- Plate: a locked-off concept-film plate with real UI pinned on its screen(s) and an optional push-in ---- */
class Plate {
  constructor(parent, clip, screens, mark = 'Concept film · real Vax Verify UI on screen') {
    this.box = el('div', 'foot', parent); this.box.style.display = 'none';
    this.w = el('div', '', this.box, 'position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0');
    this.img = el('img', '', this.w, 'position:absolute;left:0;top:0;width:1920px;height:1080px'); this.cur = ''; this.clip = clip;
    this.screens = screens.map(s => {
      const d = el('div', '', this.w, `position:absolute;left:0;top:0;width:${s.w}px;height:${s.h}px;overflow:hidden;border-radius:${s.r || 4}px;background:#1a1f1c;box-shadow:0 0 ${s.w * 0.05}px ${s.w * 0.008}px rgba(255,246,226,${s.glow ?? 0.16})`);
      const ims = (s.srcs || [s.src]).map(src => { const im = el('img', '', d, `position:absolute;left:0;top:0;width:${s.w}px;height:${s.h}px;filter:${s.filter || 'saturate(.86) brightness(.955) contrast(.9) sepia(.07) blur(.5px)'}`); im.src = src; return im; });
      // screen-in-room layers: warm room light, glass reflection, panel falloff + bezel edge, sensor grain matched to the plate
      el('div', '', d, `position:absolute;inset:0;background:rgba(255,232,196,${s.tint ?? 0.09});mix-blend-mode:multiply`);
      el('div', '', d, `position:absolute;inset:0;background:linear-gradient(${s.glassAngle ?? 118}deg,rgba(255,255,255,0) 28%,rgba(255,255,255,.11) 44%,rgba(255,255,255,.03) 52%,rgba(255,255,255,0) 64%);mix-blend-mode:screen`);
      el('div', '', d, `position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,rgba(0,0,0,0) 55%,rgba(20,16,10,.16) 100%);box-shadow:inset 0 0 0 ${Math.max(1.5, s.w * 0.003)}px rgba(0,0,0,.42),inset 0 ${s.w * 0.01}px ${s.w * 0.03}px rgba(0,0,0,.16)`);
      const grain = el('div', '', d, `position:absolute;inset:-64px;background-image:url(${GRAIN});background-size:${Math.round(s.w / 4)}px;opacity:${s.grain ?? 0.07};mix-blend-mode:overlay`);
      pin(d, s.w, s.h, s.corners); return { d, ims, s, grain };
    });
    this.mark = el('div', 'mark', this.box); this.mark.textContent = mark;
  }
  /** shot: {t0,t1,from (frame), speed, push:[z0,z1], at:[cx,cy], show:[index per screen] or fn(t)->[i...]} */
  render(t, shot) {
    const on = shot && t >= shot.t0 && t < shot.t1; this.box.style.display = on ? 'block' : 'none'; if (!on) return false;
    const f = Math.max(1, Math.min(250, Math.round(shot.from + (t - shot.t0) * 25 * (shot.speed || 1))));
    const src = `footage/${this.clip}/${String(f).padStart(4, '0')}.jpg`; if (src !== this.cur) { this.cur = src; this.img.src = src; }
    const k = (shot.ease || E.move)(prog(t, shot.t0, shot.t1)); const [z0, z1] = shot.push || [1, 1]; const z = z0 + (z1 - z0) * k; if (z0 !== z1) mv(0.5);
    const [cx, cy] = shot.at || [960, 540];
    this.w.style.transform = `translate(${(cx * (1 - z)).toFixed(2)}px,${(cy * (1 - z)).toFixed(2)}px) scale(${z.toFixed(4)})`;
    const show = typeof shot.show === 'function' ? shot.show(t) : (shot.show || []);
    this.screens.forEach((sc, i) => sc.ims.forEach((im, j) => { im.style.opacity = (show[i] ?? 0) === j ? 1 : 0; }));
    const fr = Math.round(t * 25); this.screens.forEach(sc => { sc.grain.style.transform = `translate(${((fr * 37) % 64) - 32}px,${((fr * 53) % 64) - 32}px)`; });
    return true;
  }
}
