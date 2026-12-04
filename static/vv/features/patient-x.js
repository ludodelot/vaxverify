// Patient view (turn-to-customer, own language, read aloud) and handoff texts (referral note, documentation summary). Nothing is stored.
(() => {
const VVX = (window.VVX = window.VVX || {});
const LANGS = { de: "Deutsch", fr: "Français", it: "Italiano", en: "English" };
const SPEECH = { de: "de-CH", fr: "fr-CH", it: "it-CH", en: "en-GB" };
let plang = "fr";
function patientHtml() {
  const { S, esc, T } = window.VV; const P = window.TEAM.patient;
  const L = (S.layersNow || []).filter((x) => ["due", "catch", "refer", "missing"].includes(x.verdict));
  const t = (k) => window.I18N[plang][k] ?? T(k);
  return `<div class="pv" lang="${plang}">
    <header class="pv-head"><img src="assets/brand/vaxverify-mark.svg" alt="" width="40" height="40"><h2 id="pv-h">${esc(t("patient_title"))}</h2>
      <label class="pv-lang">${esc(T("patient_lang"))} <select class="input" id="pv-lang">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" ${k === plang ? "selected" : ""}>${n}</option>`).join("")}</select></label></header>
    <ol class="pv-list">${L.map((x) => { const pt = P.texts[x.v] || {}; return `<li>${VVX.agGlyph(x.v, "pv-g")}<div><h3>${esc((window.I18N[plang].v || {})[x.v] || x.v)}</h3><p>${esc(pt[plang] || pt.de || "")}</p></div></li>`; }).join("")}</ol>
    <p class="pv-safety">${esc(P.safety[plang] || "")}</p>
    <footer class="pv-foot"><button type="button" class="btn btn-l" id="pv-read">${window.VV.ic("patient", "ic ic-s")}${esc(t("read_aloud"))}</button>
      <button type="button" class="btn btn-primary btn-l" id="pv-close">${esc(T("turn_back"))}</button></footer></div>`;
}
VVX.openPatient = (lang) => {
  if (lang) plang = lang; const d = document.getElementById("dlg-patient");
  if (!window.VV.S.layersNow) { window.VV.computeResults(); }
  document.getElementById("pv-body").innerHTML = patientHtml(); if (!d.open) d.showModal();
};
document.addEventListener("change", (ev) => { if (ev.target.id === "pv-lang") { plang = ev.target.value; speechSynthesis?.cancel?.(); VVX.openPatient(); document.getElementById("pv-lang").focus(); } });
document.addEventListener("click", (ev) => {
  if (ev.target.closest("#pv-close")) { speechSynthesis?.cancel?.(); document.getElementById("dlg-patient").close(); }
  if (ev.target.closest("#pv-read") && "speechSynthesis" in window) {
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
    const txt = [...document.querySelectorAll(".pv-list h3, .pv-list p, .pv-safety")].map((n) => n.textContent).join(". ");
    const u = new SpeechSynthesisUtterance(txt); u.lang = SPEECH[plang]; u.rate = 0.95; speechSynthesis.speak(u);
  }
});

// ---------- handoff ----------
function handoffText(kind) {
  const { S, T, TT, fmtDate, CANTON_NAMES } = window.VV; const TEAM = window.TEAM;
  const L = S.layersNow || []; const age = window.VV.ageOn(S.person.birth, S.person.ref);
  const canton = S.person.canton || S.pharmacyCanton;
  const lines = [];
  if (kind === "referral") {
    lines.push(T("ref_title"), "".padEnd(T("ref_title").length, "="), "");
    lines.push(`${T("wi_age")}: ${age ?? "–"} · ${T("canton")}: ${canton} (${CANTON_NAMES[canton]}) · ${T("ref_date")}: ${fmtDate(S.person.ref, "day")}`, "");
    L.filter((x) => x.verdict === "refer").forEach((x) => {
      const why = x.safety.k === "refer" ? x.safety.rules : x.canton.conflicts.length ? x.canton.conflicts.map((c) => c.id) : ["GEN-02"];
      lines.push(`• ${TT("v", x.v)}: ${why.map((id) => { const r = TEAM.rules.find((y) => y.id === id); return r ? `${id} – ${r.rule}` : id; }).join(" | ")}`);
    });
  } else {
    lines.push(T("doc_title"), "".padEnd(T("doc_title").length, "="), "");
    lines.push(`${T("ref_date")}: ${fmtDate(S.person.ref, "day")} · ${T("pharmacy_canton")}: ${S.pharmacyCanton} · ${T("wi_age")}: ${age ?? "–"}`);
    lines.push(`${T("ops_version")}: ${T("rule_sheet")} · ${TEAM.source.cantonal_table}`, "");
    lines.push(T("confirmed_entries") + ":");
    S.entries.forEach((e) => lines.push(`  ${String(e.row).padStart(2)}  ${(fmtDate(e.date, e.date_precision) || "–").padEnd(10)}  ${(e.product_name || e.raw_text || "–").padEnd(16)}  ${window.VV.stLabel(window.VV.entryState(e))}`));
    lines.push("", T("res_title") + ":");
    L.forEach((x) => lines.push(`  ${TT("v", x.v).padEnd(34)} ${T({ due: "v_due", catch: "v_catch", ok: "v_ok", missing: "v_missing", refer: "v_refer", none: "v_none" }[x.verdict])}`));
    lines.push("", `${T("demo")}: ${T("layers_note")}`);
  }
  lines.push("", T("not_stored"));
  return lines.join("\n");
}
VVX.openHandoff = (kind) => {
  const { T, openDialog } = window.VV; if (!window.VV.S.layersNow) return;
  document.getElementById("dlg-handoff-h").textContent = T(kind === "referral" ? "ref_title" : "doc_title");
  document.getElementById("handoff-text").textContent = handoffText(kind);
  openDialog("#dlg-handoff");
};
document.addEventListener("click", async (ev) => {
  if (ev.target.closest("#btn-copy")) {
    const txt = document.getElementById("handoff-text").textContent;
    try { await navigator.clipboard.writeText(txt); } catch { const r = document.createRange(); r.selectNodeContents(document.getElementById("handoff-text")); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand?.("copy"); }
    window.VVX.toast(window.VV.T("copied"));
  }
  if (ev.target.closest("#btn-print")) { document.documentElement.classList.add("print-handoff"); window.print(); setTimeout(() => document.documentElement.classList.remove("print-handoff"), 500); }
});
})();
