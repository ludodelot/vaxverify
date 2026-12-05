// Review extras: antigen tag, reader traps with their own patterns, «Stimmt das Datum?», correction diff, final stamp, empty-section note.
(() => {
const VVX = (window.VVX = window.VVX || {});
VVX.reviewExtras = (e, i) => {
  const { T, esc } = window.VV;
  let html = "";
  // traps
  for (const t of e.review === "open" ? e._traps || [] : []) {
    if (t.kind === "two_digit_year") html += `<p class="trap info">${window.VV.ic("info", "ic ic-s")}<span>${esc(T("trap_year", { w: e.date_text, y: t.y }))} <span class="muted">${esc(T("trap_year_why", { other: t.other }))}</span></span></p>`;
    if (t.kind === "exp") html += `<p class="trap info">${window.VV.ic("info", "ic ic-s")}<span>${esc(T("trap_exp", { d: t.d }))}</span></p>`;
    if (t.kind === "dose") html += `<p class="trap info">${window.VV.ic("info", "ic ic-s")}<span>${esc(T("trap_dose", { w: t.w, a: t.a, b: t.b }))}</span></p>`;
    if (t.kind === "faded") html += `<p class="trap warn">${window.VV.ic("warning", "ic ic-s")}<span>${esc(T("trap_faded"))}</span></p>`;
    if (t.kind === "undocumented") html += `<div class="trap warn undoc">${window.VV.ic("warning", "ic ic-s")}<div><p>${esc(T("trap_undoc"))}</p>
      <div class="undoc-actions" role="group" aria-label="${esc(T("trap_undoc"))}">
        ${[["count", "undoc_count"], ["skip", "undoc_skip"], ["ask", "undoc_ask"]].map(([k, l]) => `<button type="button" class="btn ${e._undoc === k ? "is-on" : ""}" aria-pressed="${e._undoc === k}" data-undoc="${k}" data-i="${i}">${esc(T(l))}</button>`).join("")}
      </div></div></div>`;
  }
  return html;
};
document.addEventListener("click", (ev) => {
  const { S } = window.VV || {}; if (!S) return;
  const u = ev.target.closest("[data-undoc]");
  if (u) {
    const e = S.entries[+u.dataset.i]; e._undoc = u.dataset.undoc;
    if (e._undoc === "skip") e.review = "excluded";
    else { e.flags = e.flags.filter((f) => f !== "undocumented"); if (e.review === "excluded") e.review = "open"; }
    VVX.invalidateAssessment?.();
    window.VV.render(); return;
  }
});
VVX.emptyNote = () => {
  const { S, T, TT, esc } = window.VV;
  if (!S.entries.length) return "";
  const present = new Set(S.entries.map((e) => VVX.vaccineOf(e.antigens)).filter(Boolean));
  const missing = VVX.VACCINES.filter((v) => !present.has(v));
  if (!missing.length) return "";
  return `<p class="empty-note">${window.VV.ic("info", "ic ic-s")}<span>${esc(T("empty_vacc", { list: missing.map((v) => TT("v", v)).join(", ") }))}</span></p>`;
};
})();
