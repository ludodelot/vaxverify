// Schnellfrage: the "model" only fills editable chips (here: deterministic keyword parsing); answers come from the canton table and the rule sheet.
(() => {
const VVX = (window.VVX = window.VVX || {});
const NAMES = { NE: /neuch[aâ]tel|neuenburg|\bNE\b/i, ZH: /z[uü]rich|\bZH\b/i, GE: /gen[eè]ve|genf|ginevra|geneva|\bGE\b/i, VD: /vaud|waadt|\bVD\b/i, TI: /ticino|tessin|\bTI\b/i, BE: /\bbern\b|berne|\bBE\b/i,
  FR: /fribourg|freiburg/i, VS: /valais|wallis|\bVS\b/i, LU: /luzern|lucerne|\bLU\b/i, BS: /basel-stadt|\bBS\b/i, BL: /basel-land|\bBL\b/i, SG: /st\.? ?gallen|\bSG\b/i, AG: /aargau|argovie|\bAG\b/i,
  GR: /graub[uü]nden|grisons|grigioni|\bGR\b/i, TG: /thurgau|\bTG\b/i, SO: /solothurn|soleure|\bSO\b/i, ZG: /\bzug\b|\bZG\b/i, SZ: /schwyz|\bSZ\b/i, JU: /\bjura\b|\bJU\b/i, GL: /glarus|\bGL\b/i,
  SH: /schaffhausen|\bSH\b/i, AR: /ausserrhoden|\bAR\b/i, AI: /innerrhoden|\bAI\b/i, NW: /nidwalden|\bNW\b/i, OW: /obwalden|\bOW\b/i, UR: /\buri\b|\bUR\b/i };
const VAC = { pneumococcal: /pneumo/i, zoster: /zoster|g[uü]rtel|zona|shingles|fuoco/i, influenza: /grip|influ|\bflu\b/i, covid19: /covid/i, tbe: /fsme|\btbe\b|zeck|tique|zecc/i,
  dt: /tetan|t[ée]tanos|diphth|dipht|difter|pertuss|coquel|\bdtpa?\b/i, meningococcal: /mening/i, rsv: /\brsv\b|\bvrs\b/i };
// Canton codes only in capitals and as whole words ("Einträge" must not become GE: \b treats "ä" as a border);
// full names stay case-insensitive.
const CODE_RE = Object.fromEntries(Object.keys(NAMES).map((k) => [k, new RegExp(`(?:^|[^\\p{L}])${k}(?:$|[^\\p{L}])`, "u")]));
const NAME_RE = Object.fromEntries(Object.entries(NAMES).map(([k, r]) => [k, new RegExp(r.source.replace(`|\\b${k}\\b`, ""), "i")]));
VVX.parseQuestion = (q) => {
  const canton = Object.keys(NAMES).find((k) => NAME_RE[k].test(q) || CODE_RE[k].test(q)) || "";
  const am = q.match(/(\d{1,3})\s*(?:-?\s*j[aä]hrig|\s*jahre?|\s*j\.|\s*ans?\b|\s*anni\b|\s*years?\b|-year|\s*y\b)/i) || q.match(/(?:mit|à|a|at)\s+(\d{2,3})\b/i)
    || q.match(/\b(?:patient(?:in|e)?|person|personne|persona|paziente)(?:\s+de)?\s*,?\s+(\d{1,3})\b/i); // "Patient 55", "patiente de 55"
  // every vaccine named in the question ("Grippe und Gürtelrose" -> both); `vaccine` stays the first one
  const vaccines = Object.keys(VAC).filter((k) => VAC[k].test(q));
  const vaccine = vaccines[0] || "";
  const topics = [];
  if (/darf|d[uü]rfen|erlaubt|puis|peut|autoris|posso|pu[oò]|consent|may|can|allowed/i.test(q)) topics.push("permit");
  if (/zahlt|kosten|okp|lamal|paie|paye|rembours|paga|costo|pays|cost|cover/i.test(q)) topics.push("cost");
  if (/f[aä]llig|d[uû]\b|dovut|due\b/i.test(q)) topics.push("due");
  return { canton, age: am ? +am[1] : null, vaccine, vaccines, topics: topics.length ? topics : ["permit"] };
};
let state = { q: "", p: null };
// Hybrid layer: official-source answer from POST /api/ask (slow, so it never blocks the instant answer above).
let llm = { status: "idle", data: null, secs: 0 };
let llmCtl = null, llmTimer = null;
// Labels for the instant (rules) answer and the "explain more" button, per UI language (English fallback).
const MODE_TX = {
  de: { rules: "Mit den offiziellen Regeln berechnet · unter 1 s", deep: "Mehr erklären (KI, ~20 s)", cache: "Gespeicherte Antwort" },
  fr: { rules: "Calculé avec les règles officielles · moins d'1 s", deep: "Expliquer plus (IA, ~20 s)", cache: "Réponse en mémoire" },
  it: { rules: "Calcolato con le regole ufficiali · meno di 1 s", deep: "Spiega di più (IA, ~20 s)", cache: "Risposta in memoria" },
  en: { rules: "Computed from the official rules · under 1 s", deep: "Explain more (AI, ~20 s)", cache: "Saved answer" },
};
const modeT = (k) => (MODE_TX[window.VV?.S?.lang] || MODE_TX.en)[k];
function llmStop() { llmCtl?.abort(); llmCtl = null; clearInterval(llmTimer); llmTimer = null; }
function llmAsk(deep = false) { // deep: skip the instant rules answer and ask the language model ("Explain more")
  llmStop();
  if (!state.q) { llm = { status: "idle", data: null, secs: 0 }; return; }
  const ctl = (llmCtl = new AbortController()), t0 = Date.now();
  llm = { status: "loading", data: null, secs: 0 };
  llmTimer = setInterval(() => {
    llm.secs = Math.round((Date.now() - t0) / 1000);
    const el = document.getElementById("ask-llm-secs"); if (el) el.textContent = llm.secs;
  }, 1000);
  fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
    body: JSON.stringify({ question: state.q.slice(0, 1000), canton: state.p?.canton || null, deep }) })
    .then((r) => (r.ok ? r.json() : { unavailable: true }))
    .then((d) => { if (llmCtl !== ctl) return; llmStop(); llm = { status: d.unavailable ? "off" : "done", data: d, secs: llm.secs }; window.VV.render(); })
    .catch((e) => { if (e.name === "AbortError" || llmCtl !== ctl) return; llmStop(); llm = { status: "off", data: null, secs: 0 }; window.VV.render(); });
}
function llmView() {
  const { T, esc } = window.VV;
  if (llm.status === "idle") return "";
  if (llm.status === "loading") return `<section class="ans neu llm" aria-busy="true"><h3>${esc(T("llm_h"))}</h3><p class="muted">${esc(T("llm_wait"))} <span id="ask-llm-secs">${llm.secs}</span> s</p></section>`;
  if (llm.status === "off") return `<p class="ev-src llm-off">${esc(T("llm_off"))}</p>`;
  return VVX.officialAnswerHtml(llm.data);
}
// One answer from POST /api/ask as HTML (quotes, source, doctor / not-in-sources notes). Shared with the chat panel.
VVX.officialAnswerHtml = (d, { deepButton = true } = {}) => {
  const { T, esc } = window.VV;
  const rules = d.mode === "rules", link = (s) => (s && /^https?:/.test(s.url || "") ? ` · <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : "");
  const pts = (d.points || []).map((pt) => {
    const qs = pt.quotes?.length ? pt.quotes : pt.quote ? [{ quote: pt.quote, source: pt.quote_source }] : [];
    return `<li><p>${esc(pt.text)}</p>${qs.map((q) => { const s = (d.sources || {})[q.source];
      return `<blockquote lang="de">«${esc(q.quote)}»<footer>${s ? `${esc(s.title)} · ${esc(s.date)}${s.version ? ` · ${esc(s.version)}` : ""}${link(s)}` : ""}</footer></blockquote>`; }).join("")}</li>`; }).join("");
  const badge = rules ? `<p class="ev-src llm-mode">${esc(modeT("rules"))}</p>` : d.mode === "cache" ? `<p class="ev-src llm-mode">${esc(modeT("cache"))}</p>` : "";
  return `<section class="ans ok llm"><h3>${esc(T("llm_h"))}</h3>${badge}<p><strong>${esc(d.short_answer || "")}</strong></p>${pts ? `<ul class="llm-pts">${pts}</ul>` : ""}
    ${d.refer_to_doctor ? `<div class="conflict"><p><strong>${esc(T("llm_doctor"))}</strong></p></div>` : ""}
    ${d.not_in_sources ? `<div class="conflict"><span class="cf-h">${esc(T("llm_none"))}</span><p>${esc(d.not_in_sources)}</p></div>` : ""}
    ${(d.questions || []).map((q) => `<p>? ${esc(q)}</p>`).join("")}
    ${(d.dropped_points || []).length ? `<p class="ev-src">${d.dropped_points.length} ${esc(T("llm_dropped"))}</p>` : ""}
    ${rules && deepButton ? `<button type="button" class="btn llm-deep" data-llm-deep>${esc(modeT("deep"))}</button>` : ""}</section>`;
};
VVX.resetQuestion = () => { llmStop(); llm = { status: "idle", data: null, secs: 0 }; state = { q: "", p: null }; };
VVX.askPrefill = (q) => { state = { q, p: VVX.parseQuestion(q) }; llmAsk(); window.VV.render(); };
function answer(p) {
  const { T, esc } = window.VV;
  const list = (p.vaccines?.length ? p.vaccines : [p.vaccine]).filter(Boolean);
  const need = [!p.canton && T("canton"), !list.length && T("col_vac")].filter(Boolean);
  if (need.length) return `<div class="ans warn">${window.VV.ic("state-unknown", "ic ic-s")}<p>${esc(T("ans_need", { what: need.join(", ") }))}</p></div>`;
  // one block of answers per vaccine asked about, then the safety line once
  return list.map((v) => answerOne({ ...p, vaccine: v })).join("")
    + `<p class="ans-safety">${window.VV.ic("warning", "ic ic-s")}${esc(T("ans_safety"))}</p>`;
}
function answerOne(p) {
  const { T, TT, esc, CANTON_NAMES } = window.VV; const TEAM = window.TEAM;
  const L = (VVX.demoLayers || VVX.layers)(p.vaccine, { canton: p.canton, age: p.age, safety: { immuno: false, pregnant: false, postexp: false, basic_dt: false } });
  let html = "";
  if (p.topics.includes("permit")) {
    const ok = L.canton.k === "allowed" || L.canton.k === "follow_up";
    const rCan = TEAM.rules.find((r) => r.id === "GEN-02");
    const canRule = TEAM.rules.find((r) => r.layer === 2 && r.id.startsWith("CAN") && r.vaccine === p.vaccine && r.rule.includes(CANTON_NAMES[p.canton]?.split(" ")[0] || "§"));
    html += `<article class="ans ${ok ? "ok" : "bad"}"><h3>${window.VV.ic(ok ? "state-confirmed" : "warning", "ic")}${esc(T(ok ? "ans_permit_yes" : "ans_permit_no", { c: `${p.canton} · ${CANTON_NAMES[p.canton]}`, v: TT("v", p.vaccine) }))}</h3>
      ${L.canton.k === "follow_up" ? `<p><strong>${esc(T("c_follow"))}</strong></p>` : ""}${L.canton.note ? `<p>${esc(L.canton.note)}</p>` : ""}
      ${L.canton.age ? `<p>${esc(T("wi_age"))}: ≥ ${L.canton.age}</p>` : ""}
      ${L.canton.conflicts.map((c) => `<div class="conflict"><span class="cf-h">${window.VV.ic("warning", "ic ic-s")}${esc(T("ans_conflict", { id: c.id }))}</span><p>${esc(c.what)}</p><p><strong>${esc(T("conflict_rule"))}:</strong> ${esc(c.engine)}</p></div>`).join("")}
      ${quote(canRule || rCan)}<p class="ev-src">${esc(window.TEAM.source.cantonal_table)}${window.VVX.srcLink?.("D04") || ""}</p></article>`;
  }
  if (p.topics.includes("cost")) {
    const rules = TEAM.rules.filter((r) => r.vaccine === p.vaccine && r.layer === 3).slice(0, 2);
    html += `<article class="ans neu"><h3>${window.VV.ic("coverage", "ic")}${esc(T("t_cost"))}</h3>${rules.map((r) => `<p>${esc(T("ans_cost", { id: r.id, out: r.output }))}</p>${quote(r)}`).join("") || `<p>${esc(T("ans_unknown"))}</p>`}</article>`;
  }
  if (p.topics.includes("due")) html += `<article class="ans neu"><h3>${window.VV.ic("calculation", "ic")}${esc(T("t_due"))}</h3><p>${esc(T("ans_due"))}</p><a class="btn" href="#photo">${window.VV.ic("capture", "ic ic-s")}${esc(T("ans_scan"))}</a></article>`;
  return html;
}
function quote(r) {
  if (!r) return ""; const { esc } = window.VV; const d = window.TEAM.documents.find((x) => x.id === r.doc);
  return `<blockquote lang="de">«${esc(r.quote)}»<footer><span class="rid">${esc(r.id)}</span> ${esc(d ? d.title : r.doc)}${r.page ? ` · S. ${esc(r.page)}` : ""}${r.check === "exact" ? " · ✓ exact" : ""}${window.VVX.srcLink?.(r.doc, r.page) || ""}</footer></blockquote>`;
}
VVX.ask = (v) => {
  const { T, esc, CANTONS, CANTON_NAMES, TT } = window.VV; const p = state.p;
  v.innerHTML = `<div class="page ask-page">
    <div class="page-h"><div><p class="booklet-kicker">${esc(T("booklet_head"))}</p><h1 id="h-ask">${esc(T("ask_title"))}</h1><p>${esc(T("ask_hint"))}</p></div></div>
    <form class="ask-form card" id="ask-form"><label for="ask-q" class="sr-only">${esc(T("ask_title"))}</label>
      <textarea id="ask-q" class="input" rows="2" placeholder="${esc(T("ask_ph"))}">${esc(state.q)}</textarea>
      <button class="btn btn-primary btn-l" type="submit">${window.VV.ic("send", "ic ic-s")}${esc(T("ask_go"))}</button>
      <div class="ask-ex"><span class="muted">${esc(T("examples"))}:</span>${["ex1", "ex2", "ex3"].map((k) => `<button type="button" class="chipbtn" data-ex="${k}">${esc(T(k))}</button>`).join("")}</div>
    </form>
    ${p ? `<section class="understood card" aria-labelledby="und-h"><h2 id="und-h">${esc(T("understood"))}</h2>
      <div class="und-chips">
        <label class="uc">${esc(T("canton"))}<select class="input" data-uc="canton"><option value="">${esc(T("any"))}</option>${CANTONS.map((c) => `<option value="${c}" ${p.canton === c ? "selected" : ""}>${c} · ${esc(CANTON_NAMES[c])}</option>`).join("")}</select></label>
        <label class="uc">${esc(T("wi_age"))}<input class="input data" type="number" min="0" max="120" data-uc="age" value="${p.age ?? ""}"></label>
        <label class="uc">${esc(T("col_vac"))}<select class="input" data-uc="vaccine"><option value="">${esc(T("any"))}</option>${VVX.VACCINES.map((x) => `<option value="${x}" ${p.vaccine === x ? "selected" : ""}>${esc(TT("v", x))}</option>`).join("")}</select></label>
        <fieldset class="uc"><legend>${esc(T("topic"))}</legend>${[["permit", "t_permit"], ["cost", "t_cost"], ["due", "t_due"]].map(([k, l]) => `<label class="tchk"><input type="checkbox" data-uct="${k}" ${p.topics.includes(k) ? "checked" : ""}>${esc(T(l))}</label>`).join("")}</fieldset>
      </div></section>
      <section class="answers" aria-live="polite">${answer(p)}${llmView()}</section>` : ""}
  </div>`;
};
document.addEventListener("submit", (ev) => { if (ev.target.id !== "ask-form") return; ev.preventDefault(); const q = document.getElementById("ask-q").value.trim(); if (!q) return; state = { q, p: VVX.parseQuestion(q) }; llmAsk(); window.VV.render(); document.getElementById("und-h")?.scrollIntoView({ block: "start" }); });
document.addEventListener("click", (ev) => { if (ev.target.closest("[data-llm-deep]")) { llmAsk(true); window.VV.render(); return; } const b = ev.target.closest("[data-ex]"); if (!b) return; const q = window.VV.T(b.dataset.ex); state = { q, p: VVX.parseQuestion(q) }; llmAsk(); window.VV.render(); });
document.addEventListener("change", (ev) => {
  const t = ev.target; if (!state.p) return;
  if (t.dataset.uc === "vaccine") state.p.vaccines = t.value ? [t.value] : []; // picking one vaccine by hand replaces the list
  if (t.dataset.uc) { state.p[t.dataset.uc] = t.dataset.uc === "age" ? (t.value ? +t.value : null) : t.value; if (t.dataset.uc === "canton") llmAsk(); window.VV.render(); document.querySelector(`[data-uc="${t.dataset.uc}"]`)?.focus(); }
  if (t.dataset.uct) { const s = new Set(state.p.topics); t.checked ? s.add(t.dataset.uct) : s.delete(t.dataset.uct); state.p.topics = [...s]; window.VV.render(); document.querySelector(`[data-uct="${t.dataset.uct}"]`)?.focus(); }
});
})();
