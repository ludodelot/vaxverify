// A timed, guided walk through the real consultation UI. The booklet images are the
// organizer-provided B1 training case; the resulting assessment remains a labeled demo.
(() => {
  "use strict";
  if (window.VV_TOUR_FRAME) return;
  const copy = {
    en: {
      title: "A consultation, from arrival to next steps",
      subtitle: "A guided look at the full Vax Verify workflow",
      next: "Next", back: "Back", pause: "Pause", resume: "Resume", close: "End tour",
      count: (n, total) => `${n} of ${total}`,
      queue: ["Requests arrive", "Kiosks A and B send requests to the pharmacy queue."],
      booklet: ["Read the original B1 photo", "Supplied fictional case · prepared demo transcription"],
      review: ["Review each entry", "Compare doses with the source photo"],
      consult: ["Set up the consultation", "Patient details · vaccine · safety"],
      results: ["Explain the result", "Status · evidence · cited rules"],
      patient: ["Share the patient summary", "Translated and ready to read aloud"],
      ask: ["Ask Dosi a question"],
      learning: ["Explore the rule library", "Rules · sources · canton guidance"],
      analytics: ["Check pharmacy activity", "Sample data · monthly doses, vaccine mix, kiosk traffic and stock."],
      done: ["The complete workflow", "Kiosk → consultation → patient summary → pharmacy planning"],
    },
    de: {
      title: "Eine Beratung vom Empfang bis zu den nächsten Schritten", subtitle: "Ein geführter Rundgang durch Vax Verify",
      next: "Weiter", back: "Zurück", pause: "Pause", resume: "Fortsetzen", close: "Rundgang beenden", count: (n, total) => `${n} von ${total}`,
      queue: ["Anfragen treffen ein", "Die Anfragen beider Kioske landen in der Apothekenwarteschlange."],
      booklet: ["Originalfoto des B1-Hefts", "Fiktiver Fall · vorbereitete Demo-Abschrift"],
      review: ["Einträge prüfen", "Dosen mit dem Originalfoto vergleichen"],
      consult: ["Beratung vorbereiten", "Personendaten · Impfstoff · Sicherheit"],
      results: ["Ergebnis erklären", "Status · Nachweise · zitierte Regeln"],
      patient: ["Zusammenfassung teilen", "Übersetzt und zum Vorlesen bereit"],
      ask: ["Dosi eine Frage stellen"],
      learning: ["Regelbibliothek öffnen", "Regeln · Quellen · kantonale Hinweise"],
      analytics: ["Apothekenaktivität prüfen", "Beispieldaten · Monatsdosen, Impfstoffmix, Kioske und Lagerplanung."],
      done: ["Der gesamte Ablauf", "Kiosk → Beratung → Patienteninformation → Apothekenplanung"],
    },
    fr: {
      title: "Une consultation, de l’arrivée aux prochaines étapes", subtitle: "Visite guidée de Vax Verify",
      next: "Suivant", back: "Retour", pause: "Pause", resume: "Reprendre", close: "Terminer", count: (n, total) => `${n} sur ${total}`,
      queue: ["Les demandes arrivent", "Les deux bornes envoient leurs demandes à la pharmacie."],
      booklet: ["Photo originale du carnet B1", "Cas fictif fourni · transcription préparée"],
      review: ["Vérifier les entrées", "Comparer les doses à la photo source"],
      consult: ["Préparer la consultation", "Personne · vaccin · sécurité"],
      results: ["Expliquer le résultat", "Statut · preuves · règles citées"],
      patient: ["Partager le résumé", "Traduit et prêt à être lu"],
      ask: ["Poser une question à Dosi"],
      learning: ["Parcourir les règles", "Règles · sources · indications cantonales"],
      analytics: ["Suivre l’activité", "Données fictives · doses, vaccins, bornes et prévisions de stock."],
      done: ["Le parcours complet", "Borne → consultation → résumé patient → gestion de la pharmacie"],
    },
    it: {
      title: "Una consulenza, dall’arrivo ai prossimi passi", subtitle: "Visita guidata completa di Vax Verify",
      next: "Avanti", back: "Indietro", pause: "Pausa", resume: "Riprendi", close: "Termina visita", count: (n, total) => `${n} di ${total}`,
      queue: ["Arrivano le richieste", "Le richieste dei due chioschi arrivano alla farmacia."],
      booklet: ["Foto originale del libretto B1", "Caso fittizio · trascrizione demo preparata"],
      review: ["Verificare le voci", "Confrontare le dosi con la foto"],
      consult: ["Preparare la consulenza", "Persona · vaccino · sicurezza"],
      results: ["Spiegare il risultato", "Stato · prove · regole citate"],
      patient: ["Condividere il riepilogo", "Tradotto e pronto da leggere"],
      ask: ["Chiedere a Dosi"],
      learning: ["Consultare le regole", "Regole · fonti · indicazioni cantonali"],
      analytics: ["Controllare l’attività", "Dati di esempio · dosi mensili, vaccini, chioschi e scorte."],
      done: ["Tutto il flusso", "Chiosco → consulenza → riepilogo paziente → gestione farmacia"],
    },
  };
  // Offsets share one clock with the progress bar, including scrolls and reveals.
  const scenes = [
    ["queue", 4, "photo", [[0, "#pharmacy-queue"], [2, '[data-queue-item="B-014"]']]],
    ["booklet", 7, "photo", [[0, "#drop"]]],
    ["review", 6, "review", [[0, "#viewport"], [2, "#entries"]]],
    ["consult", 5, "photo", [[0, ".tour-context"], [2.6, ".home-questions"]]],
    ["results", 7, "results", [[0, ".rx-dh"], [1.7, ".rx-layers"], [3.8, ".ev-rule"]]],
    ["patient", 5, "results", [[0, ".pv-list"], [3.2, ".pv-foot"]]],
    ["ask", 8, "learning", [[0, ".learning-chat"], [1.7, ".lc-thread"]]],
    ["learning", 4, "learning", [[0, ".learning-rules"], [1.8, ".learning-section[open] article"]]],
    ["analytics", 7, "analytics", [[0, ".activity-chart"], [2.2, ".analytics-overview .vaccine-mix"], [3.8, ".operations-card"], [5.4, "#demand-planning"]]],
    ["done", 2, "analytics", [[0, ".analytics-overview"]]],
  ];
  const photo = "assets/booklets/B1_Meier_p1-2.jpg";
  let active;

  function openTour(trigger) {
    if (active) return;
    const lang = window.VV.S.lang;
    const c = copy[lang] || copy.en;
    const dialog = document.createElement("dialog");
    const abort = new AbortController();
    const opts = { signal: abort.signal };
    let scene = 0, cue = -1, elapsed = 0, last = 0, paused = false, raf = 0, ready = false;
    let product, doc, sample, target, revealAnswer;
    let heldAnimations = [];
    active = dialog;
    dialog.className = "vv-tour";
    dialog.setAttribute("aria-label", c.subtitle);
    dialog.innerHTML = `<div class="vv-tour-stage"><iframe tabindex="-1" name="vv-product-tour"></iframe><div class="vv-tour-mask"><div class="vv-tour-spot"></div></div></div>
      <section class="vv-tour-card"><div class="vv-tour-story" aria-live="polite" aria-atomic="true"><small class="vv-tour-count"></small>
      <h2 id="vv-tour-title"></h2><p id="vv-tour-copy"></p><span class="sr-only vv-tour-detail"></span></div><div class="vv-tour-controls">
      <button class="vv-tour-end"></button><button class="vv-tour-back"></button><button class="vv-tour-pause"></button><button class="vv-tour-next"></button></div>
      <div class="vv-tour-progress"><span></span></div></section>`;
    const el = (selector) => dialog.querySelector(selector);
    const frame = el("iframe"), spot = el(".vv-tour-spot"), bar = el(".vv-tour-progress span");
    frame.title = c.subtitle;
    frame.inert = true;
    el(".vv-tour-end").textContent = c.close;
    el(".vv-tour-back").textContent = c.back;
    el(".vv-tour-pause").textContent = c.pause;
    el(".vv-tour-next").textContent = c.next;
    el("#vv-tour-title").textContent = c.title;
    function finish() {
      cancelAnimationFrame(raf);
      abort.abort();
      dialog.close();
      dialog.remove();
      active = null;
      document.dispatchEvent(new Event("vv-tour-visibility"));
      trigger?.focus({ preventScroll: true });
    }
    function prepare() {
      const { S } = product.VV;
      const person = sample.request.person;
      S.demoFlow = true;
      S.person = { birth: person.birth_date, canton: person.canton, ref: sample.request.ref_date };
      S.requestedVaccines = ["dt"];
      S.kioskReference = { kiosk: "B", number: "B-014" };
      S.notesReviewed = true;
      S.safety = Object.fromEntries(Object.keys(S.safety).map(key => [key, false]));
      S.extraSafety = { allergy: false, acute: false };
      S.facts = { chronic_condition: false, close_contact_risk: false, tick_exposure: false, covid_infection_6m: false };
      S.treeFacts = { autoimmune: false, infant_contact_under_6m: false };
      S.photo = photo;
      S.photoName = photo.split("/").pop();
      S.ownPhoto = true;
      S.phase = "done";
      S.coords = "none";
      S.pages = [{ url: photo, name: S.photoName, demo: true }];
      S.entries = sample.request.entries.map((entry, i) => ({
        ...entry, row: i + 1, date_text: entry.date.split("-").reverse().join("."),
        page_ref: "B1 · 1–2", flags: [], field_confidence: {}, review: "confirmed",
      }));
      S.original = Object.fromEntries(S.entries.map(e => [e.row, { ...e }]));
      S.sel = -1;
      S.listMode = true;
      S.resSel = "dt";
      product.VVX.tree.loadTrainingCase(sample);
      product.VVX.startQueueDemo();
      product.VVX.finishQueueArrivals();
    }
    function point() {
      if (!target?.isConnected) return;
      const r = target.getBoundingClientRect();
      const w = frame.clientWidth, h = frame.clientHeight;
      const left = Math.max(3, r.left - 5), top = Math.max(3, r.top - 5);
      Object.assign(spot.style, { left: left + "px", top: top + "px",
        width: Math.max(0, Math.min(w - 3, r.right + 5) - left) + "px",
        height: Math.max(0, Math.min(h - 3, r.bottom + 5) - top) + "px" });
    }
    function focusCue(n) {
      cue = n;
      const [key,,, cues] = scenes[scene];
      if (key === "ask" && n === 0) revealAnswer = product.VVX.learningChat.beginReplay(sample.dosi[lang]);
      if (key === "ask" && n === 1) revealAnswer();
      if (key === "learning" && n === 1) doc.querySelectorAll(".learning-section")[2].open = true;
      target = doc.querySelector(cues[n][1]);
      if (!target?.getClientRects().length && key === "review") target = doc.querySelector("#entries");
      el(".vv-tour-detail").textContent = key === "ask" && n === 1
        ? [sample.dosi[lang].answer.short_answer, sample.dosi[lang].answer.sources["1"].title].join(" ")
        : target?.innerText?.trim().slice(0, 380) || "";
      target?.scrollIntoView({ block: target.offsetHeight > frame.clientHeight * .8 ? "start" : "center",
        inline: "nearest", behavior: n === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      point();
    }
    function show(i) {
      if (!ready || i < 0) return;
      if (i >= scenes.length) return finish();
      const control = document.activeElement;
      scene = i; elapsed = 0; cue = -1; last = performance.now();
      const [key,, view] = scenes[i];
      doc.documentElement.dataset.tourStep = key;
      doc.querySelector("#dlg-patient")?.close();
      product.VV.S.entries.forEach(e => { e.review = i < 3 ? "open" : "confirmed"; });
      if (i < 4) product.VV.S.results = null;
      if (key === "results") product.VV.computeResults();
      if (key === "analytics") product.VVX.setAnalyticsSample(true);
      product.VV.setView(view, { push: false, focus: false });
      product.VVX.setQueueOpen?.(key === "queue");
      if (key === "consult") {
        const fields = doc.querySelector(".intake-fields");
        const group = doc.createElement("div");
        group.className = "tour-context";
        fields.before(group);
        group.append(fields, doc.querySelector(".vaccine-chips"));
      }
      if (key === "patient") product.VVX.openPatient(lang === "fr" ? "de" : "fr");
      if (key === "learning" || key === "ask") {
        const topic = doc.querySelector("#learning-topic");
        topic.value = "dt"; topic.dispatchEvent(new product.Event("change", { bubbles: true }));
      }
      el(".vv-tour-count").textContent = c.count(i + 1, scenes.length);
      el("#vv-tour-title").textContent = c[key][0];
      el("#vv-tour-copy").textContent = key === "ask" ? sample.dosi[lang].question : c[key][1];
      el(".vv-tour-back").disabled = i === 0;
      el(".vv-tour-next").textContent = i === scenes.length - 1 ? c.close : c.next;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        el(".vv-tour-story").animate([{ opacity: .4 }, { opacity: 1 }], { duration: 280 });
      if (key === "done") {
        const path = el("#vv-tour-copy");
        path.replaceChildren();
        c.done[1].split(" → ").forEach((label, index) => {
          const item = document.createElement("span");
          item.className = "vv-tour-stop";
          const icon = ["person", "clinical", "patient", "calculation"][index];
          item.innerHTML = window.VV.ic(icon, "ic ic-s");
          item.append(label);
          path.append(item);
        });
      }
      dialog.dataset.step = key;
      focusCue(0);
      if (paused) freezeAnimations();
      const focus = control?.matches(".vv-tour-controls button:enabled") ? control : el(".vv-tour-next");
      focus.focus({ preventScroll: true });
      bar.style.transform = "scaleX(0)";
    }
    function tick(now) {
      if (!paused) elapsed += now - last;
      last = now;
      const [,seconds,,cues] = scenes[scene];
      if (elapsed >= seconds * 1000) show(scene + 1);
      else {
        if (cues[cue + 1] && elapsed >= cues[cue + 1][0] * 1000) focusCue(cue + 1);
        bar.style.transform = `scaleX(${elapsed / (seconds * 1000)})`;
        point();
      }
      if (active === dialog) raf = requestAnimationFrame(tick);
    }
    function freezeAnimations() {
      heldAnimations = doc.getAnimations().filter(animation => animation.playState === "running");
      heldAnimations.forEach(animation => animation.pause());
    }
    function toggle() {
      if (!ready) return;
      paused = !paused; last = performance.now();
      doc.documentElement.toggleAttribute("data-tour-paused", paused);
      if (paused) freezeAnimations();
      else {
        heldAnimations.forEach(animation => animation.play());
        heldAnimations = [];
      }
      el(".vv-tour-pause").textContent = paused ? c.resume : c.pause;
    }
    el(".vv-tour-end").onclick = finish;
    el(".vv-tour-back").onclick = () => show(scene - 1);
    el(".vv-tour-next").onclick = () => show(scene + 1);
    el(".vv-tour-pause").onclick = toggle;
    dialog.oncancel = e => { e.preventDefault(); finish(); };
    dialog.onkeydown = e => {
      if (e.key === "ArrowRight") show(scene + 1);
      else if (e.key === "ArrowLeft") show(scene - 1);
      else if (e.key.toLowerCase() === "p") toggle();
      else return;
      e.preventDefault();
    };
    const loaded = new Promise(resolve => frame.addEventListener("load", resolve, { once: true, ...opts }));
    const url = new URL("index.html", document.baseURI);
    url.searchParams.set("lang", lang);
    frame.src = url.href;
    document.body.append(dialog);
    dialog.showModal();
    document.dispatchEvent(new Event("vv-tour-visibility"));
    el(".vv-tour-end").focus();
    const img = new Image();
    img.src = photo;
    Promise.all([fetch("data/tour-b1.json", opts).then(r => r.json()), loaded, img.decode()]).then(([data]) => {
      if (active !== dialog) return;
      sample = data; product = frame.contentWindow; doc = frame.contentDocument;
      prepare(); ready = true; show(0); raf = requestAnimationFrame(tick);
    }).catch(error => {
      if (abort.signal.aborted) return;
      console.error(error);
      el("#vv-tour-copy").textContent = { en: "The B1 training case could not be loaded.", de: "Der B1-Übungsfall konnte nicht geladen werden.", fr: "Impossible de charger le cas fictif B1.", it: "Impossibile caricare il caso fittizio B1." }[lang];
    });
  }
  document.addEventListener("click", e => {
    const trigger = e.target.closest("[data-full-tour]");
    if (trigger) openTour(trigger);
  });
  window.VVX.startProductTour = () => openTour(document.activeElement);
})();
