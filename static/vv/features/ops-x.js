// Operations («Regelpaket») and quality screens. Read-only views of the team's rule sheet; counts are computed, never typed.
(() => {
const VVX = (window.VVX = window.VVX || {});
let impactOn = false;
VVX.ops = (v) => {
  const { T, esc, ic } = window.VV; const D = window.TEAM;
  const byLayer = [0, 1, 2, 3].map((l) => D.rules.filter((r) => r.layer === l).length);
  const exact = D.rules.filter((r) => r.check === "exact").length, human = D.rules.filter((r) => r.verified).length;
  const max = Math.max(...byLayer);
  const ccs = D.cantonal_conflicts.filter((c) => c.canton);
  const changes = ccs.filter((c) => /refer|65|follow table \(refer\)/i.test(c.engine) && /allowed|not in/i.test(c.table + c.pharmasuisse));
  v.innerHTML = `<div class="page ops">
    <div class="page-h"><div><p class="booklet-kicker">${esc(T("booklet_head"))}</p><h1 id="h-ops">${esc(T("ops_title"))}</h1><p>${esc(T("ops_sub"))}</p></div></div>
    <div class="ops-grid">
      <section class="card"><h2>${esc(T("ops_version"))}</h2>
        <dl class="kv"><dt>${esc(T("rule_sheet"))}</dt><dd><span class="data">alberto/GSK_rule_sheet_draft.xlsx</span></dd>
          <dt>Kanton</dt><dd>${esc(D.source.cantonal_table)}</dd><dt>Commit</dt><dd><span class="data">${esc(D.source.commit)}</span> · ${esc(D.source.ref)}</dd></dl></section>
      <section class="card"><h2>${esc(T("ops_rules"))} · ${D.rules.length}</h2>
        <ul class="bars">${["l_safety", "l_medical", "l_canton", "l_okp"].map((k, l) => `<li><span>${l} · ${esc(T(k))}</span><span class="bar"><i style="width:${(byLayer[l] / max) * 100}%"></i></span><strong class="data">${byLayer[l]}</strong></li>`).join("")}</ul></section>
      <section class="card"><h2>${esc(T("ops_verif"))}</h2>
        <p class="big-num"><span class="data">${exact}/${D.rules.length}</span> ${esc(T("quote_auto"))}</p>
        <p class="big-num warn"><span class="data">${human}/${D.rules.length}</span> ${esc(T("quote_human"))}</p></section>
      <section class="card ops-cycle"><h2>${esc(T("ops_cycle"))}</h2>
        <ol class="cycle">${["cyc1", "cyc2", "cyc3", "cyc4"].map((k, n) => `<li><span class="cn">${n + 1}</span>${esc(T(k))}</li>`).join("")}</ol></section>
      <section class="card ops-wide"><h2>${esc(T("ops_docs"))} · ${D.documents.length}</h2>
        <table class="tbl"><thead><tr><th>ID</th><th>${esc(T("ev_source"))}</th><th>${esc(T("ops_version"))}</th></tr></thead><tbody>
        ${D.documents.map((d) => `<tr><td class="data">${esc(d.id)}</td><td>${esc(d.title)}</td><td>${esc(d.version)} · ${esc(d.date)}</td></tr>`).join("")}</tbody></table></section>
      <section class="card ops-wide"><h2>${esc(T("impact_title"))}</h2><p class="muted">${esc(T("impact_hint"))}</p>
        <label class="switch-row"><input type="checkbox" id="impact-toggle" ${impactOn ? "checked" : ""}><span>pharmaSuisse 11.11.2026</span></label>
        ${impactOn ? `<p class="impact-n">${ic("warning", "ic ic-s")}<strong>${esc(T("impact_n", { n: changes.length }))}</strong></p>
        <ul class="impact">${changes.map((c) => `<li><span class="rid">${esc(c.id)}</span> <strong>${esc(c.canton)} · ${esc(c.vaccine)}</strong><span>${esc(c.table)} → ${esc(c.pharmasuisse)}</span><span class="muted">${esc(c.engine)}</span></li>`).join("")}</ul>` : ""}</section>
      <section class="card ops-wide"><h2>${esc(T("ops_conf"))} · ${ccs.length + D.source_conflicts.length}</h2>
        <ul class="impact">${ccs.map((c) => `<li><span class="rid">${esc(c.id)}</span> <strong>${esc(c.canton)} · ${esc(c.vaccine)}</strong><span>${esc(c.what)}</span><span class="muted">${esc(T("conflict_rule"))}: ${esc(c.engine)}</span></li>`).join("")}
        ${D.source_conflicts.map((c) => `<li><span class="rid">${esc(c.id)}</span> <strong>${esc(c.topic)}</strong><span>${esc(c.a)} ↔ ${esc(c.b)}</span><span class="muted">${esc(c.handling)}</span></li>`).join("")}</ul></section>
    </div></div>`;
};
document.addEventListener("change", (ev) => { if (ev.target.id === "impact-toggle") { impactOn = ev.target.checked; window.VV.render(); document.getElementById("impact-toggle")?.focus(); } });

VVX.quality = (v) => {
  const { T, esc } = window.VV; const B = window.TEAM.booklets;
  const col = (r, re) => r[Object.keys(r).find((k) => re.test(k))] || "";
  v.innerHTML = `<div class="page quality">
    <div class="page-h"><div><p class="booklet-kicker">${esc(T("booklet_head"))}</p><h1 id="h-quality">${esc(T("quality_title"))}</h1><p>${esc(T("quality_sub"))}</p></div></div>
    <table class="tbl q-tbl"><thead><tr><th>ID</th><th>${esc(T("canton"))}</th><th>${esc(T("q_expected"))}</th><th>${esc(T("q_actual"))}</th></tr></thead><tbody>
      ${B.map((b) => `<tr><td class="data">${esc(col(b, /^Booklet/))}</td><td>${esc(col(b, /^Canton/))}<br><span class="muted">${esc(col(b, /^Born/))}</span></td>
        <td><details><summary>${esc(col(b, /^Expected/).slice(0, 90))}…</summary><p>${esc(col(b, /^Expected/))}</p><p class="muted">${esc(col(b, /^Traps/))}</p></details></td>
        <td><span class="lc lc-unk">${window.VV.ic("state-unknown", "ic ic-s")}<span>${esc(T("q_not_run"))}</span></span></td></tr>`).join("")}
    </tbody></table>
    <section class="card" style="margin-top:16px"><h2>${esc(T("q_time"))}</h2><p class="muted">${esc(T("q_time_na"))}</p></section>
  </div>`;
};
})();
