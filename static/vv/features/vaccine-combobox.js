// Review screen: "Vaccine, as written" is a searchable picker (free text still allowed).
// Options = app/vaccines.py catalog (GET /api/vaccines): Swiss booklet shorthand + common brands first,
// each shown with the antigens it maps to. Picking one commits it like a typed correction (change event),
// so the row's antigens, the "Recognised as" preview and "Confirm correction" update at once.
(() => {
  const VVX = (window.VVX = window.VVX || {});
  const TEXT = {
    en: { clear: "Clear", show: "Show vaccine list", empty: "No match – the text is kept as written", common: "Common in Swiss booklets" },
    de: { clear: "Leeren", show: "Impfstoffliste anzeigen", empty: "Kein Treffer – der Text bleibt wie geschrieben", common: "Häufig im Schweizer Impfausweis" },
    fr: { clear: "Effacer", show: "Afficher la liste des vaccins", empty: "Aucun résultat – le texte est gardé tel quel", common: "Fréquent dans les carnets suisses" },
    it: { clear: "Cancella", show: "Mostra elenco vaccini", empty: "Nessun risultato – il testo resta com’è scritto", common: "Frequente nei libretti svizzeri" },
  };
  const V = () => window.VV;
  VVX.comboText = (k) => (TEXT[V()?.S.lang] || TEXT.en)[k] ?? TEXT.en[k];

  const norm = (s) => (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  let catalog = null;

  // Until the server answers (or if it cannot), offer what the page already knows.
  function items() {
    if (catalog) return catalog;
    return Object.values(V().SC.dictionary).map(([label, antigens]) => ({ label, antigens, common: false }));
  }

  VVX.loadVaccineCatalog = async () => {
    try {
      const response = await fetch("/api/vaccines");
      if (!response.ok) return;
      const list = (await response.json()).items;
      if (!Array.isArray(list) || !list.length) return;
      catalog = list.filter((x) => x && typeof x.label === "string" && Array.isArray(x.antigens));
      // the local matcher (VV.matchVaccine) reads SC.dictionary: give it the same names as the reader
      const dict = V()?.SC.dictionary;
      if (dict) for (const x of catalog) dict[x.label.toLowerCase()] ??= [x.label, x.antigens];
    } catch {
      // offline / file:// demo: keep the built-in names
    }
  };

  const antigenText = (antigens) => antigens.map((a) => V().TT("ag", a)).join(" · ");

  // Lower = better. Name hits beat antigen hits; the catalog order (common names first) breaks ties.
  function rank(q, item, raw) {
    if (!q) return 0;
    // "diteper +" means the combination, not plain "DiTePer": a literal prefix with its +, space or - wins
    if (/[^a-z0-9]/.test(raw) && item.label.toLowerCase().startsWith(raw)) return -1;
    const label = norm(item.label);
    if (label === q) return 0;
    if (label.startsWith(q)) return 1;
    if (label.includes(q)) return 2;
    const ags = item.antigens.flatMap((a) => [norm(a), norm(V().TT("ag", a))]);
    if (ags.some((a) => a.startsWith(q))) return 3;
    if (ags.some((a) => a.includes(q))) return 4;
    return null;
  }

  VVX.filterVaccines = (query) => {
    const q = norm(query);
    const raw = (query || "").trim().toLowerCase();
    return items()
      .map((item, order) => ({ item, order, r: rank(q, item, raw) }))
      .filter((x) => x.r !== null)
      .sort((a, b) => a.r - b.r || a.order - b.order)
      .map((x) => x.item);
  };

  const mark = (label, query) => {
    const { esc } = V();
    const q = (query || "").trim();
    const at = q ? label.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (at < 0) return esc(label);
    return `${esc(label.slice(0, at))}<mark>${esc(label.slice(at, at + q.length))}</mark>${esc(label.slice(at + q.length))}`;
  };

  let open = null; // { input, list, options, active }
  let quietUntil = 0; // focus right after a pick / commit must not reopen the list

  function show(input, query) {
    const box = input.closest("[data-combo]");
    const list = box?.querySelector(".vac-combo-list");
    if (!list) return;
    if (open && open.input !== input) close();
    const options = VVX.filterVaccines(query).slice(0, 250);
    const { esc } = V();
    const id = list.id;
    list.innerHTML = options.length
      ? options.map((item, n) => `<li role="option" id="${id}-o${n}" data-n="${n}" aria-selected="false" class="${item.common ? "is-common" : ""}">
          <span class="vc-label">${mark(item.label, query)}</span><span class="vc-ags">${esc(antigenText(item.antigens))}</span></li>`).join("")
      : `<li class="vc-empty" role="presentation">${esc(VVX.comboText("empty"))}</li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    open = { input, list, options, active: -1 };
    setActive(query && options.length ? 0 : -1);
  }

  function setActive(n) {
    if (!open) return;
    open.active = n;
    open.list.querySelectorAll("[role=option]").forEach((li, i) => {
      li.setAttribute("aria-selected", String(i === n));
      li.classList.toggle("is-active", i === n);
      if (i === n) li.scrollIntoView?.({ block: "nearest" });
    });
    if (n >= 0) open.input.setAttribute("aria-activedescendant", `${open.list.id}-o${n}`);
    else open.input.removeAttribute("aria-activedescendant");
  }

  function close() {
    if (!open) return;
    open.list.hidden = true;
    open.list.innerHTML = "";
    open.input.setAttribute("aria-expanded", "false");
    open.input.removeAttribute("aria-activedescendant");
    open = null;
  }

  function pick(n) {
    if (!open || !open.options[n]) return;
    const { input } = open;
    input.value = open.options[n].label;
    close();
    quietUntil = Date.now() + 500;
    // the review's change handler maps the name, updates antigens/flags and re-renders the row
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  const comboInput = (el) => el?.closest?.("[data-combo]")?.querySelector("[data-combo-input]");

  document.addEventListener("focusin", (ev) => {
    const input = ev.target.closest?.("[data-combo-input]");
    if (!input || Date.now() < quietUntil) return;
    // a garbled OCR value is not a useful filter: start with the whole list
    show(input, "");
  });
  document.addEventListener("focusout", (ev) => {
    if (!open) return;
    const box = open.input.closest("[data-combo]");
    if (ev.relatedTarget && box?.contains(ev.relatedTarget)) return;
    setTimeout(() => { if (open && !open.input.closest("[data-combo]")?.contains(document.activeElement)) close(); }, 0);
  });
  document.addEventListener("input", (ev) => {
    const input = ev.target.closest?.("[data-combo-input]");
    if (!input) return;
    input.closest("[data-combo]").querySelector("[data-combo-clear]").hidden = !input.value;
    show(input, input.value);
  });
  // mousedown, not click: keep the focus in the field (no blur -> no premature commit of the text)
  document.addEventListener("mousedown", (ev) => {
    const option = ev.target.closest?.(".vac-combo-list [role=option]");
    if (option) { ev.preventDefault(); pick(+option.dataset.n); return; }
    if (ev.target.closest?.(".vac-combo-list")) { ev.preventDefault(); return; }
    const toggle = ev.target.closest?.("[data-combo-toggle]");
    if (toggle) {
      ev.preventDefault();
      const input = comboInput(toggle);
      if (open?.input === input) close();
      else { quietUntil = Date.now() + 300; input.focus(); show(input, ""); }
      return;
    }
    const clear = ev.target.closest?.("[data-combo-clear]");
    if (clear) {
      ev.preventDefault();
      const input = comboInput(clear);
      input.value = "";
      clear.hidden = true;
      quietUntil = Date.now() + 300;
      input.focus();
      show(input, "");
    }
  });
  document.addEventListener("click", (ev) => {
    const input = ev.target.closest?.("[data-combo-input]");
    if (input && !open) show(input, "");
  });
  // capture phase: runs before the review's own Enter/Escape/arrow shortcuts
  document.addEventListener("keydown", (ev) => {
    const input = ev.target.closest?.("[data-combo-input]");
    if (!input) return;
    if (!open || open.input !== input) {
      if (ev.key === "ArrowDown" || (ev.key === "ArrowUp" && ev.altKey)) { ev.preventDefault(); show(input, ""); }
      else if (ev.key === "Enter") quietUntil = Date.now() + 500; // free text is committed by the review handler
      return;
    }
    const last = open.options.length - 1;
    if (ev.key === "ArrowDown") { ev.preventDefault(); setActive(open.active >= last ? 0 : open.active + 1); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); setActive(open.active <= 0 ? last : open.active - 1); }
    else if (ev.key === "Enter") {
      if (open.active >= 0) { ev.preventDefault(); pick(open.active); }
      else { close(); quietUntil = Date.now() + 500; }
    } else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); }
    else if (ev.key === "Tab") close();
  }, true);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => void VVX.loadVaccineCatalog());
  else void VVX.loadVaccineCatalog();
})();
