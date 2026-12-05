// Booklet Reader – Concept A «Leuchttisch» prototype.
// Everything lives in this page's memory. No network calls, no storage, no telemetry.
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SC = window.SCENARIO, SIM = window.BOOKLET_SIM, I18N = window.I18N;
const CANTONS = ["AG","AI","AR","BE","BL","BS","FR","GE","GL","GR","JU","LU","NE","NW","OW","SG","SH","SO","SZ","TG","TI","UR","VD","VS","ZG","ZH"];
const REF_TODAY = "2027-01-04";
// Official cantonal names (own language of the canton). Arms: assets/cantons/<code>.svg (Wikimedia Commons, public domain; see assets/LICENSES.md).
const CANTON_NAMES = { AG: "Aargau", AI: "Appenzell Innerrhoden", AR: "Appenzell Ausserrhoden", BE: "Bern / Berne", BL: "Basel-Landschaft", BS: "Basel-Stadt",
  FR: "Fribourg / Freiburg", GE: "Genève", GL: "Glarus", GR: "Graubünden / Grischun / Grigioni", JU: "Jura", LU: "Luzern", NE: "Neuchâtel", NW: "Nidwalden",
  OW: "Obwalden", SG: "St. Gallen", SH: "Schaffhausen", SO: "Solothurn", SZ: "Schwyz", TG: "Thurgau", TI: "Ticino", UR: "Uri", VD: "Vaud", VS: "Valais / Wallis", ZG: "Zug", ZH: "Zürich" };
// Dotted Swiss map (geodata BFS GEOSTAT). mode: "bg" decorative, "picker" clickable (select stays the accessible control), "mini".
const PHARMACY_CANTON = "ZH"; // demo pharmacy context (pharmacy_context.canton in the proposed architecture)
function swissMap(sel, mode = "bg") {
  const M = window.SWISS_MAP; if (!M) return "";
  const r = mode === "mini" ? 3.4 : 3;
  const groups = Object.entries(M.dots).map(([c, pts]) => `<g data-c="${c}" class="cg${c === sel ? " sel" : ""}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`).join("");
  const outline = sel && M.paths[sel] ? `<path class="sel-outline" d="${M.paths[sel]}"/>` : "";
  const label = sel && mode === "picker" && M.centers[sel] ? `<text class="sel-label" x="${M.centers[sel][0]}" y="${M.centers[sel][1] + 7}" text-anchor="middle">${sel}</text>` : "";
  return `<svg class="swiss-map map-${mode}" viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true" focusable="false">${groups}${outline}${label}</svg>`;
}
function entryBadge(state) {
  const key = { confirmed: "st_confirmed", excluded: "st_excluded", corrected: "st_corrected", pending: "st_pending", plain: "st_plain" }[state];
  return `<span class="review-badge is-${state}">${esc(T(key))}</span>`;
}
const cantonBadge = (c, big = false) => c ? `<span class="canton${big ? " big" : ""}"><img src="assets/cantons/${c}.svg" alt="" width="${big ? 26 : 18}" height="${big ? 32 : 22}"><span>${c} · ${CANTON_NAMES[c]}</span></span>` : "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const ic = (n, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

// ---------------- state ----------------
const S = {
  lang: "en", view: "photo", phase: "empty", photo: null, photoName: "", ownPhoto: false,
  entries: [], original: {}, sel: -1, filter: "all", coords: "sim", regionsOn: true, listMode: false,
  person: { birth: "", canton: PHARMACY_CANTON, ref: REF_TODAY }, facts: {}, results: null, resSel: null,
  svcOff: false, notes: null, model: null, seconds: null, readT0: 0, readTimer: null, holdReading: false,
  vt: { s: 1, x: 0, y: 0, rot: 0 },
  chat: [{ role: "bot", kind: "hello" }], asOpen: false,
  safety: { immuno: null, pregnant: null, postexp: null, basic_dt: null, wound: null }, pharmacyCanton: "ZH", pharmacistOk: true, pages: [], page: 0, whatIf: null,
};
const VIEWS = ["photo", "review", "facts", "results", "ask", "learning", "analytics", "pharmacy", "ops", "quality"];
const X = () => window.VVX || {};
SC.facts.forEach((f) => (S.facts[f.key] = null));

// ---------------- i18n ----------------
const T = (k, p) => {
  let v = I18N[S.lang][k] ?? I18N.de[k] ?? k;
  if (p && typeof v === "string") v = v.replace(/\{(\w+)\}/g, (_, x) => p[x] ?? "");
  return v;
};
const TT = (group, k) => (I18N[S.lang][group] || {})[k] ?? (I18N.de[group] || {})[k] ?? k;
const fmtDate = (iso, prec) => {
  if (!iso) return null;
  const [y, m, d] = iso.split("-");
  if (prec === "year") return y;
  if (prec === "month") return `${m}.${y}`;
  return `${d}.${m}.${y}`;
};
const announce = (msg) => { const l = $("#live"); l.textContent = ""; setTimeout(() => (l.textContent = msg), 30); };

// ---------------- entries model ----------------
function entryState(e) {
  if (e.review === "excluded") return "excluded";
  if (e.review === "confirmed") return "confirmed";
  if (isEdited(e)) return "corrected";
  return e.flags.length ? "pending" : "plain";
}
function isEdited(e) {
  const o = S.original[e.row]; if (!o) return false;
  return o.raw_text !== e.raw_text || o.date !== e.date || o.date_precision !== e.date_precision || (o.dose || "") !== (e.dose || "") || (o.batch || "") !== (e.batch || "");
}
const openEntries = () => S.entries.filter((e) => e.review === "open");
const stIcon = { pending: "state-pending", plain: "state-pending", corrected: "state-corrected", confirmed: "state-confirmed", excluded: "state-unknown" };
const stLabel = (st) => T({ pending: "st_pending", plain: "st_plain", corrected: "st_corrected", confirmed: "st_confirmed", excluded: "st_excluded" }[st]);

function parseDateInput(txt) {
  const t = (txt || "").trim().replace(/\s/g, "");
  if (!t) return { ok: false, empty: true };
  let m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
  const yy = (y) => { y = +y; return y < 100 ? (y <= +REF_TODAY.slice(2, 4) ? 2000 + y : 1900 + y) : y; };
  const valid = (y, mo, d) => { const dt = new Date(Date.UTC(y, mo - 1, d)); return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` <= REF_TODAY; };
  if (m) { const y = yy(m[3]), mo = +m[2], d = +m[1]; if (valid(y, mo, d)) return { ok: true, iso: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, prec: "day" }; return { ok: false }; }
  m = t.match(/^(\d{1,2})[./-](\d{4})$/);
  if (m && +m[1] >= 1 && +m[1] <= 12) return { ok: true, iso: `${m[2]}-${String(+m[1]).padStart(2, "0")}-01`, prec: "month" };
  m = t.match(/^(19|20)\d{2}$/);
  if (m) return { ok: true, iso: `${t}-01-01`, prec: "year" };
  return { ok: false };
}
// matcher: features/vaccine-match.js (same rules as app/vaccines.py)
const matchVaccine = (txt) => X().matchVaccine(txt, SC.dictionary);

// ---------------- results (DEMO table, not a calculation) ----------------
function ageOn(birth, ref) {
  if (!birth) return null;
  const [by, bm, bd] = birth.split("-").map(Number), [ry, rm, rd] = ref.split("-").map(Number);
  return ry - by - ((rm < bm || (rm === bm && rd < bd)) ? 1 : 0);
}
function demoResult(r) {
  const inputs = S.entries.filter((e) => e.review === "confirmed" && e.date && e.antigens.some((a) => r.antigens.includes(a)));
  const factKeys = SC.facts.filter((f) => f.affects.includes(r.vaccine)).map((f) => f.key);
  let status = r.status, follow = [...(r.follow_up || [])].filter((k) => S.facts[k] === null);
  for (const k of r.needs) {
    if (S.facts[k] === null) { status = "info_missing"; if (!follow.includes(k)) follow.push(k); }
    else if (S.facts[k] === false && r.whenFalse) status = r.whenFalse;
  }
  if (!S.demoFlow && (S.manualIntake || S.ownPhoto)) status = "info_missing";
  const sig = JSON.stringify([inputs.map((e) => [e.row, e.date, e.date_precision, e.antigens]), factKeys.map((k) => S.facts[k]), S.person.birth, S.person.ref]);
  return { ...r, status, follow, inputs: inputs.map((e) => e.row), factKeys, sig,
    next_due: status === "info_missing" || status === "not_indicated" ? null : r.next_due };
}
function computeResults() {
  S.assessmentDirty = false;
  S.results = { at: Date.now(), items: SC.results.map(demoResult), age: ageOn(S.person.birth, S.person.ref), canton: S.person.canton, ref: S.person.ref };
  const order = { booster_due: 0, catch_up: 0, info_missing: 1, up_to_date: 2, not_indicated: 3 };
  S.results.items.sort((a, b) => order[a.status] - order[b.status]);
  if (!S.resSel || !S.results.items.some((i) => i.vaccine === S.resSel)) S.resSel = S.results.items[0].vaccine;
  X().tree?.assess();
}
const isStale = (item) => demoResult(SC.results.find((r) => r.vaccine === item.vaccine)).sig !== item.sig;

// ---------------- chrome: topbar, stepper, service ----------------
function renderChrome() {
  document.documentElement.lang = S.lang;
  const viewTitle = { analytics: "Analytics", pharmacy: T("pharmacy_settings"), learning: X().learningLabel() };
  document.title = `Vax Verify Switzerland · ${viewTitle[S.view] || T("step_" + S.view)}`;
  $$("[data-t]").forEach((el) => (el.textContent = T(el.dataset.t)));
  $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
  document.documentElement.style.setProperty("--topbar-h", $("#topbar").offsetHeight + "px");
  $("#btn-ask").setAttribute("aria-expanded", String(S.asOpen));
  const svc = $("#svc"); svc.className = "svc" + (S.svcOff ? " off" : "");
  svc.innerHTML = `<span>${esc(S.svcOff ? T("svc_off") : T("svc_ready"))}</span>`;
  svc.setAttribute("aria-label", S.svcOff ? T("svc_off") : T("svc_ready"));
  const open = openEntries().length, has = S.entries.length > 0;
  const steps = [["photo", "step_photo", true, "person"], ["review", "step_review", has, "booklet"], ["results", "step_results", !!S.results, "coverage"]];
  $("#steps").innerHTML = steps.map(([v, k, en, glyph], i) => `<li><a href="#${v}" aria-label="${esc(T(k))}" ${S.view === v ? 'aria-current="step"' : ""} ${en ? "" : 'aria-disabled="true" tabindex="-1"'}>
    <span class="num">${i + 1}</span>${ic(glyph, "ic rail-step-icon")}<span class="lbl">${esc(T(k))}</span>${v === "review" && has && open ? `<span class="badge" aria-label="${esc(T("open_n", { n: open }))}">${open}</span>` : ""}${S.view === v ? '<span class="tab-ind" aria-hidden="true"></span>' : ""}</a></li>`).join("")
    + `<li class="tab-ask"><a href="#ask" aria-label="${esc(T("tab_ask"))}" ${S.view === "ask" ? 'aria-current="step"' : ""}>${ic("ask", "ic ic-s")}<span class="lbl">${esc(T("tab_ask"))}</span>${S.view === "ask" ? '<span class="tab-ind" aria-hidden="true"></span>' : ""}</a></li>`;
  $("#steps").insertAdjacentHTML("beforeend",
    `<li class="tab-learning"><a href="#learning" aria-label="${esc(X().learningLabel())}" ${S.view === "learning" ? 'aria-current="page"' : ""}>${ic("sources", "ic ic-s")}<span class="lbl">${esc(X().learningLabel())}</span></a></li>
    <li class="tab-analytics"><a href="#analytics" aria-label="Analytics" ${S.view === "analytics" ? 'aria-current="step"' : ""}>${ic("calculation", "ic ic-s")}<span class="lbl">Analytics</span></a></li>
    <li class="tab-analytics tab-kiosk"><a href="/kiosk?station=A" target="_blank" rel="noopener" aria-label="Kiosk view (opens kiosk A in a new tab)" title="Kiosk view">
      <svg class="ic ic-s" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="12" rx="2"/><path d="M12 14.5v4M8 21.5h8M9 18.5h6"/></svg>
      <span class="lbl">Kiosk view</span></a><a class="kiosk-b-link" href="/kiosk?station=B" target="_blank" rel="noopener" aria-label="Open kiosk B in a new tab" title="Kiosk B">B</a></li>
    <li class="tab-settings"><a href="#pharmacy" aria-label="${esc(T("pharmacy_settings"))}" title="${esc(T("pharmacy_settings"))}" ${S.view === "pharmacy" ? 'aria-current="page"' : ""}>
      <svg class="ic ic-s" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3h5l.7 2.8 2 .9 2.5-.9 2 3.5-1.9 1.9v2l1.9 1.9-2 3.5-2.5-.9-2 .9-.7 2.4h-5l-.7-2.4-2-.9-2.5.9-2-3.5 1.9-1.9v-2L2.3 9.3l2-3.5 2.5.9 2-.9z"/><circle cx="12" cy="12" r="3"/></svg>
      <span class="lbl">${esc(T("settings"))}</span></a></li>`);
  const np = $("#btn-next"); if (np) np.hidden = false;
  const langSelect = $("#ui-language"); if (langSelect) langSelect.value = S.lang;
  X().renderProfile?.();
}

// ---------------- 1 · capture ----------------
const tipArt = [
  `<svg class="mini" viewBox="0 0 64 44" aria-hidden="true"><rect x="1" y="1" width="62" height="42" rx="5" fill="var(--br-color-surface-sunken)"/><rect x="8" y="7" width="48" height="30" rx="2" fill="#fff" stroke="var(--br-color-ink-2)" stroke-width="1.5"/><path d="M32 7v30" stroke="var(--br-color-ink-3)"/><path d="M4 4h6M4 4v6M60 4h-6M60 4v6M4 40h6M4 40v-6M60 40h-6M60 40v-6" stroke="var(--br-state-confirmed-fg)" stroke-width="2" fill="none"/></svg>`,
  `<svg class="mini" viewBox="0 0 64 44" aria-hidden="true"><rect x="1" y="1" width="62" height="42" rx="5" fill="var(--br-color-surface-sunken)"/><rect x="14" y="9" width="36" height="26" rx="2" fill="#fff" stroke="var(--br-color-ink-2)" stroke-width="1.5"/><path d="M20 17h14M20 22h20M20 27h10" stroke="var(--br-color-ink-2)" stroke-width="1.5"/></svg>`,
  `<svg class="mini" viewBox="0 0 64 44" aria-hidden="true"><rect x="1" y="1" width="62" height="42" rx="5" fill="var(--br-color-surface-sunken)"/><rect x="14" y="9" width="36" height="26" rx="2" fill="#fff" stroke="var(--br-color-ink-2)" stroke-width="1.5"/><path d="M40 6l-6 10h6l-6 10" stroke="var(--br-state-error-fg)" stroke-width="2" fill="none"/><path d="M12 38L52 6" stroke="var(--br-state-error-fg)" stroke-width="2"/></svg>`,
];
function renderPhoto() {
  if (X().capture) return X().capture($("#view-photo"));
  const v = $("#view-photo");
  const reading = S.phase === "reading";
  let alert = "";
  if (S.phase === "error") alert = `<div class="alert alert-error" role="alert">${ic("warning")}<div><h3>${esc(T("err_invalid_title"))}</h3><p>${esc(T("err_invalid_body"))}</p>
      <div class="alert-actions"><button class="btn btn-primary" data-act="read">${ic("recalculate", "ic ic-s")}${esc(T("retry"))}</button><button class="btn" data-act="retake">${esc(T("retake"))}</button><button class="btn btn-ghost" data-act="manual">${esc(T("cap_manual"))}</button></div></div></div>`;
  if (S.phase === "offline") alert = `<div class="alert alert-error" role="alert">${ic("offline")}<div><h3>${esc(T("err_offline_title"))}</h3><p>${esc(T("err_offline_body"))} ${esc(T("err_offline_hint"))}</p>
      <div class="alert-actions"><button class="btn btn-primary" data-act="read">${ic("recalculate", "ic ic-s")}${esc(T("retry"))}</button><button class="btn" data-act="manual">${ic("add", "ic ic-s")}${esc(T("cap_manual"))}</button></div></div></div>`;
  if (S.ownPhoto && S.phase === "loaded") alert = `<div class="alert alert-sim" role="note">${ic("info")}<div><h3>${esc(T("sim"))}</h3><p>${esc(T("own_photo_note"))}</p></div></div>`;
  const drop = S.photo ? `
    <div class="drop has-photo" id="drop">
      <img src="${esc(S.photo)}" alt="${esc(S.ownPhoto ? S.photoName : T("photo_alt"))}">
      ${reading ? `<div class="reading-veil"><span class="scanline" aria-hidden="true"></span>
        <div class="reading-card glass-dark elevated" role="status"><div class="row">${ic("reading")}<span>${esc(T("reading_title"))}</span><span class="elapsed" id="elapsed">${esc(T("reading_elapsed", { s: Math.floor((Date.now() - S.readT0) / 1000) }))}</span></div>
        <p>${esc(T("reading_note"))}</p><div style="margin-top:12px"><button class="btn" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)" data-act="cancel-read">${esc(T("cancel"))}</button></div></div></div>`
      : `<div class="photo-bar glass-dark">${ic("image")}<span class="grow">${esc(T("photo_loaded"))}${S.ownPhoto ? "" : ` · <span class="sim-tag">${esc(T("sim"))}</span>`}${S.pages.length > 1 ? ` · ${esc(T("pages"))}: ${S.pages.length}` : ""}</span>
        <label class="btn">${ic("add", "ic ic-s")}<span>${esc(T("add_page"))}</span><input type="file" accept="image/*" class="sr-only" data-file-add></label>
        <button class="btn" data-act="retake">${ic("retake", "ic ic-s")}${esc(T("retake"))}</button>
        <button class="btn btn-primary" data-act="read" ${S.ownPhoto ? "disabled" : ""}>${ic("reading", "ic ic-s")}${esc(T("read"))}</button></div>`}
    </div>` : `
    <div class="drop" id="drop">
      <div>
        <img class="cover-ill" src="assets/booklet-cover.svg" alt="" width="104" height="104">
        <p class="drop-h">${esc(T("cap_drop"))}</p>
        <p class="or">${esc(T("cap_or"))}</p>
        <div class="drop-actions">
          <label class="btn btn-primary btn-l btn-choose-desktop">${ic("upload")}<span>${esc(T("cap_choose"))}</span><input type="file" accept="image/*" class="sr-only" data-file></label>
          <label class="btn btn-l">${ic("capture")}<span>${esc(T("cap_camera"))}</span><input type="file" accept="image/*" capture="environment" class="sr-only" data-file></label>
        </div>
        <div class="drop-actions"><button class="btn btn-sim" data-act="sample">${ic("image", "ic ic-s")}${esc(T("cap_sample"))}</button></div>
      </div>
    </div>`;
  const pc = S.person.canton || PHARMACY_CANTON;
  v.innerHTML = `<div class="capture">
    <div>
      ${!S.photo ? `<div class="start-choice" role="group" aria-label="${esc(T("cap_title"))}">
        <a class="start-card is-on" href="#photo" aria-current="true">${ic("capture", "ic ic-l")}<span><strong>${esc(T("start_scan"))}</strong><small>${esc(T("start_scan_d"))}</small></span></a>
        <a class="start-card" href="#ask">${ic("ask", "ic ic-l")}<span><strong>${esc(T("start_ask"))}</strong><small>${esc(T("start_ask_d"))}</small></span></a>
      </div>` : ""}
      <h1 id="h-photo">${esc(T("cap_title"))}</h1>
      <p class="lead">${esc(T("cap_lead"))}</p>
      ${drop}
      ${S.pages.length > 1 ? `<ol class="page-thumbs" aria-label="${esc(T("pages"))}">${S.pages.map((pg, n) => `<li><button type="button" data-page="${n}" aria-pressed="${n === S.page}"><img src="${esc(pg.url)}" alt=""><span>${esc(T("page_n", { n: n + 1 }))}</span></button></li>`).join("")}</ol>` : ""}
      ${alert}
      <p class="privacy">${ic("local-only")}<span>${esc(T("cap_privacy"))}</span></p>
      <div class="manual-link"><button class="btn btn-ghost" data-act="manual">${ic("add", "ic ic-s")}${esc(T("cap_manual"))}</button></div>
      <section class="tips" aria-labelledby="tips-h">
        <h2 id="tips-h">${esc(T("tips_title"))}</h2>
        <ol>${[1, 2, 3].map((i) => `<li><span class="tip-n">${i}</span><span>${esc(T("tip" + i))}</span></li>`).join("")}</ol>
      </section>
    </div>
    <aside class="hero-map" aria-label="${esc(T("canton"))}: ${esc(CANTON_NAMES[pc])}">
      <div class="map-wrap">${swissMap(pc, "bg")}${window.SWISS_MAP?.centers[pc] ? `<img class="map-pin" src="assets/booklet-cover.svg" alt="" style="left:${(window.SWISS_MAP.centers[pc][0] / window.SWISS_MAP.w * 100).toFixed(2)}%;top:${(window.SWISS_MAP.centers[pc][1] / window.SWISS_MAP.h * 100).toFixed(2)}%">` : ""}</div>
      <p class="pharmacy">${cantonBadge(pc, true)} <span class="sim-tag">${esc(T("demo"))}</span></p>
    </aside>
  </div>`;
}

// ---------------- 2 · review: stage ----------------
const vp = () => $("#viewport");
function applyVT(animate) {
  const c = $("#canvas"); c.classList.toggle("animate", !!animate);
  const { s, x, y, rot } = S.vt;
  c.style.transform = `translate(${x}px, ${y}px) scale(${s}) translate(800px, 550px) rotate(${rot}deg) translate(-800px, -550px)`;
  $("#zoom-val").textContent = `${Math.round(s * 100 / fitScale())} %`;
}
function fitScale() {
  const r = vp().getBoundingClientRect(); const side = S.vt.rot % 180 !== 0;
  const bw = side ? 1100 : 1600, bh = side ? 1600 : 1100;
  return Math.max(0.05, Math.min((r.width - 24) / bw, (r.height - 80) / bh));
}
function fit(animate = true) {
  const r = vp().getBoundingClientRect();
  // stage hidden or not laid out yet (narrow layout, view switch): a 0 px box would shrink the photo to
  // 5 % at negative offsets, i.e. the preview "disappears"; keep the last transform and refit later
  if (r.width < 48 || r.height < 96) return;
  const s = fitScale();
  S.vt.s = s; S.vt.x = (r.width - 1600 * s) / 2; S.vt.y = (r.height - 64 - 1100 * s) / 2 + 8; applyVT(animate);
}
function zoomAt(f, cx, cy, animate = true) {
  const r = vp().getBoundingClientRect(); if (cx == null) { cx = r.width / 2; cy = r.height / 2; }
  const ns = Math.min(Math.max(S.vt.s * f, fitScale() * 0.6), fitScale() * 6);
  const k = ns / S.vt.s; S.vt.x = cx - (cx - S.vt.x) * k; S.vt.y = cy - (cy - S.vt.y) * k; S.vt.s = ns; applyVT(animate);
}
function rotPt(px, py, deg, cx = 800, cy = 550) {
  const a = deg * Math.PI / 180, dx = px - cx, dy = py - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}
function regionCorners(reg) { return [[reg.x, reg.y], [reg.x + reg.w, reg.y], [reg.x + reg.w, reg.y + reg.h], [reg.x, reg.y + reg.h]].map(([x, y]) => rotPt(x, y, SIM.rotate, SIM.cx, SIM.cy)); }
function bbox(pts) { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
function zoomToEntry(e, animate = true) {
  if (!e || S.coords !== "sim" || !e._sim_region || !S.photo || S.ownPhoto) return;
  const reg = SIM.regions[e._sim_region]; const pts = regionCorners(reg).map(([x, y]) => rotPt(x, y, S.vt.rot));
  const b = bbox(pts); const r = vp().getBoundingClientRect();
  const s = Math.min((r.width * 0.86) / b.w, (r.height * 0.42) / b.h, fitScale() * 3.2);
  S.vt.s = Math.max(s, fitScale()); S.vt.x = r.width / 2 - (b.x + b.w / 2) * S.vt.s; S.vt.y = r.height * 0.42 - (b.y + b.h / 2) * S.vt.s; applyVT(animate);
}
function renderOverlay() {
  const ov = $("#overlay");
  const show = S.coords === "sim" && S.regionsOn && S.photo && !S.ownPhoto;
  $("#btn-regions").hidden = S.coords !== "sim" || !S.photo || S.ownPhoto;
  $("#btn-regions").setAttribute("aria-pressed", String(S.regionsOn));
  if (!show) { ov.innerHTML = ""; return; }
  const sel = S.entries[S.sel];
  let html = `<g transform="rotate(${SIM.rotate} ${SIM.cx} ${SIM.cy})">`;
  if (sel && sel._sim_region) { const r = SIM.regions[sel._sim_region]; html += `<path class="dim" fill-rule="evenodd" d="M-3000 -3000H5000V5000H-3000Z M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z"/>`; }
  S.entries.forEach((e, i) => {
    if (!e._sim_region) return; const r = SIM.regions[e._sim_region];
    html += `<rect class="reg ${entryState(e)}${i === S.sel ? " sel" : ""}" data-i="${i}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="6"/>`;
    html += `<text class="reg-label" x="${r.x - 34}" y="${r.y + 44}">${e.row}</text>`;
  });
  ov.innerHTML = html + "</g>";
}
function renderStageChrome() {
  const chip = $("#stage-chip");
  chip.innerHTML = S.photo ? `${ic("image", "ic ic-s")}<span>${esc(S.ownPhoto ? S.photoName : T("photo_label"))}</span>` : `${ic("info", "ic ic-s")}<span>${esc(T("no_photo"))}</span>`;
  $("#photo").hidden = !S.photo; if (S.photo && $("#photo").getAttribute("src") !== S.photo) { $("#photo").onload = () => { if (S.view === "review") fit(false); }; } if (S.photo) { $("#photo").src = S.photo; $("#photo").alt = S.ownPhoto ? S.photoName : T("photo_alt"); }
  $("#stage-tools").hidden = !S.photo;
  const loc = $("#stage-locate"); const e = S.entries[S.sel];
  if (S.ownPhoto && S.pages.length > 1) {
    chip.innerHTML = `<label><span class="sr-only">${esc(T("pages"))}</span><select id="review-page">${S.pages.map((page, i) => `<option value="${i}" ${i === S.page ? "selected" : ""}>${esc(T("page_n", { n: i + 1 }))} · ${esc(page.name)}</option>`).join("")}</select></label>`;
  }
  if (S.photo && e && (S.coords === "none" || S.ownPhoto)) {
    const n = S.entries.filter((x) => x.page_ref === e.page_ref).indexOf(e) + 1;
    loc.hidden = false; loc.innerHTML = `<strong>${esc(T("row"))} ${e.row} · ${esc(e.page_ref || "–")}</strong>${esc(e.page_ref ? T("locate", { section: e.page_ref, n }) : "")}`;
  } else loc.hidden = true;
  $$("#stage-tools [data-t]").forEach((el) => (el.textContent = T(el.dataset.t)));
}

// ---------------- 2 · review: ledger ----------------
const narrow = () => matchMedia("(max-width: 720px)").matches;
function cropHtml(e) {
  if (S.coords !== "sim" || !e._sim_region || S.ownPhoto || !S.photo) {
    const n = S.entries.filter((x) => x.page_ref === e.page_ref).indexOf(e) + 1;
    return `<div class="crop-none"><strong>${esc(T("crop_none_title"))}</strong>${esc(T("crop_none"))} ${esc(e.page_ref ? T("locate", { section: e.page_ref, n }) : "–")}.</div>`;
  }
  const b = bbox(regionCorners(SIM.regions[e._sim_region])); const p = 10;
  return `<div class="crop" style="aspect-ratio:${(b.w + 2 * p).toFixed(0)}/${(b.h + 2 * p).toFixed(0)}"><svg viewBox="${b.x - p} ${b.y - p} ${b.w + 2 * p} ${b.h + 2 * p}" role="img" aria-label="${esc(T("row"))} ${e.row}: ${esc(T("written"))} ${esc(e.date_text || "–")} · ${esc(e.raw_text || "–")}"><image href="assets/booklet-demo.jpg" width="1600" height="1100"/></svg><span class="sim-tag">${esc(T("crop_sim"))}</span></div>`;
}
function entryHtml(e, i) {
  const originalState = entryState(e), selected = i === S.sel;
  const st = originalState === "plain" && X().requiresPhotoReview(e) ? "pending" : originalState;
  const date = e.date ? fmtDate(e.date, e.date_precision) : null;
  const name = e.antigens.length ? e.product_name || e.raw_text : null;
  const flags = e.review === "open" ? e.flags.map((f) => `<span class="flag">${esc(TT("f", f))}</span>`).join("") : "";
  const summary = `<button type="button" class="entry-main" data-sel="${i}" data-fk="sel-${e.row}" aria-expanded="${selected}" aria-controls="insp-${e.row}">
      <span class="c-row" aria-hidden="true">${e.row}</span>
      <span class="c-date ${date ? "" : "missing"}">${esc(date || T("date_missing"))}</span>
      <span class="c-vac"><span class="e-name ${name ? "" : "missing"}">${esc(name || T("not_recognised"))}</span></span>
      <span class="c-check">${entryBadge(st)}</span>
      <span class="sr-only">${esc(T("row"))} ${e.row}</span>
    </button>`;
  if (!selected) return `<li class="entry is-${st}" data-row="${e.row}">${summary}</li>`;
  const o = S.original[e.row] || {};
  const dateVal = e._dateText ?? (e.date ? fmtDate(e.date, e.date_precision) : "");
  const precOpts = ["day", "month", "year", "unknown"].map((p) => `<label><input type="radio" name="prec-${e.row}" value="${p}" data-k="prec" data-i="${i}" data-fk="prec-${e.row}-${p}" ${((e.date_precision || "unknown") === p) ? "checked" : ""}><span>${esc(T("prec_" + p))}</span></label>`).join("");
  const canConfirm = !e._dateErr && !!e.date && e.antigens.length > 0;
  const confirmLbl = isEdited(e) ? T("confirm_corrected") : T("confirm");
  return `<li class="entry is-${st} is-sel" data-row="${e.row}" aria-current="true">${summary}
    <div class="inspector" id="insp-${e.row}">
      ${flags ? `<div class="review-flags">${flags}</div>` : ""}
      ${X().reviewExtras ? X().reviewExtras(e, i) : ""}
      <div class="compare">
        <div class="field"><label for="f-vac-${e.row}">${esc(T("field_vaccine"))}<span class="written-val">${isEdited(e) && o.raw_text && o.raw_text !== e.raw_text ? `«${esc(o.raw_text)}»` : ""}</span></label>
          <div class="vac-combo" data-combo>
            <input class="input data ${o.raw_text !== e.raw_text ? "changed" : ""}" id="f-vac-${e.row}" data-k="raw_text" data-i="${i}" data-fk="vac-${e.row}" value="${esc(e.raw_text || "")}" autocomplete="off" spellcheck="false"
              role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="vac-list-${e.row}" data-combo-input>
            <button type="button" class="vac-combo-btn vac-combo-clear" data-combo-clear tabindex="-1" aria-label="${esc(X().comboText?.("clear") || "Clear")}" title="${esc(X().comboText?.("clear") || "Clear")}" ${e.raw_text ? "" : "hidden"}>×</button>
            <button type="button" class="vac-combo-btn vac-combo-toggle" data-combo-toggle tabindex="-1" aria-label="${esc(X().comboText?.("show") || "Show vaccine list")}" title="${esc(X().comboText?.("show") || "Show vaccine list")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
            <ul class="vac-combo-list" id="vac-list-${e.row}" role="listbox" aria-label="${esc(T("field_vaccine"))}" hidden></ul>
          </div>
          ${!e.antigens.length || isEdited(e) ? `<div class="recog" aria-live="polite">${e.antigens.length ? e.antigens.map((a) => `<span class="tag">${esc(TT("ag", a))}</span>`).join("") : `<span class="tag bad">${esc(T("not_recognised"))}</span>`}</div>` : ""}</div>
        <div class="field"><label for="f-date-${e.row}">${esc(T("field_date"))}<span class="written-val">${e.date_text && o.date !== e.date ? `«${esc(e.date_text)}»` : ""}</span></label>
          <input class="input data ${o.date !== e.date ? "changed" : ""}" id="f-date-${e.row}" data-k="date" data-i="${i}" data-fk="date-${e.row}" value="${esc(dateVal)}" placeholder="${esc(T("field_date_ph"))}" inputmode="numeric" autocomplete="off" ${e._dateErr ? `aria-invalid="true" aria-describedby="err-${e.row}"` : ""} ${e.date_precision === null && !e._dateText ? "" : ""}>
          ${e._dateErr ? `<p class="err-text" id="err-${e.row}">${ic("warning", "ic ic-s")}${esc(T("field_date_err"))}</p>` : ""}
        </div>
      </div>
      <details class="optional" data-options-row="${e.row}"><summary>${esc(T("precision"))} · ${esc(T("field_dose"))} · ${esc(T("field_batch"))}</summary>
        <fieldset class="prec-seg review-precision"><legend class="sr-only">${esc(T("precision"))}</legend>${precOpts}</fieldset>
        <div class="compare">
          <div class="field"><label for="f-dose-${e.row}">${esc(T("field_dose"))}</label><input class="input data" id="f-dose-${e.row}" data-k="dose" data-i="${i}" data-fk="dose-${e.row}" value="${esc(e.dose || "")}"></div>
          <div class="field"><label for="f-batch-${e.row}">${esc(T("field_batch"))}</label><input class="input data" id="f-batch-${e.row}" data-k="batch" data-i="${i}" data-fk="batch-${e.row}" value="${esc(e.batch || "")}"></div>
        </div></details>
      <div class="insp-actions">
        ${e.review === "open" ? `<button type="button" class="btn btn-confirm" data-act="confirm" data-i="${i}" data-fk="confirm-${e.row}" ${canConfirm ? "" : "disabled"}>${ic("confirm", "ic ic-s")}${esc(confirmLbl)}</button>`
          : `<button type="button" class="btn" data-act="reopen" data-i="${i}" data-fk="reopen-${e.row}">${ic("edit", "ic ic-s")}${esc(T("reopen"))}</button>`}
        <span class="spacer"></span>
        ${isEdited(e) ? `<button type="button" class="btn btn-ghost" data-act="reset" data-i="${i}" data-fk="reset-${e.row}">${ic("retake", "ic ic-s")}${esc(T("reset"))}</button>` : ""}
        ${e.review !== "excluded" ? `<button type="button" class="btn btn-ghost" data-act="exclude" data-i="${i}" data-fk="exclude-${e.row}">${esc(T("exclude"))}</button>` : `<button type="button" class="btn btn-ghost" data-act="include" data-i="${i}" data-fk="include-${e.row}">${esc(T("include"))}</button>`}
      </div>

    </div></li>`;
}
function renderLedger() {
  const fk = document.activeElement?.dataset?.fk;
  const optionsRow = $("#ledger details[data-options-row][open]")?.dataset.optionsRow;
  const counts = { all: S.entries.length, open: openEntries().length, corrected: S.entries.filter(isEdited).length, confirmed: S.entries.filter((e) => e.review === "confirmed").length };
  const pass = (e) => S.filter === "all" || (S.filter === "open" && e.review === "open") || (S.filter === "corrected" && isEdited(e)) || (S.filter === "confirmed" && e.review === "confirmed");
  let list = "", lastSec;
  S.entries.forEach((e, i) => {
    if (!pass(e) && i !== S.sel) return;
    if (e.page_ref !== lastSec) {
      if (e.page_ref) list += `<li class="sec-h" aria-hidden="true"><span class="sec-t">${esc(e.page_ref)}</span></li>`;
      lastSec = e.page_ref;
    }
    list += entryHtml(e, i);
  });
  const plain = S.entries.filter((e) => e.review === "open" && !X().requiresPhotoReview(e) && !isEdited(e));
  const focus = narrow() && !S.listMode;
  const idx = S.sel >= 0 ? S.sel : 0;
  $("#view-review").classList.toggle("focus-mode", focus);
  $("#ledger").innerHTML = `
    <div class="ledger-head">
      <h1 id="h-review">${esc(T("rev_title"))}</h1>
      <div class="filters" role="group" aria-label="${esc(T("filter_label"))}">
        ${["all", "open", "corrected", "confirmed"].map((f) => `<button type="button" data-filter="${f}" data-fk="filter-${f}" aria-pressed="${S.filter === f}">${esc(T("f_" + f))} <span class="n">${counts[f]}</span></button>`).join("")}
        ${narrow() ? `<button type="button" data-act="list" data-fk="listmode" aria-pressed="${S.listMode}">${esc(T("list"))}</button>` : ""}
        ${S.photo ? `<button type="button" class="btn-photo" data-act="photo-open" data-fk="photo-open">${ic("image", "ic ic-s")}${esc(T("full_photo"))}</button>` : ""}
      </div>
    </div>
    ${S.notes ? `<p class="model-line ledger-note" role="note">${ic("info", "ic ic-s")}<span><strong>${esc(T("model_note"))}:</strong> ${esc(S.demoFlow ? T("note_row4") : S.notes)} ${S.demoFlow ? `<span class="muted">· ${esc(T("model_meta", { model: S.model, s: S.seconds }))}</span>` : ""}</span></p>` : ""}
        <ol class="entries" id="entries" aria-labelledby="h-review">${list}</ol>
    ${X().emptyNote ? X().emptyNote() : ""}
    <div class="ledger-foot">
      ${focus && S.entries.length ? `<div class="mobile-nav"><button type="button" class="btn" data-act="prev" data-fk="m-prev" ${idx <= 0 ? "disabled" : ""}>${ic("prev")}<span class="sr-only">${esc(T("prev"))}</span></button>
        <span class="pos">${esc(T("entry_of", { i: idx + 1, n: S.entries.length }))}</span>
        <button type="button" class="btn" data-act="next" data-fk="m-next" ${idx >= S.entries.length - 1 ? "disabled" : ""}>${ic("next")}<span class="sr-only">${esc(T("next"))}</span></button></div>` : ""}
      ${plain.length ? `<button type="button" class="btn btn-bulk" data-act="bulk" data-fk="bulk" aria-describedby="bulk-note">${ic("confirm", "ic ic-s")}${esc(T("bulk_confirm", { n: plain.length }))}</button><span class="bulk-note" id="bulk-note">${esc(T("bulk_note"))}</span>` : ""}
      <button type="button" class="btn btn-ghost btn-add" data-act="add" data-fk="add">${ic("add", "ic ic-s")}${esc(T("add_entry"))}</button>
      <button type="button" class="btn btn-primary btn-next" data-act="to-facts" data-fk="to-facts">${esc(X().backToIntakeLabel?.() || T("next_facts"))}${ic("next-action", "ic ic-s")}</button>
    </div>`;
  if (optionsRow) { const detail = $(`[data-options-row="${CSS.escape(optionsRow)}"]`); if (detail) detail.open = true; }
  if (fk) { const el = $(`[data-fk="${CSS.escape(fk)}"]`); if (el) el.focus({ preventScroll: true }); }
}
function renderReview() { renderStageChrome(); renderOverlay(); renderLedger(); }
function select(i, { zoom = true, focus = false, scroll = true } = {}) {
  if (i < 0 || i >= S.entries.length) return;
  S.sel = i;
  const page = S.entries[i].bookletPage;
  if (page != null) X().selectBookletPage(page);
  renderReview();
  if (zoom) zoomToEntry(S.entries[i]);
  const li = $(`.entry.is-sel`); if (li && scroll) li.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (focus) $(`.entry.is-sel .entry-main`)?.focus({ preventScroll: true });
}
function nextOpenAfter(i) { for (let k = 1; k <= S.entries.length; k++) { const j = (i + k) % S.entries.length; if (S.entries[j].review === "open") return j; } return -1; }
function confirmEntry(i) {
  const e = S.entries[i]; if (!e || e.review !== "open" || e._dateErr || !e.date || !e.antigens.length) return;
  e.review = "confirmed"; S.justStamped = e.row; setTimeout(() => { S.justStamped = null; }, 700); const n = openEntries().length;
  announce(n ? T("live_confirmed", { row: e.row, n }) : T("live_all"));
  X().toast?.(T("toast_confirmed", { row: e.row }), () => { e.review = "open"; select(i, { focus: true }); renderChrome(); });
  const j = nextOpenAfter(i); if (j >= 0) select(j, { focus: true }); else { renderReview(); $(`[data-fk="to-facts"]`)?.focus(); }
  renderChrome();
}

// ---------------- 3 · facts ----------------
function renderFacts() {
  const v = $("#view-facts"); const age = ageOn(S.person.birth, S.person.ref); const open = openEntries().length;
  const why = [!S.person.birth ? T("need_birth") : "", open ? T("need_review", { n: open }) : ""].filter(Boolean).join(" ");
  const ageNote = S.person.birth ? "" : "";
  const excluded = S.entries.filter((e) => e.review === "excluded").length;
  v.innerHTML = `<div class="page">
    <div class="page-h"><div><h1 id="h-facts">${esc(T("facts_title"))}</h1><p>${esc(T("facts_hint"))}</p></div>
      <button class="btn btn-sim" data-act="fill-sample">${esc(T("fill_sample"))}</button></div>
    <div class="facts-grid">
      <div>
        <div class="card">
          <h2>${ic("person", "ic ic-s")} ${esc(T("facts_title"))}</h2>
          <div class="person">
            <div class="field"><label for="p-birth">${esc(T("birth"))}</label><input type="text" inputmode="numeric" class="input data" id="p-birth" data-p="birth" value="${esc(S.person.birth ? fmtDate(S.person.birth, "day") : "")}" placeholder="${esc(T("birth_ph"))}" required aria-describedby="p-age">
              <span class="hint" id="p-age">${age != null ? esc(T("age", { age })) : ""}</span></div>
            <div class="field pharmacy-context-field"><label for="p-canton">${esc(T("canton"))}</label><select class="input" id="p-canton" data-p="canton"><option value="">–</option>${CANTONS.map((c) => `<option value="${c}" ${S.person.canton === c ? "selected" : ""}>${c} · ${esc(CANTON_NAMES[c])}</option>`).join("")}</select>
              ${S.person.canton ? `<div class="canton-card">${cantonBadge(S.person.canton, true)}</div>` : ""}</div>
            <div class="field"><label for="p-ref">${esc(T("ref_date"))}</label><input type="date" class="input data" id="p-ref" data-p="ref" value="${esc(S.person.ref)}"></div>
          </div>
          <div class="map-picker" data-picker hidden>${swissMap(S.person.canton, "picker")}</div>
        </div>
        ${X().safetyCard ? X().safetyCard() : ""}
        <div class="card">
          <h2>${esc(T("questions"))}</h2>
          <ul class="q-list">${SC.facts.map((f) => `<li class="q"><fieldset><legend>${esc(T("q_" + f.key))}</legend>
            <span class="affects">${esc(T("affects"))}: ${esc(f.affects.map((a) => TT("v", a)).join(", "))}</span>
            <span class="tri">${[["yes", true], ["no", false], ["unknown", null]].map(([l, val]) => `<label><input type="radio" name="fact-${f.key}" value="${val}" data-fact="${f.key}" ${S.facts[f.key] === val ? "checked" : ""}><span>${esc(T(l))}</span></label>`).join("")}</span></fieldset></li>`).join("")}</ul>
        </div>
      </div>
      <aside class="card" aria-labelledby="sum-h">
        <h2 id="sum-h">${esc(T("confirmed_entries"))}</h2>
        <ul class="summary-list">${S.entries.map((e) => { const st = entryState(e); return `<li class="${st === "excluded" ? "exc" : ""}">${ic(stIcon[st])}<span>${esc(e.product_name || e.raw_text || T("not_recognised"))} <span class="muted">· ${esc(T("row"))} ${e.row}</span>${isEdited(e) ? ` <span class="chip st-corrected">${esc(T("st_corrected"))}</span>` : ""}</span><span class="d">${esc(fmtDate(e.date, e.date_precision) || "–")}</span></li>`; }).join("")}</ul>
        ${excluded ? `<p class="muted" style="margin-top:8px;font-size:13.5px">${esc(T("excluded_n", { n: excluded }))}</p>` : ""}
        <div style="margin-top:14px"><a class="btn" href="#review">${ic("edit", "ic ic-s")}${esc(T("edit_review"))}</a></div>
      </aside>
    </div>
    <div class="cta-row"><button class="btn btn-primary btn-l" data-act="calc" ${why ? `aria-disabled="true" aria-describedby="calc-why"` : ""}>${esc(T("calc"))}${ic("next-action")}</button>${why ? `<span class="why" id="calc-why">${esc(why)}</span>` : ""}</div>
  </div>`;
  X().factsExtras?.(v);
}

// ---------------- 4 · results ----------------
function axisHtml(icn, label, value, cls = "") { return `<div class="axis ${cls}"><div class="ax-h">${ic(icn, "ic ic-s")}${esc(label)}</div><div class="ax-v">${value}</div></div>`; }
function timelineHtml(it) {
  const doses = it.inputs.map((r) => S.entries.find((e) => e.row === r)).filter(Boolean);
  const yr = (iso) => { const [y, m, d] = iso.split("-").map(Number); return y + (m - 1) / 12 + (d - 1) / 365; };
  const ref = yr(S.results.ref), nd = it.next_due ? yr(it.next_due) : null;
  const xs = [...doses.map((e) => yr(e.date)), ref, ...(nd ? [nd] : [])];
  const y0 = Math.floor(Math.min(...xs)) - 1, y1 = Math.ceil(Math.max(...xs)) + 1, W = 560, H = 92, pad = 18;
  const X = (v) => pad + ((v - y0) / (y1 - y0)) * (W - 2 * pad);
  const step = y1 - y0 > 12 ? 4 : y1 - y0 > 6 ? 2 : 1;
  let ticks = ""; for (let y = Math.ceil(y0); y <= y1; y += step) ticks += `<line x1="${X(y)}" x2="${X(y)}" y1="46" y2="52" stroke="var(--br-color-line-strong)"/><text x="${X(y)}" y="68" text-anchor="middle" class="tl-t">${y}</text>`;
  let lastX = -99, up = false;
  const dots = doses.map((e) => { const x = X(yr(e.date)); up = x - lastX < 22 ? !up : false; lastX = x;
    return `<g><circle cx="${x}" cy="40" r="7" fill="${e.date_precision === "day" ? "var(--br-color-ink)" : "var(--br-color-surface)"}" stroke="var(--br-color-ink)" stroke-width="2" ${e.date_precision === "day" ? "" : 'stroke-dasharray="3 2"'}/><text x="${x + (up ? 12 : 0)}" y="${up ? 12 : 24}" text-anchor="middle" class="tl-l">${e.row}</text></g>`; }).join("");
  const refM = `<line x1="${X(ref)}" x2="${X(ref)}" y1="24" y2="52" stroke="var(--br-color-brand-teal-ink)" stroke-width="2"/><text x="${X(ref)}" y="86" text-anchor="middle" class="tl-r">${esc(T("today"))}</text>`;
  const ndM = nd ? `<rect x="${X(nd) - 7}" y="33" width="14" height="14" rx="3" transform="rotate(45 ${X(nd)} 40)" fill="var(--br-state-sim-bg)" stroke="var(--br-state-sim-edge)" stroke-width="2" stroke-dasharray="3 2"/>` : "";
  const label = `${T("timeline")}: ${doses.map((e) => `${T("row")} ${e.row} ${fmtDate(e.date, e.date_precision)}`).join(", ") || T("none_found")}`;
  return `<figure class="timeline"><figcaption>${esc(T("timeline"))}${nd ? ` <span class="tl-key"><i></i>${esc(T("next_due"))} · ${esc(T("example_value"))}</span>` : ""}</figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><line x1="${pad}" x2="${W - pad}" y1="40" y2="40" stroke="var(--br-color-line-strong)" stroke-width="2"/>${ticks}${refM}${ndM}${dots}</svg></figure>`;
}
function detailHtml(it) {
  const stale = isStale(it);
  const rows = it.inputs.length ? it.inputs.map((r) => `<button type="button" class="row-chip" data-goto="${r}">${esc(T("to_row", { row: r }))}${ic("next-action", "ic ic-s")}</button>`).join(" ") : `<span class="muted">${esc(T("none_found"))}</span>`;
  const factsTxt = it.factKeys.length ? it.factKeys.map((k) => `${T("q_" + k).replace(/\?$/, "").replace(/ \?$/, "")}: ${S.facts[k] === null ? T("unknown") : S.facts[k] ? T("yes") : T("no")}`).join(" · ") : T("calc_none");
  const nextTxt = it.status === "info_missing" ? (it.follow_up_text ? T(it.follow_up_text) : it.follow.map((k) => T("q_" + k)).join(" ")) : T("act_" + it.status);
  return `<div class="detail" id="res-detail" tabindex="-1" aria-labelledby="det-h">
    <h2 id="det-h">${esc(TT("v", it.vaccine))}</h2>
    ${stale ? `<p class="stale-line">${ic("warning", "ic ic-s")}<strong>${esc(T("stale"))}</strong> · ${esc(T("stale_one"))}</p>` : ""}
    <div class="axes">
      ${axisHtml("clinical", T("axis_clinical"), `<span class="chip s-${it.status}">${ic(it.status === "info_missing" ? "state-unknown" : it.status === "up_to_date" ? "state-confirmed" : it.status === "not_indicated" ? "info" : "next-action", "ic")}${esc(TT("s", it.status))}</span> <span class="sim-tag">${esc(T("demo"))}</span>`)}
    </div>
    <p class="pending-axes">${ic("canton", "ic ic-s")}${ic("coverage", "ic ic-s")}<span>${esc(T("axes_pending"))}</span></p>
    <dl class="kv">
      <dt>${esc(T("next_step"))}</dt><dd><strong>${esc(nextTxt)}</strong></dd>
      ${it.next_due ? `<dt>${esc(T("next_due"))}</dt><dd><span class="ex-val">${esc(fmtDate(it.next_due, "day"))}</span> <span class="sim-tag">${esc(T("example_value"))}</span></dd>` : ""}
      ${it.follow.length && it.status !== "info_missing" ? `<dt>${esc(T("act_info_missing"))}</dt><dd>${esc(it.follow.map((k) => T("q_" + k)).join(" "))}</dd>` : ""}
      <dt>${esc(T("basis"))}</dt><dd>${rows}</dd>
    </dl>
    ${timelineHtml(it)}
    <details class="disc"><summary>${ic("calculation")}${esc(T("show_calc"))}${ic("disclosure", "ic chev")}</summary>
      <ol class="calc">
        <li>${esc(T("calc_inputs", { rows: it.inputs.length ? it.inputs.map((r) => { const e = S.entries.find((x) => x.row === r); return `${T("row")} ${r} (${fmtDate(e.date, e.date_precision)})`; }).join(", ") : T("calc_none") }))}</li>
        <li>${esc(T("calc_age", { age: S.results.age }))}</li>
        <li>${esc(T("calc_facts", { facts: factsTxt }))}</li>
        <li>${esc(T("calc_rule"))} <span class="sim-tag">${esc(T("sim"))}</span></li>
        <li>${esc(T("calc_result", { status: TT("s", it.status) }))}</li>
      </ol></details>
    <details class="disc"><summary>${ic("sources")}${esc(T("sources"))} (${it.citations.length})${ic("disclosure", "ic chev")}</summary>
      ${it.citations.map((c) => `<div class="cite"><span class="sim-tag">${esc(T("src_example"))}</span>
        <blockquote lang="${S.lang}">«${esc(T("src_placeholder"))}»</blockquote>
        <div class="src-meta">${esc(T("src_meta"))} · <span class="data" style="font-size:12.5px">citation_id: ${esc(c)}</span></div>
        <div class="src-meta" style="color:var(--br-state-pending-fg)">${ic("warning", "ic ic-s")} ${esc(T("src_unverified"))}</div></div>`).join("")}
    </details>
  </div>`;
}
function renderResults() {
  const v = $("#view-results"); if (!S.results) { v.innerHTML = ""; return; }
  if (X().renderResults) return X().renderResults(v);
  const R = S.results, items = R.items;
  const a = items.filter((i) => ["booster_due", "catch_up"].includes(i.status)).length, m = items.filter((i) => i.status === "info_missing").length, o = items.length - a - m;
  const staleN = items.filter(isStale).length; const sel = items.find((i) => i.vaccine === S.resSel) || items[0];
  const nar = matchMedia("(max-width: 1099px)").matches;
  v.innerHTML = `<div class="page">
    <div class="page-h res-head"><div><p class="booklet-kicker">${esc(T("booklet_head"))}</p><h1 id="h-results">${esc(T("res_title"))}</h1>
      <p class="res-meta">${R.canton ? cantonBadge(R.canton) : ""}<span>${esc(T("res_for", { age: R.age, canton: R.canton || "–", date: fmtDate(R.ref, "day") }))}</span><strong>${esc(T("res_summary", { a, m, o }))}</strong></p></div></div>
    <div class="alert alert-sim" role="note" style="margin-top:0">${ic("info")}<div><h3>${esc(T("demo"))}</h3><p>${esc(T("res_demo"))}</p></div><button type="button" class="btn" style="margin-left:auto;align-self:center" data-act="ask-open">${ic("ask", "ic ic-s")}${esc(T("as_open"))}</button></div>
    ${staleN ? `<div class="alert alert-pending" role="status">${ic("warning")}<div><h3>${esc(T("stale"))}</h3><p>${esc(staleN === 1 ? T("stale_banner_1") : T("stale_banner", { n: staleN }))}</p><div class="alert-actions"><button class="btn btn-primary" data-act="recalc">${ic("recalculate", "ic ic-s")}${esc(T("recalc"))}</button></div></div></div>` : ""}
    <div class="res-grid">
      <ul class="res-list" aria-label="${esc(T("res_title"))}">${items.map((it) => { const st = isStale(it); const isSel = it.vaccine === sel.vaccine;
        const next = it.status === "info_missing" ? (it.follow_up_text ? T(it.follow_up_text) : it.follow.map((k) => T("q_" + k)).join(" ")) : T("act_" + it.status);
        return `<li class="res-item ${isSel ? "is-sel" : ""}"><button type="button" class="res-btn" data-res="${it.vaccine}" aria-expanded="${isSel}" aria-controls="res-detail">
          <span class="res-name">${esc(TT("v", it.vaccine))}</span>
          <span class="chip s-${it.status}">${ic(it.status === "info_missing" ? "state-unknown" : it.status === "up_to_date" ? "state-confirmed" : it.status === "not_indicated" ? "info" : "next-action", "ic")}${esc(TT("s", it.status))}</span>
          <span class="res-next">${esc(next)}${st ? `<span class="stale-tag">${ic("warning", "ic ic-s")}${esc(T("stale"))}</span>` : ""}</span></button>
          ${nar && isSel ? detailHtml(it) : ""}</li>`; }).join("")}</ul>
      ${nar ? "" : detailHtml(sel)}
    </div>
  </div>`;
}

// ---------------- assistant (grounded on the session's result; prototype answers are templates) ----------------
function missingFacts() {
  const results = S.assessmentDirty ? null : S.results;
  const requested = S.requestedVaccines || [];
  return SC.facts.filter((fact) =>
    S.facts[fact.key] === null &&
    (!requested.length || fact.affects.some((vaccine) => requested.includes(vaccine))) &&
    (!results || results.items.some((item) => item.follow.includes(fact.key) || item.factKeys.includes(fact.key))));
}
function triHtml(k, scope) {
  return `<span class="tri" role="radiogroup" aria-label="${esc(T("q_" + k))}">${[["yes", true], ["no", false], ["unknown", null]].map(([l, v]) =>
    `<label><input type="radio" name="${scope}-${k}" value="${v}" data-chatfact="${k}" ${S.facts[k] === v ? "checked" : ""}><span>${esc(T(l))}</span></label>`).join("")}</span>`;
}
function botHtml(m) {
  const R = S.assessmentDirty ? null : S.results;
  const connected = R && X().tree?.chat(m.kind, m.vaccine);
  if (connected) return connected;
  switch (m.kind) {
    case "brand": return X().brandComparison(m.vaccine, m.id);
    case "hello": return `<p>${esc(T("as_hello"))}</p>`;
    case "unknown": return `<p>${esc(T("as_a_unknown"))}</p>`;
    case "api":
      if (m.status === "loading") return `<p class="muted" aria-busy="true">${esc(T("llm_wait"))}</p>`;
      if (m.status === "off" || !X().officialAnswerHtml) return `<p class="ev-src llm-off">${esc(T("llm_off"))}</p>`;
      return X().officialAnswerHtml(m.data, { deepButton: false });
    case "need_results": return `<p>${esc(T("as_need_results"))}</p>`;
    case "answered": return `<p>${esc(T("as_answered", { q: T("q_" + m.fact), a: T(m.val === null ? "unknown" : m.val ? "yes" : "no") }))}</p>`;
    case "missing": {
      const mf = missingFacts();
      if (!mf.length) return `<p>${esc(T("as_a_missing_none"))}</p>`;
      return `<p>${esc(T("as_a_missing"))}</p><ul>${mf.map((f) => `<li class="fact-q"><span>${esc(T("q_" + f.key))} <span class="muted">· ${esc(f.affects.map((a) => TT("v", a)).join(", "))}</span></span>${triHtml(f.key, "c" + m.id)}</li>`).join("")}</ul>`;
    }
    case "why": {
      const it = R?.items.find((i) => i.vaccine === m.vaccine); if (!it) return `<p>${esc(T("as_need_results"))}</p>`;
      const next = it.status === "info_missing" ? (it.follow_up_text ? T(it.follow_up_text) : it.follow.map((k) => T("q_" + k)).join(" ")) : T("act_" + it.status);
      return `<p><strong>${esc(T("as_a_why", { vaccine: TT("v", it.vaccine), status: TT("s", it.status) }))}</strong></p><p>${esc(T("next_step"))}: ${esc(next)}</p>
        <p>${esc(T("as_a_why_basis"))}:</p><div class="chips">${it.inputs.length ? it.inputs.map((r) => `<button type="button" class="row-chip" data-goto="${r}">${esc(T("to_row", { row: r }))}</button>`).join("") : `<span class="muted">${esc(T("none_found"))}</span>`}</div>
        <p class="demo-line"><span class="sim-tag">${esc(T("src_example"))}</span> <span class="data" style="font-size:12.5px">${esc(it.citations.join(", "))}</span></p>`;
    }
    case "rows": {
      const used = S.entries.filter((e) => e.review === "confirmed" && e.date), skip = S.entries.filter((e) => !(e.review === "confirmed" && e.date));
      return `<p>${esc(T("as_a_rows"))}</p><div class="chips">${used.map((e) => `<button type="button" class="row-chip" data-goto="${e.row}">${e.row} · ${esc(e.product_name || "–")} · ${esc(fmtDate(e.date, e.date_precision))}</button>`).join("")}</div>
        ${skip.length ? `<p>${esc(T("as_a_rows_skip"))}</p><div class="chips">${skip.map((e) => `<button type="button" class="row-chip" data-goto="${e.row}">${e.row} · ${esc(e.product_name || T("not_recognised"))} · ${esc(stLabel(entryState(e)))}</button>`).join("")}</div>` : ""}`;
    }
    case "patient": {
      if (!R) return `<p>${esc(T("as_need_results"))}</p>`;
      const list = R.items.map((it) => `${TT("v", it.vaccine)} – ${TT("s", it.status).toLowerCase()}`).join("; ");
      return `<p>${esc(T("as_a_patient_intro"))}</p><blockquote style="margin:8px 0 0;padding:10px 12px;background:var(--br-color-surface);border-radius:10px">${esc(T("as_a_patient", { list }))}</blockquote><p class="demo-line"><span class="sim-tag">${esc(T("demo"))}</span></p>`;
    }
  }
  return "";
}
function userText(m) {
  if (m.text) return m.text;
  if (m.q === "brand") return X().compareCaption();
  if (m.q === "why") return T("as_q_why", { vaccine: TT("v", m.vaccine) });
  return T({ missing: "as_q_missing", rows: "as_q_rows", patient: "as_q_patient" }[m.q]);
}
function renderAssistant() {
  const a = $("#assistant"); a.hidden = !S.asOpen; document.body.classList.toggle("as-open", S.asOpen);
  if (!S.asOpen) return;
  $$("#assistant [data-t]").forEach((el) => (el.textContent = T(el.dataset.t)));
  $("#as-input").placeholder = T("as_ph");
  $("#as-log").innerHTML = S.chat.map((m, i) => `<li class="msg ${m.role}">${m.role === "user" ? esc(userText(m)) : botHtml({ ...m, id: i })}</li>`).join("");
  const results = S.assessmentDirty ? null : S.results;
  const why = results ? (S.resSel || results.items[0]?.vaccine) : null;
  const sugg = [["brand"], ["missing"], ...(why ? [["why", why]] : []), ["rows"], ...(results ? [["patient"]] : [])];
  $("#as-sugg").innerHTML = sugg.map(([q, v]) => `<button type="button" data-ask="${q}" ${v ? `data-vaccine="${v}"` : ""}>${esc(userText({ q, vaccine: v }))}</button>`).join("");
  $("#as-sugg").setAttribute("aria-label", T("as_title"));
  const log = $("#as-log"); log.scrollTop = log.scrollHeight;
}
function ask(q, vaccine, text) {
  S.chat.push(text ? { role: "user", text } : { role: "user", q, vaccine });
  if ((q === "why" || q === "patient") && (!S.results || S.assessmentDirty)) S.chat.push({ role: "bot", kind: "need_results" });
  else S.chat.push({ role: "bot", kind: q, vaccine });
  renderAssistant();
  window.VV_MOTION?.enter($("#as-log").lastElementChild, "message");
}
function intent(txt) {
  const t = txt.toLowerCase();
  const vac = [["influenza", /grip|influ|flu/], ["covid19", /covid/], ["tbe", /fsme|tbe|zeck|tique|zecc/], ["zoster", /zoster|zona|gürtel|shingle/], ["pneumococcal", /pneumo/], ["dt", /tetan|diphth|diphté|difter|pertuss|coquel/]].find(([, r]) => r.test(t));
  const brand = X().brandGroup(txt);
  if (brand || /brand|marke|marque|marchio|marca|compar|unterschied|différen|differen|mejor marca|best vaccine|which vaccine/.test(t))
    return ["brand", brand || vac?.[0]];
  if (/fehl|manque|manc|missing/.test(t)) return ["missing"];
  if (/person|patient|pazient|erklär|expliq|spieg|explain/.test(t)) return ["patient"];
  if (vac) return ["why", vac[0]];
  if (/eintr|zeile|entrée|ligne|voci|riga|entr|row/.test(t)) return ["rows"];
  return ["unknown"];
}
// General questions (may the pharmacy, who pays, together, side effects, a canton or an age named) and
// anything the consultation intents do not cover go to POST /api/ask: rules first, then the local model.
const GENERAL_Q = /darf|d[uü]rfen|erlaubt|puis|peut|autoris|posso|pu[oò]|\bmay\b|\bcan\b|allowed|zahlt|bezahlt|kosten|okp|lamal|kvg|rembours|pris en charge|paga|cover|pays|zusammen|gleichzeitig|ensemble|m[eê]me jour|insieme|together|nebenwirk|effets? (?:secondaires|ind[eé]sirables)|effetti|side effect|empfohlen|recommand|raccomand|recommended|schwanger|enceinte|incinta|pregnan|abstand|intervalle|intervallo|interval/i;
function askApi(text, canton) {
  const msg = { role: "bot", kind: "api", status: "loading", data: null };
  S.chat.push({ role: "user", text }, msg);
  renderAssistant();
  window.VV_MOTION?.enter($("#as-log").lastElementChild, "message");
  fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: text.slice(0, 1000), canton: canton || null }) })
    .then((r) => (r.ok ? r.json() : { unavailable: true }))
    .then((d) => { msg.status = d.unavailable ? "off" : "done"; msg.data = d; })
    .catch(() => { msg.status = "off"; })
    .finally(() => { if (S.chat.includes(msg)) { renderAssistant(); announce(T("llm_h")); } });
}
function openAssistant(open = !S.asOpen) {
  S.asOpen = open; renderChrome(); renderAssistant();
  if (open) $("#as-input").focus(); else $("#btn-ask").focus();
}
$("#btn-ask").addEventListener("click", () => openAssistant());
$("#as-close").addEventListener("click", () => openAssistant(false));
$("#as-sugg").addEventListener("click", (ev) => { const b = ev.target.closest("[data-ask]"); if (b) { ask(b.dataset.ask, b.dataset.vaccine); $("#as-input").focus(); } });
$("#as-form").addEventListener("submit", (ev) => {
  ev.preventDefault(); const v = $("#as-input").value.trim(); if (!v) return; $("#as-input").value = "";
  const [q, vaccine] = intent(v);
  const p = X().parseQuestion?.(v) || {};
  if (q === "unknown" || GENERAL_Q.test(v) || p.canton || p.age != null) askApi(v, p.canton || S.pharmacyCanton);
  else ask(q, vaccine, v);
});
$("#assistant").addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.dataset.brandMessage !== undefined) {
    const message = S.chat[Number(t.dataset.brandMessage)];
    if (message?.kind === "brand") {
      message.vaccine = t.value;
      renderAssistant();
      $("[data-brand-message='" + t.dataset.brandMessage + "']")?.focus();
    }
    return;
  }
  if (!t.dataset.chatfact) return;
  const k = t.dataset.chatfact, val = JSON.parse(t.value); S.facts[k] = val;
  X().invalidateAssessment?.();
  S.chat.push({ role: "bot", kind: "answered", fact: k, val }); renderAssistant();
  if (S.view === "facts") renderFacts();
  if (S.view === "results") renderResults();
  const homeAnswer = $(`[data-home-fact="${CSS.escape(k)}"]`);
  if (homeAnswer) homeAnswer.value = t.value;
  $("#as-input").focus();
  announce(T("as_answered", { q: T("q_" + k), a: T(val === null ? "unknown" : val ? "yes" : "no") }));
});
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && S.asOpen && !$("dialog[open]") && ev.target.closest("#assistant, #btn-ask")) openAssistant(false); });

// ---------------- view switching ----------------
function setView(view, { push = true, focus = true } = {}) {
  if (view === "review" && !S.entries.length) view = "photo";
  if (view === "facts" && !S.entries.length && !S.manualIntake) view = "photo";
  if (view === "results" && !S.results) view = S.entries.length ? "facts" : "photo";
  if (!VIEWS.includes(view)) view = "photo";
  const changing = S.view !== view;
  if (changing) {
    S.asOpen = false;
    X().closeBookletCamera?.();
  }
  S.view = view; document.body.className = "v-" + view + (document.documentElement.classList.contains("presenter") ? " presenter" : "");
  VIEWS.forEach((v) => { const el = $(`#view-${v}`); if (el) el.hidden = v !== view; });
  if (push && location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
  render();
  if (changing) {
    $("#main").scrollTop = 0;
    window.VV_MOTION?.enter($(`#view-${view}`), view === "review" ? "review" : "view");
  }
  if (view === "review") requestAnimationFrame(() => { if (S.view !== "review") return; fit(false); if (S.sel >= 0) zoomToEntry(S.entries[S.sel], false); });
  if (focus) requestAnimationFrame(() => { if (S.view === view) $(`#h-${view}`)?.focus({ preventScroll: true }); });
}
function render() {
  renderChrome(); renderAssistant();
  if (S.view === "photo") renderPhoto();
  if (S.view === "review") renderReview();
  if (S.view === "facts") renderFacts();
  if (S.view === "results") renderResults();
  if (["ask", "learning", "analytics", "pharmacy", "ops", "quality"].includes(S.view)) X()[S.view]?.($(`#view-${S.view}`));
  $$("h1[id^=h-]").forEach((h) => h.setAttribute("tabindex", "-1"));
}

// ---------------- actions ----------------
function loadSample() { S.photo = "assets/booklet-demo.jpg"; S.photoName = "booklet-demo.jpg"; S.ownPhoto = false; S.phase = "loaded"; S.pages = [{ url: S.photo, name: S.photoName, demo: true }]; S.page = 0; }
function loadEntries() {
  const x = clone(SC.extract);
  S.entries = x.entries.map((e) => ({ ...e, review: "open" }));
  S.original = Object.fromEntries(x.entries.map((e) => [e.row, clone(e)]));
  S.notes = x.unreadable_notes; S.model = x.model; S.seconds = x.seconds; S.sel = S.entries.findIndex((e) => e.flags.length); S.phase = "done";
}
function startReading(hold = false) {
  if (S.svcOff) { S.phase = "offline"; renderPhoto(); $(".alert")?.focus?.(); return; }
  S.phase = "reading"; S.readT0 = Date.now(); S.holdReading = hold; renderPhoto();
  clearInterval(S.readTimer);
  S.readTimer = setInterval(() => {
    const el = $("#elapsed"); if (el) el.textContent = T("reading_elapsed", { s: Math.floor((Date.now() - S.readT0) / 1000) });
    if (!S.holdReading && Date.now() - S.readT0 > 3200) { clearInterval(S.readTimer); loadEntries(); setView("review"); announce(T("rev_title")); }
  }, 250);
}
function resetAll() {
  $("#as-input").value = "";
  $("#as-log").replaceChildren();
  clearInterval(S.readTimer);
  X().cancelBookletWork?.();
  S.photoMessage = ""; S.photoDetail = "";
  S.scannerConnection = "";
  S.pages.forEach(p => { if (p.url?.startsWith("blob:")) URL.revokeObjectURL(p.url); });
  Object.assign(S, { view: "photo", phase: "empty", photo: null, photoName: "", ownPhoto: false, entries: [], original: {}, sel: -1, filter: "all", results: null, resSel: null, notes: null, listMode: false });
  S.person = { birth: "", canton: S.pharmacyCanton, ref: REF_TODAY }; SC.facts.forEach((f) => (S.facts[f.key] = null));
  S.safety = { immuno: null, pregnant: null, postexp: null, basic_dt: null, wound: null }; S.pages = []; S.page = 0; S.whatIf = null;
  S.chat = [{ role: "bot", kind: "hello" }]; S.asOpen = false; $("#as-input").value = ""; X().resetQuestion?.(); X().stopQueueDemo?.();
  S.kioskReference = null; S.prescription = null; S.requestedVaccines = []; S.patientNotes = ""; S.notesReviewed = false; S.manualIntake = false; S.treeFacts = {}; X().tree?.reset(); S.demoFlow = false; S.extraSafety = { allergy: null, acute: null }; S.layersNow = null; S.assessmentDirty = false; X().resetIntake?.();
}
function storeManualDose({ product, date, dose, batch }) {
  const name = product.trim();
  const key = name.toLowerCase();
  const exact = Object.hasOwn(SC.dictionary, key) ? SC.dictionary[key] : Object.values(SC.dictionary).find(([value]) => value.toLowerCase() === key);
  if (!exact) return "product";
  const parsed = parseDateInput(date);
  if (!parsed.ok || parsed.iso > REF_TODAY) return "date";
  const row = Math.max(0, ...S.entries.map((entry) => entry.row)) + 1;
  const entry = {
    row, page_ref: null, raw_text: name, product_name: exact[0], antigens: [...exact[1]],
    date: parsed.iso, date_text: date.trim(), date_precision: parsed.prec,
    dose: dose.trim() || null, batch: batch.trim() || null, confidence: 1,
    field_confidence: {}, flags: [], bookletPage: null, review: "confirmed", _manual: true,
  };
  S.entries.push(entry);
  S.original[row] = clone(entry);
  S.manualIntake = true;
  S.demoFlow = false;
  S.sel = S.entries.length - 1;
  S.filter = "all";
  X().invalidateAssessment?.();
  return null;
}
function addEntry() {
  X().invalidateAssessment?.();
  const row = Math.max(0, ...S.entries.map((e) => e.row)) + 1;
  const e = { row, page_ref: null, raw_text: "", product_name: null, antigens: [], date: null, date_text: null, date_precision: null, dose: null, batch: null, confidence: 1, field_confidence: {}, flags: ["vaccine_not_recognised", "date_unreadable"], bookletPage: S.photo ? S.page : null, review: "open", _manual: true };
  S.entries.push(e); S.original[row] = clone(e); S.filter = "all"; select(S.entries.length - 1, { zoom: false }); renderChrome();
  $(`#f-vac-${row}`)?.focus();
}
function fillSample() { S.person.birth = SC.sample.birth_date; S.person.canton = S.pharmacyCanton; Object.keys(S.safety).forEach((k) => (S.safety[k] = false)); }

document.addEventListener("click", (ev) => {
  const mc = ev.target.closest("[data-picker] [data-c]");
  if (mc) { S.person.canton = mc.dataset.c; renderFacts(); announce(`${T("canton")}: ${CANTON_NAMES[mc.dataset.c]}`); return; }
  const pg = ev.target.closest("[data-page]");
  if (pg) {
    X().selectBookletPage(+pg.dataset.page);
    renderPhoto();
    $("[data-page='" + S.page + "']")?.focus();
    return;
  }
  const t = ev.target.closest("[data-act],[data-sel],[data-filter],[data-lang],[data-res],[data-goto]"); if (!t) return;
  if (t.dataset.lang) { S.lang = t.dataset.lang; render(); announce(T("app_title")); return; }
  if (t.dataset.sel !== undefined) { const i = +t.dataset.sel; if (i === S.sel && !narrow()) return; select(i, { focus: true }); return; }
  if (t.dataset.filter) { S.filter = t.dataset.filter; renderLedger(); return; }
  if (t.dataset.res) { S.resSel = t.dataset.res; renderResults(); $(`[data-res="${t.dataset.res}"]`)?.focus(); if (matchMedia("(max-width: 1099px)").matches) $(`.res-item.is-sel .detail`)?.scrollIntoView({ block: "nearest" }); return; }
  if (t.dataset.goto) { const i = S.entries.findIndex((e) => e.row === +t.dataset.goto); S.filter = "all"; setView("review", { focus: false }); requestAnimationFrame(() => { if (S.view === "review") select(i, { focus: true }); }); return; }
  const a = t.dataset.act, i = t.dataset.i != null ? +t.dataset.i : S.sel, e = S.entries[i];
  if (t.getAttribute("aria-disabled") === "true") {
    if (a === "to-facts") { const j = nextOpenAfter(-1); announce(T("still_open", { n: openEntries().length })); if (j >= 0) select(j, { focus: true }); }
    if (a === "calc") { announce($("#calc-why")?.textContent || ""); (!S.person.birth ? $("#p-birth") : null)?.focus(); }
    return;
  }
  switch (a) {
    case "sample": loadSample(); renderPhoto(); $('[data-act="read"]')?.focus(); break;
    case "retake": S.demoFlow = false; if (S.ownPhoto && S.photo) URL.revokeObjectURL(S.photo); S.photo = null; S.phase = "empty"; renderPhoto(); $(".drop input[data-file]")?.focus(); break;
    case "read": startReading(); break;
    case "cancel-read": clearInterval(S.readTimer); S.phase = "loaded"; renderPhoto(); $('[data-act="read"]')?.focus(); break;
    case "manual": if (!S.entries.length) { S.notes = null; S.model = null; } S.demoFlow = false; if (!S.entries.length) addEntry(); setView("review", { focus: false }); break;
    case "confirm": confirmEntry(i); break;
    case "reopen": X().invalidateAssessment?.(); e.review = "open"; renderReview(); renderChrome(); break;
    case "exclude": X().invalidateAssessment?.(); e.review = "excluded"; announce(T("live_excluded", { row: e.row })); X().toast?.(T("toast_excluded", { row: e.row }), () => { e.review = "open"; select(i, { focus: true }); renderChrome(); }); { const j = nextOpenAfter(i); j >= 0 ? select(j, { focus: true }) : renderReview(); } renderChrome(); break;
    case "include": X().invalidateAssessment?.(); e.review = "open"; renderReview(); renderChrome(); break;
    case "reset": X().invalidateAssessment?.(); Object.assign(e, clone(S.original[e.row]), { review: "open" }); delete e._dateText; delete e._dateErr; renderReview(); renderChrome(); $(`#f-date-${e.row}`)?.focus(); break;
    case "bulk": { const p = S.entries.filter((x) => x.review === "open" && !X().requiresPhotoReview(x) && !isEdited(x)); p.forEach((x) => (x.review = "confirmed")); announce(T("live_bulk", { n: p.length })); renderReview(); renderChrome(); break; }
    case "add": addEntry(); break;
    case "list": S.listMode = !S.listMode; renderLedger(); break;
    case "photo-open": $("#view-review").classList.add("photo-open"); requestAnimationFrame(() => { fit(false); zoomToEntry(S.entries[S.sel], false); $("#stage-close").focus(); }); break;
    case "photo-close": $("#view-review").classList.remove("photo-open"); $('[data-fk="photo-open"]')?.focus(); break;
    case "prev": select(Math.max(0, S.sel - 1), { focus: false }); $('[data-fk="m-prev"]')?.focus(); break;
    case "next": select(Math.min(S.entries.length - 1, S.sel + 1), { focus: false }); $('[data-fk="m-next"]')?.focus(); break;
    case "to-facts": setView("photo"); break;
    case "ask-open": openAssistant(true); break;
    case "fill-sample": fillSample(); renderFacts(); $("#p-birth")?.focus(); break;
    case "calc": computeResults(); setView("photo"); break;
    case "next-person": X().nextPerson?.(); break;
    case "recalc": computeResults(); renderResults(); renderChrome(); announce(T("recalc")); break;
    case "zoom-in": zoomAt(1.3); break;
    case "zoom-out": zoomAt(1 / 1.3); break;
    case "fit": fit(); break;
    case "rotate": S.vt.rot = (S.vt.rot + 90) % 360; fit(); break;
    case "regions": S.regionsOn = !S.regionsOn; renderOverlay(); $("#btn-regions").setAttribute("aria-pressed", String(S.regionsOn)); break;
  }
});

// entry fields
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.matches("[data-file]")) {
    const f = t.files[0]; if (!f) return;
    if (S.photo && S.ownPhoto) URL.revokeObjectURL(S.photo);
    S.demoFlow = false; S.entries = []; S.original = {}; S.results = null; S.layersNow = null; S.photo = URL.createObjectURL(f); S.photoName = f.name; S.ownPhoto = true; S.phase = "loaded"; S.pages = [{ url: S.photo, name: f.name }]; S.page = 0; renderPhoto(); return;
  }
  if (t.id === "review-page") {
    X().selectBookletPage(+t.value);
    renderStageChrome(); renderOverlay(); fit(false);
    $("#review-page")?.focus();
    return;
  }
  if (t.dataset.p) {
    let val = t.value;
    if (t.dataset.p === "birth") { const p = parseDateInput(val); val = p.ok && p.prec === "day" ? p.iso : ""; t.setAttribute("aria-invalid", String(!!t.value && !val)); if (t.value && !val) return; }
    S.person[t.dataset.p] = val; renderFacts(); $(`#p-${t.dataset.p}`)?.focus(); return;
  }
  if (t.dataset.safety) { S.safety[t.dataset.safety] = JSON.parse(t.value); return; }
  if (t.matches("[data-file-add]")) { const f = t.files[0]; if (!f) return; S.pages.push({ url: URL.createObjectURL(f), name: f.name }); renderPhoto(); return; }
  if (t.dataset.fact) { S.facts[t.dataset.fact] = JSON.parse(t.value); renderAssistant(); return; }
  if (t.name === "sc") { applyScenario(t.value); return; }
  if (t.name === "coords") { S.coords = t.value; if (S.view === "review") { renderReview(); fit(); } return; }
  if (t.id === "opt-transparency") { document.documentElement.dataset.transparency = t.checked ? "reduced" : "full"; return; }
  const k = t.dataset.k; if (!k) return; const i = +t.dataset.i, e = S.entries[i]; if (!e) return;
  if (k === "raw_text") {
    X().applyVaccineText(e, t.value, SC.dictionary);
  } else if (k === "date") {
    const p = parseDateInput(t.value);
    if (p.empty) { e._dateErr = false; delete e._dateText; e.date = null; e.date_precision = null; }
    else if (!p.ok) { e._dateErr = true; e._dateText = t.value; }
    else { e._dateErr = false; delete e._dateText; e.date = p.iso; e.date_precision = p.prec; e.flags = e.flags.filter((f) => !f.startsWith("date_")); if (p.prec !== "day") e.flags.push("date_precision_" + p.prec); }
  } else if (k === "prec") {
    if (t.value === "unknown") { e.date = null; e.date_precision = null; e._dateErr = false; delete e._dateText; }
    else if (e.date) { const [y, m, d] = e.date.split("-"); e.date = t.value === "year" ? `${y}-01-01` : t.value === "month" ? `${y}-${m}-01` : e.date; e.date_precision = t.value; }
    else e.date_precision = t.value;
  } else e[k] = t.value || null;
  if (e.review === "confirmed") e.review = "open";
  X().invalidateAssessment?.();
  if (isEdited(e)) announce(T("live_corrected", { row: e.row }));
  renderReview(); renderChrome();
});
// Enter in a date/vaccine field commits (change) without confirming; Enter on selected row confirms.
document.addEventListener("keydown", (ev) => {
  if (ev.defaultPrevented) return;
  const inField = ev.target.closest("input, select, textarea, [contenteditable]");
  if (ev.key === "Enter" && inField && ev.target.matches(".input.data[data-k]")) { ev.target.blur(); ev.target.focus(); return; }
  if (S.view !== "review" || inField || $("dialog[open]")) { if (ev.key === "?" && !inField && !$("dialog[open]")) openDialog("#dlg-kbd"); return; }
  const k = ev.key;
  if (k === "Escape" && $("#view-review").classList.contains("photo-open")) { $("#view-review").classList.remove("photo-open"); $('[data-fk="photo-open"]')?.focus(); return; }
  if (k === "ArrowDown" || k === "j") { ev.preventDefault(); select(Math.min(S.entries.length - 1, S.sel + 1), { focus: true }); }
  else if (k === "ArrowUp" || k === "k") { ev.preventDefault(); select(Math.max(0, S.sel - 1), { focus: true }); }
  else if (k === "Enter" && ev.target.matches(".entry.is-sel .entry-main")) { ev.preventDefault(); confirmEntry(S.sel); }
  else if (k === "e" && S.sel >= 0) { ev.preventDefault(); $(`#f-date-${S.entries[S.sel].row}`)?.focus(); }
  else if (k === "+" || k === "=") zoomAt(1.3);
  else if (k === "-") zoomAt(1 / 1.3);
  else if (k === "0") fit();
  else if (k === "?") openDialog("#dlg-kbd");
});

// stage pan / zoom / pick
(() => {
  let drag = null;
  const v = $("#viewport");
  v.addEventListener("pointerdown", (ev) => { drag = { x: ev.clientX, y: ev.clientY, ox: S.vt.x, oy: S.vt.y, moved: false, id: ev.pointerId, target: ev.target }; v.setPointerCapture(ev.pointerId); });
  v.addEventListener("pointermove", (ev) => {
    if (!drag) return; const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; v.classList.add("is-panning"); }
    if (drag.moved) { S.vt.x = drag.ox + dx; S.vt.y = drag.oy + dy; applyVT(false); }
  });
  v.addEventListener("pointerup", (ev) => {
    if (drag && !drag.moved) { const r = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".reg"); if (r) select(+r.dataset.i, { zoom: true }); }
    drag = null; v.classList.remove("is-panning");
  });
  v.addEventListener("wheel", (ev) => { ev.preventDefault(); const r = v.getBoundingClientRect(); zoomAt(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX - r.left, ev.clientY - r.top, false); }, { passive: false });
})();

// dialogs
let lastOpener = null;
function openDialog(sel) { lastOpener = document.activeElement; const d = $(sel); $$("dialog[open]").forEach((x) => x !== d && x.close()); d.showModal(); }
$$("dialog").forEach((d) => d.addEventListener("close", () => {
  if (d.id === "dlg-clear" && d.returnValue === "clear") { resetAll(); setView("photo"); announce(T("clear_session")); return; }
  lastOpener?.focus?.();
}));
$("#btn-menu").addEventListener("click", () => { $("#opt-transparency").checked = document.documentElement.dataset.transparency === "reduced"; openDialog("#dlg-menu"); });
$("#btn-proto-menu").addEventListener("click", () => openDialog("#dlg-proto"));
$("#btn-kbd").addEventListener("click", () => openDialog("#dlg-kbd"));
$("#btn-clear").addEventListener("click", () => { $("#dlg-clear").returnValue = ""; openDialog("#dlg-clear"); });

window.addEventListener("hashchange", () => setView(location.hash.slice(1) || "photo", { push: false }));
let wasNarrow = narrow(), wasTab = matchMedia("(max-width: 1099px)").matches;
window.addEventListener("resize", () => {
  const n = narrow(), tb = matchMedia("(max-width: 1099px)").matches;
  if (n !== wasNarrow || tb !== wasTab) { wasNarrow = n; wasTab = tb; render(); }
  if (S.view === "review") fit(false);
});

// ---------------- scenarios (prototype controls + URL params for screenshots) ----------------
function applyScenario(sc) {
  resetAll(); S.svcOff = false;
  if (sc === "empty") { setView("photo"); }
  if (sc === "reading") { loadSample(); setView("photo"); startReading(true); }
  if (sc === "partial") { S.demoFlow = true; loadSample(); loadEntries(); setView("review"); }
  if (sc === "error") { loadSample(); S.phase = "error"; setView("photo"); }
  if (sc === "offline") { S.svcOff = true; loadSample(); S.phase = "offline"; setView("photo"); }
}
function prepConfirmed() {
  const by = (r) => S.entries.find((e) => e.row === r);
  const z = by(8); z.date = "2025-07-02"; z.flags = z.flags.filter((f) => !f.startsWith("date_"));
  const ill = by(4); ill.review = "excluded";
  S.entries.forEach((e) => { if (e.review === "open") e.review = "confirmed"; });
}
window.__proto = { S };
window.VV = { S, SC, SIM, T, TT, esc, ic, $, $$, fmtDate, ageOn, render, renderChrome, setView, select, announce, openDialog, entryState, isEdited, stLabel, openEntries,
  computeResults, clone, storeManualDose, matchVaccine, fitReview: () => fit(false), addManualEntry: () => { S.manualIntake = true; addEntry(); setView("review"); }, CANTONS, CANTON_NAMES, cantonBadge, swissMap, resetAll, REF_TODAY, cropHtml, timelineHtml, renderFacts, renderPhoto, renderLedger, loadSample, loadEntries, fillSample, prepConfirmed: () => prepConfirmed(), applyScenario: (x) => applyScenario(x) };
X().init?.();
const P = new URLSearchParams(location.search);
if (["en", "de", "fr", "it"].includes(P.get("lang"))) S.lang = P.get("lang");
if (P.get("coords")) S.coords = P.get("coords");
if (P.get("tr")) document.documentElement.dataset.transparency = P.get("tr");
const sc = P.get("sc");
if (sc) {
  applyScenario(sc);
  if (P.get("prep") === "confirmed") prepConfirmed();
  if (P.get("prep") === "partial") { S.entries[0].review = "confirmed"; S.entries[1].review = "confirmed"; }
  if (P.get("edit") === "zoster") { const z = S.entries.find((e) => e.row === 8); z.date = "2025-07-02"; z.flags = []; }
  if (P.get("facts") === "sample") { fillSample(); S.facts.tick_exposure = true; S.facts.chronic_condition = false; S.facts.close_contact_risk = false; }
  if (P.get("immuno")) S.safety.immuno = true;
  if (CANTONS.includes(P.get("canton"))) S.person.canton = S.pharmacyCanton = P.get("canton");
  if (P.get("presenter")) document.documentElement.classList.add("presenter");
  if (P.get("results")) computeResults();
  if (P.get("stale")) { const e = S.entries.find((x) => x.row === 3); e.date = "2023-11-18"; }
  if (P.get("sel")) S.sel = S.entries.findIndex((e) => e.row === +P.get("sel"));
  if (P.get("res")) S.resSel = P.get("res");
  if (P.get("list")) S.listMode = true;
  $$('input[name="sc"]').forEach((r) => (r.checked = r.value === sc));
  $$('input[name="coords"]').forEach((r) => (r.checked = r.value === S.coords));
  setView(P.get("view") || S.view, { focus: false });
  if (P.get("q")) X().askPrefill?.(P.get("q"));
  if (P.get("patient")) X().openPatient?.(P.get("plang") || "fr");
  if (P.get("doc")) X().openHandoff?.(P.get("doc"));
  if (P.get("wi")) X().whatIfPrefill?.(P.get("wi"));
  if (S.view === "review" && S.sel >= 0) requestAnimationFrame(() => requestAnimationFrame(() => select(S.sel, { zoom: true, scroll: true })));
  if (P.get("dialog")) openDialog("#" + P.get("dialog"));
  if (P.get("ask")) { S.asOpen = true; P.get("ask").split(",").forEach((q) => ask(q, q === "why" ? (S.resSel || S.results?.items[0].vaccine) : undefined)); renderChrome(); }
} else {
  const h = location.hash.slice(1);
  const pv = P.get("view");
  render(); setView(VIEWS.includes(pv) ? pv : VIEWS.includes(h) ? h : "photo", { focus: false });
  if (P.get("q")) X().askPrefill?.(P.get("q"));
}

})();
