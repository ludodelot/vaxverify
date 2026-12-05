// Dosi, the learning-mode mascot.
//  - animated states play an 8-frame WebP sprite sheet (assets/mascot/anim/<action>.webp, tools/cut_strips.py)
//  - the other states are still WebP images on the same canvas from the expression grid (assets/mascot/dosi-<name>.webp, tools/cut_strips.py)
// VVX.mascot.svg(state, {size}) (alias: html) returns a <div class="dosi">; VVX.mascot.set(el, state) swaps the state.
(() => {
  "use strict";
  const X = (window.VVX = window.VVX || {});
  const STATES = ["idle", "talking", "thinking", "listening", "happy", "celebrate", "unsure", "careful", "oops", "hello", "sleeping", "curious", "pointing", "sleepy"];
  // action -> frame order (indices into the 8-frame sheet), fps and what happens at the end:
  // loop true = repeat, "pause" = repeat after a random rest on frame 0, otherwise play once (then `next`, or stay).
  const R8 = [0, 1, 2, 3, 4, 5, 6, 7];
  const ANIM = {
    idle: { seq: R8, fps: 8, loop: "pause" },
    talking: { seq: [2, 1, 2, 0], fps: 8, loop: true },   // soft 3-2-3-1 instead of tall/short at every frame
    thinking: { seq: R8, fps: 8, loop: true },
    happy: { seq: R8, fps: 10, next: "idle" }, celebrate: { seq: R8, fps: 10, next: "idle" },
    hello: { seq: R8, fps: 10, next: "idle" }, oops: { seq: R8, fps: 10, next: "idle" },
    unsure: { seq: R8, fps: 8, stay: true },
  };
  const STILL = { listening: "listening", careful: "careful", pointing: "pointing", sleepy: "sleepy", sleeping: "sleeping", curious: "curious" };
  const V = "20261205hd";
  const sheet = (a) => `assets/mascot/anim/${a}.webp?v=${V}`;
  const still = (n) => `assets/mascot/dosi-${n}.webp?v=${V}`;
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // Preload every sprite sheet and expression.
  const preload = (u) => { try { const i = new Image(); i.src = u; } catch { /* no Image in tests */ } };
  Object.keys(ANIM).forEach((a) => preload(sheet(a)));
  Object.values(STILL).forEach((n) => preload(still(n)));

  const imgs = (el) => [...el.querySelectorAll("img")];
  function showStill(el, name) {
    const [a, b] = imgs(el);
    const cur = a.classList.contains("on") ? a : b, next = cur === a ? b : a;
    if (cur.dataset.f !== name) { next.src = still(name); next.dataset.f = name; next.classList.add("on"); cur.classList.remove("on"); }
    el.dataset.mode = "still";
  }
  const frame = (an, i) => { an.style.backgroundPositionX = `calc(var(--dosi-w) * -${i})`; };
  function clear(el) { clearTimeout(el._seq); clearTimeout(el._pause); el._seq = el._pause = null; }
  function play(el, action, state) {
    const cfg = ANIM[action], an = el.querySelector(".dosi-anim");
    an.style.backgroundImage = `url(${sheet(action)})`;
    el.dataset.mode = "anim";
    frame(an, cfg.seq[0]);
    if (reduced()) return;                       // first frame only
    let k = 0;
    const step = () => {
      if (!el.isConnected || el.dataset.state !== state) return;
      k++;
      if (k >= cfg.seq.length) {
        if (cfg.loop === true) k = 0;
        else if (cfg.loop === "pause") { frame(an, cfg.seq[0]); el._pause = setTimeout(() => play(el, action, state), 1200 + Math.random() * 3200); return; }
        else { if (cfg.next) apply(el, cfg.next); return; }   // "stay" simply keeps the last frame
      }
      frame(an, cfg.seq[k]);
      el._seq = setTimeout(step, 1000 / cfg.fps);
    };
    el._seq = setTimeout(step, 1000 / cfg.fps);
  }
  function apply(el, state) {
    clear(el);
    el.dataset.state = state;
    if (ANIM[state]) play(el, state, state);
    else showStill(el, STILL[state] || "idle");
  }

  function svg(state = "idle", opts = {}) {
    const st = STATES.includes(state) ? state : "idle";
    const w = opts.size || 150;
    const id = `dosi${Math.random().toString(36).slice(2, 8)}`;
    const el = `<div class="dosi" id="${id}" data-state="${st}" data-mode="still" role="img" aria-label="${opts.label || "Dosi, mascot"}" style="--dosi-w:${w}px"><div class="dosi-body"><img alt="" draggable="false" class="on" data-f="idle" src="${still("idle")}"><img alt="" draggable="false"><div class="dosi-anim"></div></div></div>`;
    // Animations start as soon as the node is in the document.
    setTimeout(() => { const n = document.getElementById?.(id); if (n) { n.removeAttribute("id"); apply(n, st); } }, 0);
    return el;
  }

  function set(el, state) {
    const node = !el ? null : el.matches?.(".dosi") ? el : el.querySelector?.(".dosi");
    if (!node || !STATES.includes(state)) return false;
    if (node.dataset.state !== state) apply(node, state);
    return true;
  }

  X.mascot = { svg, html: svg, set, STATES, ANIM };
})();
