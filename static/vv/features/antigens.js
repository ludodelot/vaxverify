// Antigen system: one colour + one original glyph per in-scope vaccine (no brands). Used in review, results, map, patient view.
(() => {
const VVX = (window.VVX = window.VVX || {});
VVX.VACCINES = ["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"];
VVX.AG_COLOR = { influenza: "#3D6FD6", covid19: "#A3477E", tbe: "#5E7F1F", zoster: "#B8611B", dt: "#4A5A8C", pneumococcal: "#1C7F86", meningococcal: "#8A4A2C", rsv: "#5C7896" };
// entry antigens → vaccine key
VVX.vaccineOf = (antigens = []) => {
  const a = new Set(antigens);
  if (a.has("influenza")) return "influenza";
  if (a.has("covid19")) return "covid19";
  if (a.has("tbe")) return "tbe";
  if (a.has("zoster_rzv") || a.has("zoster_live")) return "zoster";
  if (a.has("tetanus") || a.has("diphtheria")) return "dt";
  if (["pcv13", "pcv15", "pcv20", "pcv21", "ppsv23"].some((x) => a.has(x))) return "pneumococcal";
  if (a.has("meningococcal")) return "meningococcal";
  if (a.has("rsv")) return "rsv";
  return null;
};
const G = {
  influenza: `<circle cx="12" cy="12" r="5.6"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const r = (d * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return `<path d="M${12 + 5.6 * c} ${12 + 5.6 * s}L${12 + 8.4 * c} ${12 + 8.4 * s}"/><circle cx="${12 + 9.3 * c}" cy="${12 + 9.3 * s}" r=".9" fill="currentColor" stroke="none"/>`; }).join("")}<circle cx="10.4" cy="11" r="1"/><circle cx="13.6" cy="13.4" r="1"/>`,
  covid19: `<circle cx="12" cy="12" r="6.2"/>${[30, 90, 150, 210, 270, 330].map((d) => { const r = (d * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return `<path d="M${12 + 6.2 * c} ${12 + 6.2 * s}L${12 + 8.2 * c} ${12 + 8.2 * s}"/><circle cx="${12 + 9.4 * c}" cy="${12 + 9.4 * s}" r="1.5" fill="currentColor" stroke="none"/>`; }).join("")}`,
  tbe: `<ellipse cx="12" cy="14" rx="4.2" ry="5.4"/><circle cx="12" cy="6.6" r="2"/><path d="M8.2 11.5L4.5 9.5M8 14l-4 .2M8.3 16.5l-3.4 2.4M15.8 11.5l3.7-2M16 14l4 .2M15.7 16.5l3.4 2.4"/>`,
  zoster: `<path d="M3 8.5c3-3 6 3 9 0s6 3 9 0"/><path d="M3 15.5c3-3 6 3 9 0s6 3 9 0"/><circle cx="7.5" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r=".9" fill="currentColor" stroke="none"/>`,
  dt: `<path d="M6.5 4h11"/><path d="M12 4v13"/><path d="M10.2 17L12 21l1.8-4"/><path d="M9.5 8h5M9.5 11.5h5"/>`,
  pneumococcal: `<path d="M12 3v7.5"/><path d="M12 10.5l-2.6 2.6M12 10.5l2.6 2.6"/><path d="M9.2 7.5C5.5 7.5 4 12.5 4 16.6c0 1.8 1 3 2.8 3 2 0 3.2-1.2 3.2-3.2V8.3"/><path d="M14.8 7.5c3.7 0 5.2 5 5.2 9.1 0 1.8-1 3-2.8 3-2 0-3.2-1.2-3.2-3.2V8.3"/>`,
  meningococcal: `<path d="M12 5.2c-2.4-2-6.6-.6-6.8 2.6-2 .8-2.2 4.4-.4 5.6-.4 3 2.4 5.4 5.6 4.6.6.8 1.6 1.2 1.6 1.2s1-.4 1.6-1.2c3.2.8 6-1.6 5.6-4.6 1.8-1.2 1.6-4.8-.4-5.6-.2-3.2-4.4-4.6-6.8-2.6z"/><path d="M12 5.2v12.6"/><path d="M8.5 9.5c1 .6 1.6 1.6 1.4 2.8M15.5 9.5c-1 .6-1.6 1.6-1.4 2.8"/>`,
  rsv: `<path d="M8.5 3.5c-2 3-4 5-4 7.4a4 4 0 008 0c0-2.4-2-4.4-4-7.4z"/><path d="M16.5 9c-1.5 2.2-3 3.7-3 5.5a3 3 0 006 0c0-1.8-1.5-3.3-3-5.5z"/><path d="M6.8 11.6c.2 1 .9 1.7 1.8 1.9"/>`,
};
VVX.AG_GLYPHS = G;
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${Object.entries(G).map(([k, v]) => `<symbol id="ag-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join("")}</svg>`;
document.addEventListener("DOMContentLoaded", () => { const d = document.createElement("div"); d.innerHTML = sprite; document.body.prepend(d.firstElementChild); });
VVX.agGlyph = (v, cls = "ag-g") => `<svg class="${cls}" aria-hidden="true" style="color:${VVX.AG_COLOR[v]}"><use href="#ag-${v}"/></svg>`;
VVX.agTag = (v, label) => `<span class="ag-tag" style="--ag:${VVX.AG_COLOR[v]}">${VVX.agGlyph(v)}<span>${window.VV.esc(label ?? window.VV.TT("v", v))}</span></span>`;
// names for the two vaccines that the original UI did not have
const extra = { de: { meningococcal: "Meningokokken", rsv: "RSV" }, fr: { meningococcal: "Méningocoques", rsv: "VRS" }, it: { meningococcal: "Meningococco", rsv: "RSV" }, en: { meningococcal: "Meningococcal", rsv: "RSV" } };
for (const l of Object.keys(extra)) { window.I18N[l].v = { ...window.I18N[l].v, ...extra[l] }; window.I18N[l].ag = { ...window.I18N[l].ag, meningococcal: extra[l].meningococcal, rsv: extra[l].rsv }; }
})();
