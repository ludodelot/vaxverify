// Concept B helpers: DE/FR switch (?lang=fr) and photo framing around the simulated region.
window.BConcept = (() => {
  const lang = new URLSearchParams(location.search).get("lang") === "fr" ? "fr" : "de";
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-de]").forEach((el) => (el.textContent = el.dataset[lang]));
  document.querySelectorAll("[data-l]").forEach((a) => { if (a.dataset.l === lang) a.setAttribute("aria-current", "true"); });
  if (new URLSearchParams(location.search).get("tr") === "reduced") document.documentElement.dataset.transparency = "reduced";
  const rot = (x, y, d, cx, cy) => { const a = d * Math.PI / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const box = (r) => { const S = window.BOOKLET_SIM; const p = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map(([x, y]) => rot(x, y, S.rotate, S.cx, S.cy));
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
  function review(row) {
    const S = window.BOOKLET_SIM, r = S.regions[row], b = box(r);
    const frame = () => {
      const W = innerWidth, H = innerHeight, narrow = W <= 900;
      const areaW = narrow ? W : W - 600, areaH = narrow ? H * 0.42 : H, cy = narrow ? 90 + areaH / 2 : H / 2;
      const s = Math.min((areaW * 0.86) / b.w, narrow ? 2.2 : 2.6);
      const x = areaW / 2 - (b.x + b.w / 2) * s, y = cy - (b.y + b.h / 2) * s;
      document.getElementById("canvas").style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    };
    document.getElementById("ov").innerHTML = `<g transform="rotate(${S.rotate} ${S.cx} ${S.cy})"><path fill="rgba(8,7,6,.55)" fill-rule="evenodd" d="M-3000 -3000H5000V5000H-3000Z M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z"/><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8" fill="none" stroke="#fff" stroke-width="3"/></g>`;
    const d = box({ x: r.x, y: r.y, w: 175, h: r.h }); // date column only
    const crop = document.getElementById("crop"); crop.setAttribute("viewBox", `${d.x - 6} ${d.y - 26} ${d.w + 12} ${d.h + 30}`); crop.setAttribute("preserveAspectRatio", "xMidYMid meet");
    frame(); addEventListener("resize", frame);
  }
  return { review, lang };
})();
