// Dosi on the floating chat button (idle, hello on hover) and in the assistant panel header.
(() => {
  "use strict";
  const LABEL = { de: "Dosi fragen", fr: "Demander à Dosi", it: "Chiedi a Dosi", en: "Ask Dosi" };
  const btn = document.getElementById("btn-ask");
  if (!btn || !window.VVX?.mascot) return;
  const lang = () => (LABEL[window.VV?.S?.lang] ? window.VV.S.lang : LABEL[document.documentElement.lang] ? document.documentElement.lang : "en");
  const label = () => btn.setAttribute("aria-label", LABEL[lang()]);

  btn.classList.add("has-dosi");
  btn.querySelector(".assistant-mark")?.remove();
  btn.insertAdjacentHTML("afterbegin", window.VVX.mascot.svg("idle", { size: 52, label: "Dosi" }));
  const dosi = btn.querySelector(".dosi");
  dosi.removeAttribute("role"); dosi.removeAttribute("aria-label"); dosi.setAttribute("aria-hidden", "true");
  label();
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // hello once on hover or keyboard focus, then back to idle (the sprite does that itself)
  const hello = () => { if (dosi.dataset.state === "idle") window.VVX.mascot.set(dosi, "hello"); };
  btn.addEventListener("pointerenter", hello);
  btn.addEventListener("focus", hello);

  const head = document.querySelector(".as-title");
  const icon = head?.querySelector(":scope > svg.ic");
  if (icon) { icon.insertAdjacentHTML("afterend", window.VVX.mascot.svg("idle", { size: 44, label: "Dosi" })); icon.remove(); head.querySelector(".dosi").setAttribute("aria-hidden", "true"); head.querySelector(".dosi").removeAttribute("role"); }
})();
