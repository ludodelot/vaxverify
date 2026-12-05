// Core extras: toast with undo, «Nächste Person», inactivity auto-clear, drag & drop, menu (demo cases, presenter mode, views).
(() => {
const VVX = (window.VVX = window.VVX || {});
let toastTimer = null, undoFn = null;
VVX.toast = (msg, undo, ms = 6000) => {
  const { T, esc } = window.VV; const t = document.getElementById("toast");
  undoFn = undo || null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button" class="toast-undo">${esc(T("undo"))}</button>` : ""}`;
  t.hidden = false; t.classList.remove("out"); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.add("out"); setTimeout(() => (t.hidden = true), 220); undoFn = null; }, ms);
};
document.addEventListener("click", (ev) => {
  if (ev.target.closest(".toast-undo") && undoFn) { const f = undoFn; undoFn = null; document.getElementById("toast").hidden = true; f(); }
});

// «Nächste Person»: clear now, allow undo for 6 s (data never leaves memory)
VVX.nextPerson = () => {
  const { S, resetAll, setView, T, announce } = window.VV;
  const keep = ["lang", "pharmacyCanton", "pharmacistOk", "coords", "regionsOn"];
  const snap = JSON.stringify(Object.fromEntries(Object.entries(S).filter(([k]) => !keep.includes(k) && typeof S[k] !== "function")));
  resetAll(); setView("photo"); announce(T("new_session"));
  VVX.toast(T("new_session"), () => { Object.assign(S, JSON.parse(snap)); setView(S.view); });
};

// inactivity auto-clear (default 10 min, warning 30 s before). ?idle=<seconds> for demos.
const idleSec = +new URLSearchParams(location.search).get("idle") || 600;
let idleT = null, warnT = null;
const armIdle = () => {
  clearTimeout(idleT); clearTimeout(warnT);
  const { S } = window.VV || {}; if (!S || (!S.entries.length && !S.photo && !S.patientNotes && !S.person.birth && !S.requestedVaccines?.length)) return;
  warnT = setTimeout(() => VVX.toast(window.VV.T("idle_warn", { s: Math.min(30, idleSec) }), null, Math.min(30, idleSec) * 1000), Math.max(0, idleSec - 30) * 1000);
  idleT = setTimeout(() => { window.VV.resetAll(); window.VV.setView("photo"); VVX.toast(window.VV.T("idle_cleared")); }, idleSec * 1000);
};
["pointerdown", "keydown", "wheel", "input", "change"].forEach((e) => document.addEventListener(e, armIdle, { passive: true }));

// drag & drop onto the photo step
document.addEventListener("dragover", (ev) => { if (window.VV?.S.view !== "photo") return; ev.preventDefault(); document.getElementById("drop")?.classList.add("is-over"); });
document.addEventListener("dragleave", (ev) => { if (!ev.relatedTarget) document.getElementById("drop")?.classList.remove("is-over"); });
document.addEventListener("drop", (ev) => {
  const { S } = window.VV; if (S.view !== "photo") return; ev.preventDefault();
  const files = [...(ev.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/")); if (!files.length) return;
  S.demoFlow = false; S.entries = []; S.original = {}; S.results = null; S.layersNow = null;
  const add = !!S.photo;
  files.forEach((f) => S.pages.push({ url: URL.createObjectURL(f), name: f.name }));
  if (!add) { S.page = 0; S.photo = S.pages[0].url; S.photoName = S.pages[0].name; S.ownPhoto = true; S.phase = "loaded"; }
  window.VV.render();
});

VVX.init = () => {
  const { $, openDialog, T, esc } = window.VV;
  $("#btn-demo")?.addEventListener("click", () => {
    const base = location.pathname;
    const cases = [
      ["demo_1", "?sc=partial&sel=8"], ["demo_2", "?sc=partial&prep=confirmed&facts=sample&results=1&view=results"],
      ["demo_3", `?view=ask&q=${encodeURIComponent(T("ex1"))}`], ["demo_4", "?sc=partial&prep=confirmed&facts=sample&immuno=1&results=1&view=results"],
    ];
    $("#demo-list").innerHTML = cases.map(([k, q]) => `<a class="row-btn" href="${base}${q}&lang=${window.VV.S.lang}">${esc(T(k))}</a>`).join("")
      + `<button type="button" class="row-btn" data-presenter>${esc(T("demo_5"))}</button>`;
    openDialog("#dlg-demo");
  });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-presenter]")) { document.documentElement.classList.toggle("presenter"); const c = $("#opt-presenter"); if (c) c.checked = document.documentElement.classList.contains("presenter"); }
    if (ev.target.closest("[data-close-menu]")) document.getElementById("dlg-menu")?.close();
  });
  $("#opt-presenter")?.addEventListener("change", (e) => document.documentElement.classList.toggle("presenter", e.target.checked));
  armIdle();
};
})();

// Safety gate card (layer 0) for the facts step. Rule IDs from the team's rule sheet.
(() => {
const VVX = window.VVX;
const Q = [["immuno", "s_immuno", "GEN-03"], ["pregnant", "s_pregnant", "GEN-05"], ["postexp", "s_postexp", "GEN-07"], ["basic_dt", "s_basic_dt", "GEN-08"]];
VVX.safetyCard = () => {
  const { S, T, esc, ic } = window.VV;
  return `<section class="card safety" aria-labelledby="sf-h"><h2 id="sf-h">${ic("warning", "ic ic-s")} ${esc(T("safety_title"))}</h2><p class="muted sf-hint">${esc(T("safety_hint"))}</p>
    <ul class="q-list">${Q.map(([k, l, id]) => `<li class="q"><fieldset><legend>${esc(T(l))}</legend><span class="affects"><span class="rid">${id}</span></span>
      <span class="tri">${[["yes", true], ["no", false], ["unknown", null]].map(([lb, val]) => `<label><input type="radio" name="sf-${k}" value="${val}" data-safety="${k}" ${S.safety[k] === val ? "checked" : ""}><span>${esc(T(lb))}</span></label>`).join("")}</span></fieldset></li>`).join("")}</ul></section>`;
};
const F = { de: "nicht dokumentiert (lt. Pat.)", fr: "non documenté (lt. Pat.)", it: "non documentato (lt. Pat.)", en: "undocumented (lt. Pat.)" };
for (const l of Object.keys(F)) window.I18N[l].f = { ...window.I18N[l].f, undocumented: F[l] };
})();
