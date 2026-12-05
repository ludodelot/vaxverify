// Emerald consultation UI. Patient data stays in memory; no inferred clinical clearance.
(() => {
  "use strict";
  const X = window.VVX;
  const messages = window.VV_INTAKE_I18N;
  const t = (k) => messages[window.VV?.S.lang]?.[k] || messages.en[k] || k;
  let learning = false,
    topic = "influenza",
    demoTimer = null;
  const state = () => {
    const S = window.VV.S;
    S.requestedVaccines ??= [];
    S.patientNotes ??= "";
    S.notesReviewed ??= false;
    S.extraSafety ??= { allergy: null, acute: null };
    return S;
  };
  const esc = (v) => window.VV.esc(v),
    icon = (n) => window.VV.ic(n, "ic ic-s");
  const options = (all = false) =>
    X.VACCINES.filter((v) => all || !state().requestedVaccines.includes(v))
      .map((v) => `<option value="${v}">${esc(window.VV.TT("v", v))}</option>`)
      .join("");
  function contextFields(prefix, basic = true) {
    const S = state(),
      V = window.VV;
    return `${basic ? `<div class="intake-fields intake-person-fields"><div class="intake-field"><label for="${prefix}-birth">${esc(t("birth"))}</label><input class="input" id="${prefix}-birth" type="date" max="${V.REF_TODAY}" data-intake="birth" value="${esc(S.person.birth)}" required></div></div>` : ""}
 <div class="intake-field"><label for="${prefix}-vaccine">${esc(t("vaccine"))}</label><select class="input" id="${prefix}-vaccine" data-intake="vaccine"><option value="">${esc(t("chooseVaccine"))}</option>${options()}</select></div>
 <div class="vaccine-chips" aria-label="${esc(t("requestedLabel"))}">${S.requestedVaccines.map((v) => `<button type="button" data-remove-vaccine="${v}" aria-label="${esc(t("remove") + " " + V.TT("v", v))}">${esc(V.TT("v", v))}${icon("close")}</button>`).join("")}</div>
 <div class="intake-field"><label for="${prefix}-notes">${esc(t("notes"))}</label><textarea class="input" id="${prefix}-notes" rows="3" data-intake="notes" placeholder="${esc(t("notesPh"))}" aria-describedby="${prefix}-note-hint">${esc(S.patientNotes)}</textarea><small id="${prefix}-note-hint">${esc(t("notesHint"))}</small></div>`;
  }
  X.capture = (v) => {
    const S = state();
    const reading = S.phase === "reading";
    v.innerHTML = `<div class="intake"><header class="intake-header"><div><h1 id="h-photo">${esc(t("title"))}</h1><p>${esc(t("intro"))}</p></div><button class="btn-demo" type="button" data-intake-demo>${icon("reading")}<span>${esc(t("demo"))}</span></button></header>
 ${homeResult()}
 <div class="intake-grid"><button type="button" data-manual-entry data-act="manual" hidden></button><div class="intake-left"><form class="intake-panel" id="intake-form"><h2>${esc(t("patient"))}</h2><p class="panel-sub">${esc(t("patientHint"))}</p>${contextFields("start")}
 <div class="intake-cta"><p>${esc(t("formHint"))}</p><button class="btn btn-primary" type="submit">${esc(t("continue"))}${icon("next-action")}</button></div></form><p class="local-note">${icon("local-only")}${esc(t("privacy"))}</p></div>
 <div class="intake-right"><section class="booklet-module" aria-labelledby="upload-title"><div class="module-top"><h2 id="upload-title">${esc(t("booklet"))}</h2><span>${icon("local-only")}${esc(t("local"))}</span></div><p>${esc(t("bookletHint"))}</p>
 ${
   S.photo
     ? `<div class="booklet-drop loaded" id="drop"><img src="${esc(S.photo)}" alt="${esc(S.ownPhoto ? S.photoName : t("sample"))}">${reading ? `<span class="scan-beam" aria-hidden="true"></span><div class="scan-message" role="status">${esc(t("reading"))}<small>${esc(t("readingHint"))}</small><button type="button" class="btn btn-s" data-cancel-intake-demo>${esc(t("readingCancel"))}</button></div>` : ""}</div><div class="photo-caption"><span>${esc(S.ownPhoto ? S.photoName : t("sample"))}</span><div class="upload-actions"><label class="btn btn-secondary">${esc(t("addPage"))}<input type="file" accept="image/*" class="sr-only" data-file-add></label><button type="button" class="btn btn-secondary" data-act="retake">${esc(t("replace"))}</button><button type="button" class="btn" ${S.ownPhoto ? "data-intake-review" : "data-intake-demo"} ${reading ? "disabled" : ""}>${esc(t(S.ownPhoto ? "manual" : "scan"))}</button></div></div>`
     : `<div class="booklet-drop" id="drop"><img src="assets/booklet-neutral.svg" alt="" width="88" height="100"><h3>${esc(t("drop"))}</h3><div class="upload-actions"><label class="btn">${icon("upload")}${esc(t("upload"))}<input type="file" accept="image/*" class="sr-only" data-file></label><label class="btn btn-secondary">${icon("capture")}${esc(t("camera"))}<input type="file" accept="image/*" capture="environment" class="sr-only" data-file></label></div><small>${esc(t("formats"))}</small></div>`
 }
 </section>${S.photo ? `<p class="inline-note ${S.ownPhoto ? "warn" : ""}">${esc(t(S.ownPhoto ? "ownNote" : "demoNote"))}</p>` : ""}${S.pages.length > 1 ? `<ol class="page-thumbs" aria-label="${esc(window.VV.T("pages"))}">${S.pages.map((p, i) => `<li><button type="button" data-page="${i}" aria-pressed="${i === S.page}"><img src="${esc(p.url)}" alt=""><span>${i + 1}</span></button></li>`).join("")}</ol>` : ""}
 <aside class="flow-note"><h3>${esc(t("flow"))}</h3><p>${esc(t("flowHint"))}</p><div class="flow-route" aria-hidden="true"><span>${esc(t("record"))}</span>${icon("next-action")}<span>${esc(t("review"))}</span>${icon("next-action")}<span>${esc(t("plan"))}</span></div></aside></div></div></div>`;
  };
  X.factsExtras = (v) => {
    const S = state();
    const panel = document.createElement("section");
    panel.className = "card extra-facts";
    panel.innerHTML = `<h2>${esc(t("extra"))}</h2><p class="panel-sub">${esc(t("extraHint"))}</p>${contextFields("facts", false)}${[
      "allergy",
      "acute",
    ]
      .map(
        (k) =>
          `<div class="safety-question"><label for="extra-${k}">${esc(t(k))}</label><select id="extra-${k}" data-extra-safety="${k}">${[
            [null, "unknown"],
            [false, "no"],
            [true, "yes"],
          ]
            .map(
              ([val, key]) =>
                `<option value="${val}" ${S.extraSafety[k] === val ? "selected" : ""}>${esc(t(key))}</option>`,
            )
            .join("")}</select></div>`,
      )
      .join(
        "",
      )}<label class="notes-reviewed"><input type="checkbox" data-notes-reviewed ${S.notesReviewed ? "checked" : ""} ${S.patientNotes ? "" : "disabled"}>${esc(t("notesReviewed"))}</label>${S.manualIntake ? `<p class="inline-note">${esc(t("formRecord"))}</p><button class="btn" type="button" data-act="manual">${icon("add")}${esc(window.VV.T("cap_manual"))}</button>` : ""}`;
    v.querySelector(".facts-grid>div")?.prepend(panel);
  };
  // The requirement panel never converts a prototype result into a clinical clearance.
  X.requestCheck = (v) => {
    const S = state(),
      V = window.VV;
    const L = X.layers(v, {
      canton: S.person.canton,
      age: V.ageOn(S.person.birth, S.person.ref),
      safety: S.safety,
    });
    const safetyValues = [
      ...Object.values(S.safety),
      ...Object.values(S.extraSafety),
    ];
    const safetyBlock = safetyValues.some((x) => x === true);
    const safetyKnown = safetyValues.every((x) => x === false);
    const historyKnown =
      S.entries.some(
        (e) => e.review === "confirmed" && e.date && e.antigens?.length,
      ) && S.entries.every((e) => e.review !== "open");
    const contextKnown = !S.patientNotes || S.notesReviewed;
    const cantonKnown =
      !!S.person.canton && !!S.person.birth && L.canton.k === "allowed";
    const cantonBlock =
      !!S.person.canton &&
      ["not_allowed", "conflict_refer"].includes(L.canton.k);
    const medicalKnown =
      S.demoFlow && !S.assessmentDirty && !["info_missing"].includes(L.med);
    const kind =
      safetyBlock || cantonBlock
        ? "refer"
        : !safetyKnown ||
            !historyKnown ||
            !contextKnown ||
            !cantonKnown ||
            !medicalKnown
          ? "missing"
          : ["none", "ok"].includes(L.verdict)
            ? "notNeeded"
            : "candidate";
    return {
      v,
      kind,
      L,
      checks: [
        { label: t("confirmAge"), ok: !!S.person.birth && !!S.person.canton },
        { label: t("history"), ok: historyKnown },
        { label: t("safety"), ok: safetyKnown },
        { label: t("location"), ok: cantonKnown },
        { label: t("context"), ok: contextKnown },
        { label: V.T("l_medical") + " · " + V.T("demo"), ok: medicalKnown },
      ],
      next: t(
        kind === "refer"
          ? "referNext"
          : kind === "missing"
            ? "missingNext"
            : "candidateNext",
      ),
    };
  };
  const checkHtml = (r) =>
    `<article class="request-card"><h3>${esc(window.VV.TT("v", r.v))}</h3><p class="request-next"><strong>${esc(t(r.kind))}</strong></p><ul class="requirement-list">${r.checks.map((c) => `<li>${icon(c.ok ? "state-confirmed" : "state-unknown")}<span>${esc(c.label)}: ${esc(t(c.ok ? "confirmed" : "missing"))}</span></li>`).join("")}</ul><p class="request-next">${esc(r.next)}</p></article>`;
  function homeResult() {
    const S = state();
    if (!S.results || !S.requestedVaccines.length || S.assessmentDirty)
      return "";
    return `<section class="home-result" aria-labelledby="home-result-title"><div class="home-result-heading"><span class="home-result-icon">${icon("state-confirmed")}</span><div><h2 id="home-result-title">${esc(t("homeResult"))}</h2><p>${esc(t("homeResultHint"))}</p></div></div><div class="home-result-vaccines">${S.requestedVaccines
      .map((v) => {
        const r = X.requestCheck(v);
        return `<article class="home-vaccine is-${r.kind}"><div><h3>${esc(window.VV.TT("v", v))}</h3><p>${icon(r.kind === "candidate" || r.kind === "notNeeded" ? "state-confirmed" : r.kind === "refer" ? "warning" : "state-unknown")}<strong>${esc(t(r.kind === "candidate" ? "homeEligible" : r.kind))}</strong></p></div><span>${esc(r.kind === "candidate" ? t("homeConfirm") : r.next)}</span></article>`;
      })
      .join(
        "",
      )}</div><div class="home-result-actions"><button class="btn" type="button" data-open-receipt>${icon("coverage")}${esc(t("viewReceipt"))}</button><a href="#results">${esc(t("fullAssessment"))}${icon("next-action")}</a></div></section>`;
  }
  const originalResults = X.renderResults;
  X.renderResults = (v) => {
    originalResults(v);
    const S = state();
    const section = document.createElement("section");
    section.className = "requested-summary";
    section.innerHTML = `<h2>${esc(t("requested"))}</h2><p>${esc(t("requestedHint"))}</p><p>${esc(t("demoNote"))}</p>${S.requestedVaccines.length ? S.requestedVaccines.map((x) => checkHtml(X.requestCheck(x))).join("") : `<p>${esc(t("emptyRequest"))}</p>`}<div class="summary-actions"><a class="btn" href="#facts">${esc(t("forms"))}</a><button type="button" class="btn" data-open-receipt ${S.requestedVaccines.length ? "" : "disabled"}>${icon("coverage")}${esc(t("receipt"))}</button></div>`;
    v.querySelector(".page")?.prepend(section);
  };
  const originalAsk = X.ask;
  X.ask = (v) => {
    originalAsk(v);
    const form = v.querySelector("#ask-form");
    const label = document.createElement("label");
    label.className = "learning-toggle";
    label.innerHTML = `<input type="checkbox" id="learning-mode" ${learning ? "checked" : ""}><span>${esc(t("learning"))}</span>`;
    form?.before(label);
    if (!learning) return;
    const rules = window.TEAM.rules.filter(
      (r) => r.vaccine === topic || r.vaccine === "all",
    );
    const panel = document.createElement("section");
    panel.className = "learning-panel";
    panel.innerHTML = `<h2>${esc(t("learningTitle"))}</h2><p>${esc(t("learningIntro"))}</p><label class="intake-field"><span>${esc(t("topic"))}</span><select class="input" id="learning-topic">${X.VACCINES.map((x) => `<option value="${x}" ${x === topic ? "selected" : ""}>${esc(window.VV.TT("v", x))}</option>`).join("")}</select></label><details open><summary>${esc(t("lesson"))}</summary><p class="request-next">${esc(t("lessonText"))}</p></details>${[
      0, 1, 2, 3,
    ]
      .map((layer) => {
        const list = rules.filter((r) => r.layer === layer);
        return `<details><summary>${esc(window.VV.T(["l_safety", "l_medical", "l_canton", "l_okp"][layer]))} (${list.length})</summary>${
          list
            .map((r) => {
              const d = window.TEAM.documents.find((d) => d.id === r.doc);
              return `<blockquote><strong>${esc(r.id)} · ${esc(r.rule)}</strong><p>${esc(r.quote || t("noRules"))}</p><footer>${esc(t("source"))}: ${esc(d?.title || r.doc || "—")}${r.page ? " · p. " + esc(r.page) : ""}<br>${esc(t("draft"))}</footer></blockquote>`;
            })
            .join("") || `<p>${esc(t("noRules"))}</p>`
        }</details>`;
      })
      .join("")}`;
    v.querySelector(".page")?.append(panel);
  };
  function receiptText() {
    const S = state(),
      V = window.VV;
    return [
      t("receiptTitle"),
      t("receiptHint"),
      t("receiptDemo"),
      "",
      `${t("visit")}: ${S.person.ref}`,
      `${t("birth")}: ${S.person.birth || "—"}`,
      `${t("canton")}: ${S.person.canton || "—"}`,
      "",
      ...S.requestedVaccines.flatMap((v) => {
        const r = X.requestCheck(v);
        return [
          V.TT("v", v),
          t(r.kind),
          ...r.checks.map(
            (c) => `• ${c.label}: ${t(c.ok ? "confirmed" : "missing")}`,
          ),
          `${t("next")}: ${r.next}`,
          "",
        ];
      }),
      `${t("notes")}: ${S.patientNotes || t("noteNone")}`,
      "",
      t("privacy"),
    ].join("\n");
  }
  const PATIENT_GUIDE =
    "https://www.bag.admin.ch/en/vaccinations-and-prevention";
  X.patientGuideUrl = PATIENT_GUIDE;
  const ticketLabels = {
    en: {
      guide: "Take your next step with confidence.",
      scan: "Scan for official vaccination information",
      provider: "Federal Office of Public Health",
      review: "Your consultation at a glance",
      pending: "To clarify",
      ready: "Reviewed",
      count: "Vaccines to discuss",
      details: "Consultation details",
      qrNote:
        "This QR opens public guidance. Your consultation stays on this device.",
    },
    de: {
      guide: "Gut informiert zum nächsten Schritt.",
      scan: "Offizielle Impfinformationen öffnen",
      provider: "Bundesamt für Gesundheit",
      review: "Ihre Beratung auf einen Blick",
      pending: "Zu klären",
      ready: "Geprüft",
      count: "Impfungen zur Besprechung",
      details: "Angaben zur Beratung",
      qrNote:
        "Der QR öffnet öffentliche Informationen. Ihre Beratung bleibt auf diesem Gerät.",
    },
    fr: {
      guide: "Avancer en toute clarté.",
      scan: "Scanner pour les informations officielles",
      provider: "Office fédéral de la santé publique",
      review: "Votre consultation en un coup d’œil",
      pending: "À clarifier",
      ready: "Vérifié",
      count: "Vaccins à discuter",
      details: "Détails de la consultation",
      qrNote:
        "Ce QR ouvre des informations publiques. Votre consultation reste sur cet appareil.",
    },
    it: {
      guide: "Il prossimo passo, con chiarezza.",
      scan: "Scansiona per informazioni ufficiali",
      provider: "Ufficio federale della sanità pubblica",
      review: "La consulenza a colpo d’occhio",
      pending: "Da chiarire",
      ready: "Verificato",
      count: "Vaccini da discutere",
      details: "Dettagli della consulenza",
      qrNote:
        "Il QR apre informazioni pubbliche. La consulenza resta su questo dispositivo.",
    },
  };
  X.ticketQr = () => {
    const qr = window.qrcode(0, "M");
    qr.addData(PATIENT_GUIDE);
    qr.make();
    return qr.createSvgTag({
      cellSize: 4,
      margin: 16,
      scalable: true,
      title: "Official vaccination information",
      alt: PATIENT_GUIDE,
    });
  };
  function openReceipt() {
    const S = state(),
      V = window.VV,
      copy = ticketLabels[S.lang] || ticketLabels.en;
    let d = document.getElementById("consultation-receipt");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "consultation-receipt";
      d.className = "receipt";
      d.setAttribute("aria-labelledby", "receipt-title");
      document.body.append(d);
    }
    d.innerHTML = `<div class="ticket-paper"><header class="ticket-head"><div class="ticket-brand"><img src="assets/brand/vaxverify-mark-on-navy.svg" alt="" width="28" height="28"><span>VaxVerify</span><span class="ticket-date">${esc(V.fmtDate(S.person.ref, "day"))}</span></div><h2 id="receipt-title">${esc(t("receiptTitle"))}</h2><p>${esc(copy.review)}</p><div class="ticket-meta"><div><span>${esc(t("birth"))}</span><strong>${esc(V.fmtDate(S.person.birth, "day") || "—")}</strong></div><div><span>${esc(t("canton"))}</span><strong>${esc(S.person.canton || "—")}</strong></div><div><span>${esc(copy.count)}</span><strong>${S.requestedVaccines.length}</strong></div></div></header>
    <div class="ticket-body"><p class="ticket-disclaimer">${icon("info")}${esc(t("receiptHint"))} ${esc(t("receiptDemo"))}</p>
    ${S.requestedVaccines
      .map((v) => {
        const r = X.requestCheck(v);
        return `<section class="ticket-vaccine"><div class="ticket-vaccine-heading">${X.agGlyph(v, "ic ic-l")}<h3>${esc(V.TT("v", v))}</h3></div><p class="ticket-verdict">${esc(t(r.kind))}</p><div class="ticket-checks">${r.checks.map((c) => `<span class="ticket-check ${c.ok ? "is-reviewed" : ""}">${icon(c.ok ? "state-confirmed" : "state-unknown")}<span>${esc(c.label)}<small>${esc(c.ok ? copy.ready : copy.pending)}</small></span></span>`).join("")}</div><div class="ticket-next"><strong>${esc(t("next"))}</strong><p>${esc(r.next)}</p></div></section>`;
      })
      .join("")}
    ${S.patientNotes ? `<section class="ticket-notes"><h3>${esc(t("notes"))}</h3><p>${esc(S.patientNotes)}</p></section>` : ""}
    <section class="ticket-guide"><div><h3>${esc(copy.guide)}</h3><p>${esc(copy.scan)}</p><a href="${PATIENT_GUIDE}" target="_blank" rel="noopener noreferrer">bag.admin.ch</a><small>${esc(copy.provider)}</small></div><a class="ticket-qr" href="${PATIENT_GUIDE}" target="_blank" rel="noopener noreferrer" aria-label="${esc(copy.scan)}">${X.ticketQr()}</a><p class="ticket-qr-note">${esc(copy.qrNote)}</p></section><footer class="ticket-footer">${icon("local-only")}<span>${esc(t("privacy"))}</span></footer></div></div>
    <div class="summary-actions"><button class="btn" type="button" data-receipt-download>${esc(t("download"))}</button><button class="btn" type="button" data-receipt-print>${icon("coverage")}${esc(t("print"))}</button><form method="dialog"><button class="btn btn-primary">${esc(t("close"))}</button></form></div>`;
    d.showModal();
    d.scrollTop = 0;
  }
  X.renderProfile = () => {
    const S = state(),
      V = window.VV;
    const p = document.getElementById("pharmacy-profile");
    if (!p) return;
    p.innerHTML = `<div class="pharmacy-avatar" aria-hidden="true">SP</div><div class="pharmacy-identity"><strong>START Pharma</strong><label for="pharmacy-canton" class="sr-only">${esc(t("changeCanton"))}</label><div class="pharmacy-location">${icon("canton")}<select id="pharmacy-canton" title="${esc(t("changeCanton"))}">${V.CANTONS.map((c) => `<option value="${c}" ${S.pharmacyCanton === c ? "selected" : ""}>${esc(V.CANTON_NAMES[c].split(" / ")[0])}</option>`).join("")}</select></div></div>`;
  };
  const oldInit = X.init;
  X.init = () => {
    oldInit?.();
    state();
    Object.assign(window.I18N.en, {
      step_photo: "Patient intake",
      step_facts: "Safety & details",
      step_ask: "Quick question",
      next_person: "Next patient",
      svc_ready: "Session data stays local",
      demo_chip: "Prototype",
      app_sub: "Vaccination workspace",
      step_desc_photo: "Patient & requested vaccine",
      step_desc_review: "Verify the booklet entries",
      step_desc_facts: "Complete the safety picture",
      step_desc_results: "Decision & patient summary",
    });
    for (const lang of ["de", "fr", "it"]) {
      window.I18N[lang].step_ask = window.I18N[lang].tab_ask;
    }
    Object.assign(window.I18N.de, {
      demo_chip: "Prototyp",
      app_sub: "Impfberatung",
      step_desc_photo: "Person & gewünschte Impfung",
      step_desc_review: "Ausweiseinträge prüfen",
      step_desc_facts: "Sicherheitsfragen ergänzen",
      step_desc_results: "Entscheidung & Zusammenfassung",
    });
    Object.assign(window.I18N.fr, {
      demo_chip: "Prototype",
      app_sub: "Conseil en vaccination",
      step_desc_photo: "Patient et vaccin souhaité",
      step_desc_review: "Vérifier les entrées",
      step_desc_facts: "Compléter la sécurité",
      step_desc_results: "Décision et résumé patient",
    });
    Object.assign(window.I18N.it, {
      demo_chip: "Prototipo",
      app_sub: "Consulenza vaccinale",
      step_desc_photo: "Paziente e vaccino richiesto",
      step_desc_review: "Verificare le voci",
      step_desc_facts: "Completare la sicurezza",
      step_desc_results: "Decisione e riepilogo",
    });
    const nav = document.querySelector(".stepper");
    if (nav) {
      nav.setAttribute("aria-label", "Consultation steps");
    }
    // Use the existing three-state safety form; notes are never parsed into medical facts.
  };
  X.nextPerson = () => {
    window.VV.resetAll();
    window.VV.setView("photo");
    window.VV.announce(t("resetDone"));
  };
  X.resetIntake = () => {
    X.resetQuestion?.();
    clearTimeout(demoTimer);
    demoTimer = null;
    learning = false;
    topic = "influenza";
    document.getElementById("consultation-receipt")?.remove();
    for (const id of ["view-facts", "view-results", "view-ask", "ledger"]) {
      const el = document.getElementById(id);
      if (el) el.replaceChildren();
    }
    const photo = document.getElementById("photo");
    if (photo) photo.src = "assets/booklet-demo.jpg";
    document.getElementById("overlay")?.replaceChildren();
  };
  X.invalidateAssessment = () => {
    const S = state();
    if (!S.results) return;
    S.assessmentDirty = true;
    document.querySelector(".home-result")?.remove();
  };
  document.addEventListener("change", (ev) => {
    if (
      ev.target.matches(
        "[data-p],[data-safety],[data-fact],[data-extra-safety],[data-notes-reviewed],[data-intake=birth],[data-intake=canton]",
      )
    )
      X.invalidateAssessment();
  });
  document.addEventListener("input", (ev) => {
    const target = ev.target;
    if (target.dataset.intake !== "notes") return;
    X.invalidateAssessment();
    state().patientNotes = target.value;
    state().notesReviewed = false;
    const reviewed = document.querySelector("[data-notes-reviewed]");
    if (reviewed) {
      reviewed.checked = false;
      reviewed.disabled = !target.value;
    }
  });
  document.addEventListener("change", (ev) => {
    const q = ev.target,
      S = state(),
      V = window.VV;
    if (q.matches("[data-file],[data-file-add]")) {
      S.demoFlow = false;
    }
    if (q.id === "pharmacy-canton") {
      X.invalidateAssessment();
      S.pharmacyCanton = q.value;
      S.person.canton = q.value;
      V.render();
      document.getElementById("pharmacy-canton")?.focus();
      return;
    }
    if (q.id === "ui-language") {
      S.lang = q.value;
      V.render();
      return;
    }
    const k = q.dataset.intake;
    if (k === "birth") {
      if (q.validity.valid) S.person.birth = q.value;
      return;
    }
    if (k === "canton") {
      S.person.canton = q.value;
      return;
    }
    if (k === "vaccine" && q.value) {
      if (!S.requestedVaccines.includes(q.value))
        S.requestedVaccines.push(q.value);
      V.render();
      document.querySelector(`[data-intake="vaccine"]`)?.focus();
      return;
    }
    if (q.dataset.extraSafety) {
      S.extraSafety[q.dataset.extraSafety] = JSON.parse(q.value);
      return;
    }
    if (q.hasAttribute("data-notes-reviewed")) {
      S.notesReviewed = q.checked;
      return;
    }
    if (q.id === "learning-mode") {
      learning = q.checked;
      V.render();
      document.getElementById("learning-mode")?.focus();
      return;
    }
    if (q.id === "learning-topic") {
      topic = q.value;
      V.render();
      document.getElementById("learning-topic")?.focus();
    }
  });
  document.addEventListener("submit", (ev) => {
    if (ev.target.id === "ask-form") {
      const parsed = X.parseQuestion(
        ev.target.querySelector("#ask-q")?.value || "",
      );
      if (parsed.vaccine) {
        topic = parsed.vaccine;
        if (learning) window.VV.render();
      }
      return;
    }
    if (ev.target.id !== "intake-form") return;
    ev.preventDefault();
    const S = state();
    S.manualIntake = true;
    window.VV.setView("facts");
  });
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(
      "[data-intake-demo],[data-cancel-intake-demo],[data-intake-review],[data-remove-vaccine],[data-open-receipt],[data-receipt-download],[data-receipt-print]",
    );
    if (!b) return;
    const S = state(),
      V = window.VV;
    if (b.hasAttribute("data-intake-demo")) {
      clearTimeout(demoTimer);
      V.resetAll();
      state();
      V.loadSample();
      S.demoFlow = true;
      V.fillSample();
      if (!S.requestedVaccines.length) S.requestedVaccines = ["influenza"];
      S.phase = "reading";
      V.render();
      demoTimer = setTimeout(
        () => {
          if (S.phase !== "reading") return;
          V.loadEntries();
          V.setView("review");
          V.announce(t("demoLoaded"));
        },
        matchMedia("(prefers-reduced-motion:reduce)").matches ? 700 : 3200,
      );
      return;
    }
    if (b.hasAttribute("data-cancel-intake-demo")) {
      clearTimeout(demoTimer);
      S.phase = "loaded";
      V.render();
      return;
    }
    if (b.hasAttribute("data-intake-review")) {
      S.demoFlow = false;
      S.manualIntake = true;
      document.querySelector("[data-manual-entry]")?.click();
      return;
    }
    if (b.dataset.removeVaccine) {
      S.requestedVaccines = S.requestedVaccines.filter(
        (x) => x !== b.dataset.removeVaccine,
      );
      V.render();
      document.querySelector('[data-intake="vaccine"]')?.focus();
      return;
    }
    if (b.hasAttribute("data-open-receipt")) {
      openReceipt();
      return;
    }
    if (b.hasAttribute("data-receipt-print")) {
      document.body.classList.add("print-receipt");
      window.print();
      document.body.classList.remove("print-receipt");
      return;
    }
    if (b.hasAttribute("data-receipt-download")) {
      const blob = new Blob([receiptText()], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vaccination-consultation.txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
})();
