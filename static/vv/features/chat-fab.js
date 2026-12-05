// Quick question as a floating chat (Alberto, 5 Dec): bottom-right button opens the existing
// quick-question panel in a drawer, over whatever screen the pharmacist is on. Same logic as #ask.
(() => {
  const VV = window.VV, VVX = window.VVX;
  const fab = document.createElement("button");
  fab.type = "button"; fab.className = "qq-fab"; fab.id = "qq-fab";
  const panel = document.createElement("aside");
  panel.className = "qq-panel"; panel.id = "qq-panel"; panel.hidden = true; panel.setAttribute("aria-label", "Quick question");
  panel.innerHTML = `<header class="qq-head"><span class="qq-title"></span><button type="button" class="qq-close" aria-label="Close">×</button></header><div class="qq-body" id="qq-body"></div>`;
  document.body.append(fab, panel);
  const label = () => VV.T("tab_ask");
  const paintFab = () => { fab.innerHTML = `${VV.ic("ask", "ic")}<span class="sr-only">${VV.esc(label())}</span>`; fab.title = label(); fab.setAttribute("aria-label", label()); fab.setAttribute("aria-expanded", String(!panel.hidden)); panel.querySelector(".qq-title").textContent = label(); };
  const paint = () => { if (!panel.hidden) VVX.ask(document.getElementById("qq-body")); paintFab(); };
  const open = () => {
    if (VV.S.view === "ask") { document.getElementById("view-ask")?.replaceChildren(); VV.setView("photo"); }
    panel.hidden = false; document.body.classList.add("qq-open"); paint();
    setTimeout(() => document.getElementById("ask-q")?.focus(), 50);
  };
  const close = () => { panel.hidden = true; document.body.classList.remove("qq-open"); paintFab(); fab.focus(); };
  fab.addEventListener("click", () => (panel.hidden ? open() : close()));
  panel.querySelector(".qq-close").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden && !document.querySelector("dialog[open]")) close(); });
  // Any link to the old full-page quick question opens the chat instead.
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href="#ask"]'); if (!a) return; e.preventDefault(); open(); }, true);
  window.addEventListener("hashchange", () => { if (location.hash === "#ask") { history.replaceState(null, "", "#photo"); open(); } });
  // Keep the chat in step when the app re-renders (answers, language change).
  const render = VV.render;
  VV.render = (...a) => { const r = render(...a); paint(); return r; };
  const langSel = document.getElementById("ui-language"); langSel?.addEventListener("change", () => setTimeout(paint, 0));
  paintFab();
  if (VV.S.view === "ask") { const q = new URLSearchParams(location.search); open(); }
})();

