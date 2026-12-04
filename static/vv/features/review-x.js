// Review extras: antigen tag, reader traps with their own patterns, «Stimmt das Datum?», correction diff, final stamp, empty-section note.
(() => {
const VVX = (window.VVX = window.VVX || {});
const rot = (x, y, d, cx, cy) => { const a = (d * Math.PI) / 180, dx = x - cx, dy = y - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]; };
function dateCrop(e) {
  const { S, SIM, esc, T } = window.VV;
  if (S.coords !== "sim" || !e._sim_region || S.ownPhoto || !S.photo) return "";
  const r = SIM.regions[e._sim_region];
  const pts = [[r.x, r.y], [r.x + 172, r.y], [r.x + 172, r.y + r.h], [r.x, r.y + r.h]].map(([x, y]) => rot(x, y, SIM.rotate, SIM.cx, SIM.cy));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x = Math.min(...xs) - 4, y = Math.min(...ys) - 2, w = Math.max(...xs) - x + 4, h = Math.max(...ys) - y + 2;
  return `<svg class="qd-crop" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(T("q_date_written"))}"><image href="assets/booklet-demo.jpg" width="1600" height="1100"/></svg>`;
}
function diffHtml(a, b) {
  const { esc } = window.VV; let out = "";
  for (let k = 0; k < Math.max(a.length, b.length); k++) out += a[k] === b[k] ? esc(b[k] ?? "") : `<mark>${esc(b[k] ?? "")}</mark>`;
  return out;
}
VVX.reviewExtras = (e, i) => {
  const { S, T, esc, fmtDate, isEdited } = window.VV;
  const v = VVX.vaccineOf(e.antigens); let html = "";
  if (v) html += `<div class="rx-ag">${VVX.agTag(v)}</div>`;
  const o = S.original[e.row] || {};
  // correction diff
  if (o.date && e.date && o.date !== e.date) {
    const a = fmtDate(o.date, "day"), b = fmtDate(e.date, e.date_precision);
    html += `<p class="rx-diff">${window.VV.ic("state-corrected", "ic ic-s")}<span><s>${esc(a)}</s> → <span class="data">${diffHtml(a, b)}</span></span></p>`;
  }
  // «Stimmt das Datum?»
  const crop = dateCrop(e);
  if (e.review === "open" && e.date && e.date_precision === "day" && (e.field_confidence?.date ?? 1) < 0.75 && !isEdited(e)) {
    html += `<div class="qdate" role="group" aria-labelledby="qd-${e.row}">
      <p class="qd-h" id="qd-${e.row}">${esc(T("q_date"))}</p>
      <div class="qd-pair">${crop ? `<figure>${crop}<figcaption>${esc(T("q_date_written"))}</figcaption></figure>` : `<figure class="qd-w"><span class="data">«${esc(e.date_text || "–")}»</span><figcaption>${esc(T("q_date_written"))}</figcaption></figure>`}
        <figure class="qd-r"><span class="data">${esc(fmtDate(e.date, e.date_precision))}</span><figcaption>${esc(T("q_date_read"))}</figcaption></figure></div>
      <div class="qd-actions"><button type="button" class="btn btn-confirm" data-act="confirm" data-i="${i}">${window.VV.ic("confirm", "ic ic-s")}${esc(T("q_date_yes"))}</button>
        <button type="button" class="btn" data-qdfix="${e.row}">${window.VV.ic("edit", "ic ic-s")}${esc(T("q_date_fix"))}</button></div></div>`;
  }
  // traps
  for (const t of e._traps || []) {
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
    window.VV.render(); return;
  }
  const f = ev.target.closest("[data-qdfix]");
  if (f) { const el = document.getElementById(`f-date-${f.dataset.qdfix}`); el?.focus(); el?.select?.(); }
});
VVX.doneStamp = (counts) => {
  const { S, T, esc, ic } = window.VV;
  if (!S.entries.length || counts.open) return "";
  const x = S.entries.filter((e) => e.review === "excluded").length;
  return `<div class="done-stamp" role="status"><span class="stamp big ok">${esc(T("done_title"))}<small>${esc(T("done_sub", { c: counts.confirmed, x }))}</small></span>
    <button type="button" class="btn btn-primary" data-act="to-facts">${esc(T("next_facts"))}${ic("next-action", "ic ic-s")}</button></div>`;
};
VVX.emptyNote = () => {
  const { S, T, TT, esc } = window.VV;
  if (!S.entries.length) return "";
  const present = new Set(S.entries.map((e) => VVX.vaccineOf(e.antigens)).filter(Boolean));
  const missing = VVX.VACCINES.filter((v) => !present.has(v));
  if (!missing.length) return "";
  return `<p class="empty-note">${window.VV.ic("info", "ic ic-s")}<span>${esc(T("empty_vacc", { list: missing.map((v) => TT("v", v)).join(", ") }))}</span></p>`;
};
})();
