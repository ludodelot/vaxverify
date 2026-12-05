// Results: 8 vaccines × 4 layers, stamp verdicts, vaccination biography, evidence chain, conflicts, what-if diff, "where allowed" map.
// Canton layer = the team's real table (model/vacApproval.py) + cantonal conflicts from the rule sheet.
// Medical status and OKP mapping are DEMO (labelled on screen). Quotes are verbatim from the rule sheet.
(() => {
const VVX = (window.VVX = window.VVX || {});
const TEAM = () => window.TEAM;
const CONF_VAC = { pneumococcal: /pneumo/i, meningococcal: /mening/i, zoster: /zoster|\bHZ\b|shingles/i, rsv: /RSV/, covid19: /covid/i, dt: /dT|dTpa|polio/i, influenza: /influenza|grippe/i, tbe: /TBE|FSME/i };
function cantonConflicts(c, v) {
  return (TEAM().cantonal_conflicts || []).filter((x) => x.canton && x.canton.split(/,\s*/).includes(c) && (x.vaccine === "All" || CONF_VAC[v]?.test(x.vaccine)));
}
const ruleL = (v, layer) => TEAM().rules.filter((r) => r.vaccine === v && r.layer === layer);
const doc = (id) => TEAM().documents.find((d) => d.id === id);

function layers(v, ctx) {
  const { S } = window.VV;
  // 0, safety (GEN-03, GEN-05, GEN-07, GEN-08)
  const sf = ctx.safety;
  let safety = { k: "ok", rules: [] };
  if (sf.immuno) safety = { k: "refer", rules: ["GEN-03"] };
  else if (sf.pregnant) safety = { k: "refer", rules: ["GEN-05"] };
  else if (sf.postexp && v !== "dt") safety = { k: "refer", rules: ["GEN-07"] };
  else if (sf.basic_dt && v === "dt") safety = { k: "refer", rules: ["GEN-08"] };
  else if (sf.immuno === null || sf.pregnant === null) safety = { k: "ask", rules: ["GEN-03", "GEN-05"] };
  // 1, medical (DEMO scenario + coded rule: under 65 risk groups not coded → info missing)
  const base = window.VV.SC.results.find((r) => r.vaccine === v);
  let med = base ? base.status : "info_missing";
  const fromItem = S.results?.items.find((i) => i.vaccine === v); if (fromItem) med = fromItem.status;
  if (ctx.age != null && ctx.age < 65 && ["influenza", "covid19", "zoster", "pneumococcal"].includes(v) && med !== "up_to_date") med = "info_missing";
  // 2, canton (real table)
  const row = TEAM().canton[ctx.canton] || {};
  const det = TEAM().canton_detail?.[ctx.canton], cd = det?.vaccines?.[v];
  const confl = cantonConflicts(ctx.canton, v);
  let canton = { k: row[v] === 1 ? (cd?.follow_up_only ? "follow_up" : "allowed") : row[v] === 0 ? "not_allowed" : "unknown", conflicts: confl, note: cd?.note || null, minAge: det?.min_age ?? null };
  if (det?.min_age != null && ctx.age != null && ctx.age < det.min_age) canton = { ...canton, k: "not_allowed", age: det.min_age };
  const refConf = confl.find((x) => /refer/i.test(x.engine));
  if (refConf) canton = { ...canton, k: "conflict_refer" };
  if (ctx.canton === "NE" && v === "zoster" && ctx.age != null && ctx.age < 65) canton = { ...canton, k: "not_allowed", age: 65 };
  // 3, OKP (rule sheet output; not evaluated for this person → DEMO mapping)
  const r3 = ruleL(v, 3)[0];
  const out = (r3?.output || "").toLowerCase();
  const okp = { k: !r3 ? "unknown" : /^not covered/.test(out) ? "not" : /^self-pay/.test(out) ? "self" : /\//.test(out) ? "cond" : /covered/.test(out) ? "covered" : "unknown", rule: r3 };
  // verdict
  let verdict;
  if (safety.k === "refer" || canton.k === "not_allowed" || canton.k === "conflict_refer") verdict = "refer";
  else if (safety.k === "ask") verdict = "missing";
  else verdict = { booster_due: "due", catch_up: "catch", up_to_date: "ok", info_missing: "missing", not_indicated: "none" }[med] || "missing";
  return { v, safety, med, canton, okp, verdict };
}
VVX.layers = layers;
const GROUP = { due: "discuss", catch: "discuss", refer: "refer", missing: "missing", ok: "none", none: "none" };
const VKEY = { due: "v_due", catch: "v_catch", ok: "v_ok", missing: "v_missing", refer: "v_refer", none: "v_none" };
const ctxNow = () => { const { S, ageOn } = window.VV; return { canton: S.person.canton || S.pharmacyCanton, age: ageOn(S.person.birth, S.person.ref), safety: { ...S.safety } }; };
const clampAgeDelta = (delta) => {
  const age = ctxNow().age;
  const value = Number(delta);
  return age == null ? 0 : Math.max(16 - age, Number.isFinite(value) ? value : 0);
};
function ctxWhatIf() {
  const c = ctxNow(), w = window.VV.S.whatIf; if (!w) return c;
  return { canton: w.canton || c.canton, age: c.age != null ? c.age + clampAgeDelta(w.ageDelta) : null, safety: { ...c.safety, ...(w.immuno != null ? { immuno: w.immuno } : {}) } };
}
const stampV = (k, small = "") => { const { T, esc } = window.VV; return `<span class="stamp v v-${k}">${esc(T(VKEY[k]))}${small ? `<small>${esc(small)}</small>` : ""}</span>`; };
function cell(layer, L) {
  const { T, ic, esc } = window.VV;
  const map = {
    safety: { ok: ["c_ok", "state-confirmed", "ok"], refer: ["c_refer", "warning", "bad"], ask: ["c_ask", "state-unknown", "unk"] }[L.safety.k],
    medical: { booster_due: ["s:booster_due", "next-action", "act"], catch_up: ["s:catch_up", "next-action", "act"], up_to_date: ["s:up_to_date", "state-confirmed", "ok"], info_missing: ["s:info_missing", "state-unknown", "unk"], not_indicated: ["s:not_indicated", "info", "neu"] }[L.med],
    canton: { allowed: ["c_allowed", "state-confirmed", "ok"], follow_up: ["c_follow", "info", "neu"], not_allowed: ["c_not_allowed", "warning", "bad"], conflict_refer: ["c_conflict", "warning", "bad"], unknown: ["c_unknown", "state-unknown", "unk"] }[L.canton.k],
    okp: { covered: ["c_covered", "state-confirmed", "ok"], cond: ["c_cond", "info", "neu"], self: ["c_self", "info", "neu"], not: ["c_not", "warning", "bad"], unknown: ["c_unknown", "state-unknown", "unk"] }[L.okp.k],
  }[layer] || ["c_unknown", "state-unknown", "unk"];
  const label = map[0].startsWith("s:") ? window.VV.TT("s", map[0].slice(2)) : T(map[0]);
  return `<span class="lc lc-${map[2]}">${ic(map[1], "ic ic-s")}<span>${esc(label)}</span></span>`;
}
function nextStep(L) {
  const { T, TT } = window.VV;
  if (VVX.tree) return VVX.tree.next(L);
  if (L.verdict === "refer") return T("g_refer");
  if (L.verdict === "missing") { const it = window.VV.S.results?.items.find((i) => i.vaccine === L.v); if (L.safety.k === "ask") return T("safety_title"); if (it?.follow_up_text) return T(it.follow_up_text); if (it?.follow?.length) return it.follow.map((k) => T("q_" + k)).join(" "); return T("act_info_missing"); }
  return T("act_" + L.med);
}

// ---------- vaccination biography (age lanes) ----------
function biography(items, ctx) {
  const { S, T, TT, esc, ageOn } = window.VV;
  const birth = S.person.birth; if (!birth) return "";
  const age = ctx.age ?? 0, W = 720, rowH = 30, padL = 176, padR = 24, top = 28, H = top + items.length * rowH + 30;
  const x = (a) => padL + (a / (age + 6)) * (W - padL - padR);
  let g = "";
  for (let a = 0; a <= age + 6; a += 10) g += `<line x1="${x(a)}" x2="${x(a)}" y1="${top - 8}" y2="${H - 26}" class="bio-grid"/><text x="${x(a)}" y="${H - 8}" class="bio-ax" text-anchor="middle">${a}</text>`;
  g += `<line x1="${x(age)}" x2="${x(age)}" y1="${top - 14}" y2="${H - 26}" class="bio-now"/><text x="${x(age)}" y="${top - 16}" class="bio-now-t" text-anchor="middle">${esc(T("today"))}, ${age} ${esc(T("age_short"))}</text>`;
  items.forEach((L, n) => {
    const y = top + n * rowH + rowH / 2, col = VVX.AG_COLOR[L.v];
    g += `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" class="bio-lane"/>`;
    g += `<g transform="translate(14 ${y - 9})"><use href="#ag-${L.v}" width="18" height="18" style="color:${col}"/></g><text x="40" y="${y + 4.5}" class="bio-lbl">${esc(TT("v", L.v).replace(/ \(.*\)/, ""))}</text>`;
    S.entries.filter((e) => e.review === "confirmed" && e.date && VVX.vaccineOf(e.antigens) === L.v).forEach((e) => {
      const a = ageOn(birth, e.date); if (a == null) return;
      g += `<circle cx="${x(a)}" cy="${y}" r="6.5" fill="${e.date_precision === "day" ? col : "#fff"}" stroke="${col}" stroke-width="2" ${e.date_precision === "day" ? "" : 'stroke-dasharray="3 2"'}><title>${esc(T("row"))} ${e.row}, ${esc(window.VV.fmtDate(e.date, e.date_precision))}</title></circle>`;
    });
    const it = S.results?.items.find((i) => i.vaccine === L.v);
    if (it?.next_due && L.verdict !== "refer" && L.verdict !== "missing") { const a = ageOn(birth, it.next_due); if (a != null) g += `<rect x="${x(a) - 6}" y="${y - 6}" width="12" height="12" transform="rotate(45 ${x(a)} ${y})" class="bio-next"/>`; }
  });
  const label = `${T("bio")}: ` + items.map((L) => TT("v", L.v)).join(", ");
  return `<section class="bio card" aria-labelledby="bio-h"><div class="bio-head"><h2 id="bio-h">${esc(T("bio"))}</h2><p class="muted">${esc(T("bio_hint"))}</p></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg></section>`;
}

// ---------- map: where allowed ----------
function allowedMap(v) {
  const { T, TT, esc } = window.VV; const M = window.SWISS_MAP; if (!M) return "";
  const tbl = TEAM().canton;
  const groups = Object.entries(M.dots).map(([c, pts]) => { const ok = tbl[c]?.[v] === 1; const confl = cantonConflicts(c, v).some((x) => /refer/i.test(x.engine));
    return `<g class="am ${ok && !confl ? "am-ok" : "am-no"}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2"/>`).join("")}</g>`; }).join("");
  const n = Object.keys(tbl).filter((c) => tbl[c][v] === 1 && !cantonConflicts(c, v).some((x) => /refer/i.test(x.engine))).length;
  return `<figure class="am-fig"><figcaption>${esc(T("map_allowed", { v: TT("v", v) }))}, <strong>${n}/26</strong></figcaption>
    <svg class="swiss-map" viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="${esc(T("map_allowed", { v: TT("v", v) }))}: ${n}/26">${groups}</svg>
    <p class="am-leg"><span class="k ok"></span>${esc(T("legend_allowed"))} <span class="k no"></span>${esc(T("legend_not"))}, <span class="muted">${esc(window.TEAM.source.cantonal_table)}</span></p></figure>`;
}

// ---------- evidence chain ----------
function ruleCard(r, extra = "") {
  const { T, esc } = window.VV; if (!r) return "";
  const d = doc(r.doc);
  return `<div class="ev-rule"><div class="ev-rule-h"><span class="rid">${esc(r.id)}</span><span class="muted">${esc(r.rule)}</span></div>
    ${r.quote ? `<blockquote lang="de">«${esc(r.quote)}»</blockquote>` : ""}
    <p class="ev-src">${esc(d ? d.title : r.doc)}${r.section ? `, ${esc(r.section)}` : ""}${r.page ? `, S. ${esc(r.page)}` : ""}${r.version ? `, ${esc(r.version)}` : ""}${VVX.srcLink?.(r.doc, r.page) || ""}</p>
    <p class="ev-check">${r.check === "exact" ? `<span class="ok">✓ ${esc(T("quote_auto"))}</span>` : ""}, <span class="warn">${esc(r.verified ? r.verified : T("quote_human"))}</span>${extra}</p></div>`;
}
function evidence(L) {
  const { S, T, esc, cropHtml, fmtDate } = window.VV;
  const entries = S.entries.filter((e) => e.review === "confirmed" && VVX.vaccineOf(e.antigens) === L.v);
  const used = VVX.tree.rules(L.v), r3s = used.filter((r) => r.layer === 3);
  const medical = used.filter((r) => r.layer === 1), gate = used.filter((r) => r.layer === 0), cantonal = used.filter((r) => r.layer === 2);
  return `<details class="disc ev" open><summary>${window.VV.ic("sources")}${esc(T("evidence"))}${window.VV.ic("disclosure", "ic chev")}</summary>
    <ol class="ev-chain">
      <li><span class="ev-step">${esc(T("ev_entries"))}</span>${entries.length ? entries.map((e) => `<div class="ev-entry"><button type="button" class="row-chip" data-goto="${e.row}">${esc(T("to_row", { row: e.row }))}</button><span class="data">${esc(fmtDate(e.date, e.date_precision) || "–")}</span> ${esc(e.product_name || "")}${cropHtml(e)}</div>`).join("") : `<p class="muted">${esc(T("none_found"))}</p>`}</li>
      ${gate.length ? `<li><span class="ev-step">${esc(T("l_safety"))}</span>${gate.map((r) => ruleCard(r)).join("")}</li>` : ""}
      <li><span class="ev-step">${esc(T("l_medical"))}</span>${medical.map((r) => ruleCard(r)).join("")}</li>
      <li><span class="ev-step">${esc(T("l_canton"))} ${window.VV_TERMS?.button("canton", S.lang) || ""}</span>${cantonal.map((r) => ruleCard(r)).join("")}<p class="ev-src">${esc(window.TEAM.source.cantonal_table)}${VVX.srcLink?.("D04") || ""}</p>
        ${L.canton.conflicts.map((c) => `<div class="conflict"><span class="cf-h">${window.VV.ic("warning", "ic ic-s")}${esc(T("conflict"))} ${esc(c.id)}</span><p>${esc(c.what)}</p><p><strong>${esc(T("conflict_rule"))}:</strong> ${esc(c.engine)}</p></div>`).join("")}</li>
      <li><span class="ev-step">${esc(T("l_okp"))} ${window.VV_TERMS?.button("insurance", S.lang) || ""}</span>${r3s.map((r) => ruleCard(r)).join("")}</li>
    </ol></details>`;
}


// ---------- calculation (Alberto, 5 Dec): step-by-step, one button ----------
const CALC_L = {
  de: { btn: "Berechnung zeigen", last: "Letzte Dosis im Ausweis", none: "keine Dosis im Ausweis", age: "Alter am Stichtag", years: "Jahre", rule: "Regel", interval: "Zeit seit letzter Dosis", noInterval: "Ohne bestätigte Dosis nicht berechenbar", next: "Nächste Dosis", today: "Stichtag", canton: "Kanton", insurance: "Versicherungsebene (Demo)", demoInsurance: "Keine individuelle Deckungsprüfung", result: "Ergebnis", months: "Monate", since: "seit letzter Dosis" },
  fr: { btn: "Afficher le calcul", last: "Dernière dose dans le carnet", none: "aucune dose dans le carnet", age: "Âge à la date de référence", years: "ans", rule: "Règle", interval: "Temps depuis la dernière dose", noInterval: "Non calculable sans dose confirmée", next: "Prochaine dose", today: "Date de référence", canton: "Canton", insurance: "Couverture d'assurance (démo)", demoInsurance: "Aucune vérification individuelle", result: "Résultat", months: "mois", since: "depuis la dernière dose" },
  it: { btn: "Mostra il calcolo", last: "Ultima dose nel libretto", none: "nessuna dose nel libretto", age: "Età alla data di riferimento", years: "anni", rule: "Regola", interval: "Tempo dall'ultima dose", noInterval: "Non calcolabile senza dose confermata", next: "Prossima dose", today: "Data di riferimento", canton: "Cantone", insurance: "Copertura assicurativa (demo)", demoInsurance: "Nessuna verifica individuale", result: "Risultato", months: "mesi", since: "dall'ultima dose" },
  en: { btn: "Show calculation", last: "Last dose in booklet", none: "no dose in booklet", age: "Age on reference date", years: "years", rule: "Rule", interval: "Time since last dose", noInterval: "Cannot be calculated without a confirmed dose", next: "Next dose", today: "Reference date", canton: "Canton", insurance: "Insurance layer (demo)", demoInsurance: "No individual coverage check", result: "Result", months: "months", since: "since last dose" },
};
const monthsBetween = (a, b) => { const x = new Date(a), y = new Date(b); return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()) - (y.getDate() < x.getDate() ? 1 : 0); };
VVX.calcMonthsBetween = monthsBetween;
function calcPanel(L, it, ctx) {
  if (VVX.tree && L.tree) return VVX.tree.calc(L);
  const { S, T, esc, fmtDate } = window.VV; const c = CALC_L[S.lang] || CALC_L.en;
  const doses = S.entries.filter((e) => e.review === "confirmed" && e.date && VVX.vaccineOf(e.antigens) === L.v).sort((a, b) => a.date.localeCompare(b.date));
  const last = doses[doses.length - 1];
  const r1 = ruleL(L.v, 1)[0];
  const since = last ? monthsBetween(last.date, S.person.ref) : null;
  const verdict = T({ due: "v_due", catch: "v_catch", ok: "v_ok", missing: "v_missing", refer: "v_refer", none: "v_none" }[L.verdict]);
  const row = (k, v, cls = "") => `<li class="${cls}"><span class="cx-k">${esc(k)}</span><span class="cx-v">${v}</span></li>`;
  return `<details class="cx"><summary class="btn">${window.VV.ic("calculation", "ic ic-s")}${esc(c.btn)}</summary>
    <ol class="cx-steps">
      ${row(c.last, last ? `<span class="data">${esc(fmtDate(last.date, last.date_precision))}</span>, ${esc(last.product_name || "")} (${esc(T("row"))} ${last.row})${doses.length > 1 ? `, ${doses.length}×` : ""}` : esc(c.none))}
      ${row(c.today, `<span class="data">${esc(fmtDate(S.person.ref, "day"))}</span>${since !== null ? ` → <span class="data">${since}</span> ${esc(c.months)} ${esc(c.since)}` : ""}`)}
      ${row(c.age, `<span class="data">${esc(String(ctx.age ?? "–"))}</span> ${esc(c.years)}`)}
      ${r1 ? row(c.rule, `<span class="data">${esc(r1.id)}</span>${VVX.srcLink?.(r1.doc, r1.page) || ""}`) : ""}
      ${row(c.interval, last ? `${Math.max(0, since)} ${esc(c.months)} ${esc(c.since)}` : esc(c.noInterval))}
      ${it?.next_due && !["refer", "missing"].includes(L.verdict) ? row(c.next, `<span class="data">${esc(fmtDate(it.next_due, "day"))}</span>`) : ""}
      ${row(c.canton, esc(L.canton.k === "allowed" || L.canton.k === "follow_up" ? `${ctx.canton} ✓` : `${ctx.canton} ✗`))}
      ${row(c.insurance, esc(c.demoInsurance))}
      ${row(c.result, `<strong>${esc(verdict)}</strong>`, "cx-res")}
    </ol></details>`;
}

VVX.calculationPanel = calcPanel;

// ---------- what-if ----------
function whatIfPanel(base) {
  const { S, T, esc, CANTONS, CANTON_NAMES, TT } = window.VV;
  const w = S.whatIf || {};
  const alt = S.whatIf ? VVX.tree.hypothetical(w) : null; // null: not asked, loading or unavailable
  const changes = (Array.isArray(alt) ? alt : []).filter((L) => base.some((x) => x.v === L.v && x.tree && x.verdict !== L.verdict));
  const c = ctxNow();
  const ageDelta = clampAgeDelta(w.ageDelta);
  const minAgeReached = c.age == null || c.age + ageDelta <= 16;
  return `<section class="whatif card" aria-labelledby="wi-h">
    <div class="wi-head"><h2 id="wi-h">${window.VV.ic("recalculate", "ic ic-s")} ${esc(T("whatif"))}</h2><p class="muted">${esc(T("whatif_hint"))}</p></div>
    <div class="wi-controls">
      <label>${esc(T("wi_canton"))}<select class="input" data-wi="canton">${CANTONS.map((k) => `<option value="${k}" ${(w.canton || c.canton) === k ? "selected" : ""}>${k}, ${esc(CANTON_NAMES[k])}</option>`).join("")}</select></label>
      <label>${esc(T("wi_age"))}<span class="wi-age"><button type="button" class="btn" data-wiage="-5" ${minAgeReached ? "disabled" : ""}>−5</button><span class="data">${c.age != null ? c.age + ageDelta : "–"}</span><button type="button" class="btn" data-wiage="5" ${c.age == null ? "disabled" : ""}>+5</button></span></label>
      <label class="wi-check"><input type="checkbox" data-wi="immuno" ${(w.immuno ?? c.safety.immuno) ? "checked" : ""}>${esc(T("wi_immuno"))}</label>
      ${S.whatIf ? `<button type="button" class="btn btn-ghost" data-wireset>${esc(T("whatif_reset"))}</button>` : ""}
    </div>
    <div class="wi-out" aria-live="polite">${S.whatIf ? (!alt ? `<p class="muted">…</p>` : alt.error ? `<p class="muted">${esc(T("whatif_unavailable"))}</p><button type="button" class="btn btn-ghost" data-wiretry>${esc(T("whatif_retry"))}</button>` : changes.length ? `<p><strong>${esc(T("whatif_n", { n: changes.length }))}</strong></p><ul class="wi-list">${changes.map((L) => { const b = base.find((x) => x.v === L.v);
      return `<li>${VVX.agTag(L.v)} ${stampV(b.verdict)} <span aria-hidden="true">→</span> ${stampV(L.verdict)}</li>`; }).join("")}</ul>` : `<p class="muted">${esc(T("whatif_none"))}</p>`) : ""}
      <p class="same-dec">${window.VV.ic("state-confirmed", "ic ic-s")}${esc(T("same_dec"))}</p></div>
  </section>`;
}
document.addEventListener("change", (ev) => {
  const t = ev.target; if (!t.dataset?.wi) return; const { S } = window.VV;
  S.whatIf = { ...(S.whatIf || {}), [t.dataset.wi]: t.type === "checkbox" ? t.checked : t.value };
  window.VV.render(); document.querySelector(`[data-wi="${t.dataset.wi}"]`)?.focus();
});
document.addEventListener("click", (ev) => {
  const { S } = window.VV || {}; if (!S) return;
  const a = ev.target.closest("[data-wiage]"); if (a) { S.whatIf = { ...(S.whatIf || {}), ageDelta: clampAgeDelta(clampAgeDelta((S.whatIf || {}).ageDelta) + +a.dataset.wiage) }; window.VV.render(); document.querySelector(`[data-wiage="${a.dataset.wiage}"]`)?.focus(); return; }
  if (ev.target.closest("[data-wireset]")) { S.whatIf = null; window.VV.render(); return; }
  if (ev.target.closest("[data-wiretry]")) { VVX.tree.retryHypothetical(S.whatIf); window.VV.render(); return; }
  const r = ev.target.closest("[data-vres]"); if (r) { S.resSel = r.dataset.vres; window.VV.render(); document.querySelector(`[data-vres="${r.dataset.vres}"]`)?.focus(); }
  const h = ev.target.closest("[data-handoff]"); if (h) VVX.openHandoff?.(h.dataset.handoff);
  if (ev.target.closest("[data-patient]")) VVX.openPatient?.();
});
VVX.whatIfPrefill = (s) => { const [canton, age] = s.split(","); window.VV.S.whatIf = { canton, ageDelta: clampAgeDelta(age) }; window.VV.render(); };

// ---------- page ----------
VVX.renderResults = (v) => {
  const { S, T, TT, esc, ic, cantonBadge, fmtDate } = window.VV;
  VVX.tree?.assess();
  const ctx = ctxNow(); const all = VVX.VACCINES.map((x) => VVX.layers(x, ctx));
  S.layersNow = all;
  const order = ["discuss", "refer", "missing", "none"];
  const groups = order.map((g) => [g, all.filter((L) => GROUP[L.verdict] === g)]).filter(([, l]) => l.length);
  if (!S.resSel || !VVX.VACCINES.includes(S.resSel)) S.resSel = (groups[0]?.[1][0] || all[0]).v;
  const sel = all.find((L) => L.v === S.resSel);
  const counts = Object.fromEntries(order.map((g) => [g, all.filter((L) => GROUP[L.verdict] === g).length]));
  const anyRefer = counts.refer > 0;
  const nar = matchMedia("(max-width: 1099px)").matches;
  const it = S.results?.items.find((i) => i.vaccine === sel.v);
  const detail = `<div class="detail rx-detail" id="res-detail" aria-labelledby="det-h">
      <div class="rx-dh">${VVX.agTag(sel.v)}${stampV(sel.verdict, fmtDate(S.person.ref, "day"))}</div>
      <h2 id="det-h" class="sr-only">${esc(TT("v", sel.v))}</h2>
      <dl class="rx-layers">${["safety", "medical", "canton", "okp"].map((k) => `<div><dt>${esc(T("l_" + k))}${(k === "medical" || k === "okp") && !sel.tree ? ` <span class="sim-tag">${esc(T("demo"))}</span>` : ""}</dt><dd>${cell(k, sel)}</dd></div>`).join("")}</dl>
      <dl class="kv"><dt>${esc(T("next_step"))}</dt><dd><strong>${esc(nextStep(sel))}</strong></dd>
        ${it?.next_due && !["refer", "missing"].includes(sel.verdict) ? `<dt>${esc(T("next_due"))}</dt><dd><span class="ex-val">${esc(fmtDate(it.next_due, "day"))}</span> ${sel.tree ? "" : `<span class="sim-tag">${esc(T("example_value"))}</span>`}</dd>` : ""}</dl>
      ${sel.canton.note || sel.canton.k === "follow_up" ? `<p class="canton-note">${ic("info", "ic ic-s")}${esc([sel.canton.k === "follow_up" ? T("c_follow") : "", sel.canton.note || ""].filter(Boolean).join(", "))}</p>` : ""}
      ${sel.canton.conflicts.length ? `<p class="conflict-chip">${ic("warning", "ic ic-s")}${esc(T("conflict"))}: ${sel.canton.conflicts.map((c) => esc(c.id)).join(", ")}</p>` : ""}
      ${evidence(sel)}
      ${allowedMap(sel.v)}
    </div>`;
  v.innerHTML = `<div class="page rx">
    <div class="page-h"><div><p class="booklet-kicker">${esc(T("booklet_head"))}</p><h1 id="h-results">${esc(T("res_title"))}</h1>
      <p class="res-meta">${cantonBadge(ctx.canton)}<span>${esc(T("res_for", { age: ctx.age ?? "–", date: fmtDate(S.person.ref, "day") }))}</span></p></div>
      <div class="rx-actions">
        <button type="button" class="btn btn-primary" data-patient>${ic("patient", "ic ic-s")}${esc(T("patient_btn"))}</button>
        ${anyRefer ? `<button type="button" class="btn" data-handoff="referral">${ic("external", "ic ic-s")}${esc(T("referral_btn"))}</button>` : ""}
        <button type="button" class="btn" data-handoff="doc">${ic("calculation", "ic ic-s")}${esc(T("doc_btn"))}</button>
        <button type="button" class="btn btn-ghost" data-act="ask-open">${ic("ask", "ic ic-s")}${esc(T("as_open"))}</button>
      </div></div>
    ${VVX.tree?.questions() || ""}
    <div class="rx-summary">${order.map((g) => `<span class="rs rs-${g}"><strong>${counts[g]}</strong> ${esc(T("g_" + g))}</span>`).join("")}</div>
    <div class="rx-grid">
      <div class="rx-main">
        <table class="matrix"><caption class="sr-only">${esc(T("res_title"))}</caption>
          <thead><tr><th scope="col">${esc(T("col_vac"))}</th><th scope="col">${esc(T("next_step"))}</th>${["safety", "canton", "okp"].map((k) => `<th scope="col" class="lcol">${esc(T("l_" + k))}</th>`).join("")}</tr></thead>
          ${groups.map(([g, list]) => `<tbody><tr class="grp grp-${g}"><th colspan="5" scope="rowgroup">${esc(T("g_" + g))}, ${list.length}</th></tr>
            ${list.map((L, n) => {
              const rowItem = S.results?.items.find((i) => i.vaccine === L.v);
              return `<tr class="mrow ${L.v === sel.v ? "is-sel" : ""}" style="--i:${n}"><th scope="row"><div class="mrow-vac"><button type="button" class="mbtn" data-vres="${L.v}" aria-pressed="${L.v === sel.v}">${VVX.agTag(L.v)}${stampV(L.verdict)}</button>${calcPanel(L, rowItem, ctx)}${VVX.hasBrandComparison?.(L.v) ? `<details class="market-info"><summary>${esc(VVX.compareCaption())}</summary>${VVX.brandComparison(L.v)}</details>` : ""}</div></th>
                <td class="mnext">${esc(nextStep(L))}</td>${["safety", "canton", "okp"].map((k) => `<td class="lcol">${cell(k, L)}</td>`).join("")}</tr>
                ${nar && L.v === sel.v ? `<tr class="mdetail"><td colspan="5">${detail}</td></tr>` : ""}`;
            }).join("")}</tbody>`).join("")}
        </table>
        ${biography(all, ctx)}
        ${whatIfPanel(all)}
      </div>
      ${nar ? "" : `<aside class="rx-side">${detail}</aside>`}
    </div>
  </div>`;
};
})();
