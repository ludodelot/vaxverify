// Emerald consultation UI. Patient data stays in memory; no inferred clinical clearance.
(() => {
  "use strict";
  const X = window.VVX;
  const messages = window.VV_INTAKE_I18N;
  const t = (k) => messages[window.VV?.S.lang]?.[k] || messages.en[k] || k;
  const queueT = (k) => messages[window.VV?.S.lang]?.queue?.[k] || messages.en.queue[k] || k;
  let topic = "influenza";
  let demoTimers = [];
  let demoStep = 0;
  let demoStarted = 0;
  const demoLength = 3100;
  const demoSteps = ["demoPhoto", "demoRead", "demoReview"];

  function clearDemoTimers() {
    demoTimers.forEach(clearTimeout);
    demoTimers = [];
  }

  function hasPatientConsultationData(S = state()) {
    return Boolean(
      S.ownPhoto ||
        S.entries?.length ||
        S.requestedVaccines?.length ||
        S.person?.birth ||
        S.patientNotes?.trim() ||
        S.kioskReference ||
        Object.values(S.safety || {}).some((value) => value != null) ||
        Object.values(S.extraSafety || {}).some((value) => value != null) ||
        Object.values(S.treeFacts || {}).some((value) => value != null) ||
        Object.values(S.facts || {}).some((value) => value != null),
    );
  }

  function markDemoStep(index) {
    demoStep = index;
    const preview = document.querySelector("[data-demo-stage]");
    if (!preview) return;
    preview.dataset.demoStage = String(index);
    preview.querySelectorAll(".demo-stages li").forEach((step, position) => {
      if (position === index) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
  }

  function completeDemo(focus = false) {
    const V = window.VV;
    if (V.S.phase !== "reading" || !V.S.demoFlow) return;
    clearDemoTimers();
    X.finishQueueArrivals?.();
    V.loadEntries();
    V.render();
    if (V.S.view === "photo") {
      const review = document.querySelector("[data-intake-review]");
      window.VV_MOTION?.enter(review, "status");
      if (focus) review?.focus();
    }
    V.announce(t("demoLoaded"));
  }

  function demoScanControls() {
    return `<div class="demo-hud">
      <ol class="demo-stages">${demoSteps.map((label, index) => `<li ${index === demoStep ? 'aria-current="step"' : ""}><span aria-hidden="true">${index + 1}</span>${esc(t(label))}</li>`).join("")}</ol>
      <div class="demo-progress" aria-hidden="true"><span></span></div>
      <div class="demo-actions"><button type="button" class="btn btn-s" data-skip-demo>${esc(t("skipAnimation"))}</button>
        <button type="button" class="btn btn-s btn-ghost" data-cancel-intake-demo>${esc(window.VV.T("cancel"))}</button></div>
    </div>`;
  }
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
    const birthField = basic
      ? `<div class="intake-field"><label for="${prefix}-birth">${esc(t("birth"))}</label><input class="input" id="${prefix}-birth" type="date" max="${V.REF_TODAY}" data-intake="birth" value="${esc(S.person.birth)}" required></div>`
      : "";
    const vaccineField = `<div class="intake-field"><label for="${prefix}-vaccine">${esc(t("vaccine"))}</label><select class="input" id="${prefix}-vaccine" data-intake="vaccine"><option value="">${esc(t("chooseVaccine"))}</option>${options()}</select></div>`;
    const selectedVaccines = S.requestedVaccines
      .map(
        (v) =>
          `<button type="button" data-remove-vaccine="${v}" aria-label="${esc(t("remove") + " " + V.TT("v", v))}">${esc(V.TT("v", v))}${icon("close")}</button>`,
      )
      .join("");
    return `${basic ? `<div class="intake-fields">${birthField}${vaccineField}</div>` : vaccineField}
      ${selectedVaccines ? `<div class="vaccine-chips" aria-label="${esc(t("requestedLabel"))}">${selectedVaccines}</div>` : ""}
      <div class="intake-field">
        <label for="${prefix}-notes">${esc(t("notes"))}</label>
        <textarea class="input" id="${prefix}-notes" rows="2" data-intake="notes"${basic ? "" : ` aria-describedby="${prefix}-note-hint"`}>${esc(S.patientNotes)}</textarea>
        ${basic ? "" : `<small id="${prefix}-note-hint">${esc(t("notesHint"))}</small>`}
      </div>`;
  }
  function safetyKeys(vaccine) {
    // dT: tetanus prophylaxis after an injury is allowed (GEN-07), so dT asks about the wound, not post-exposure.
    return [
      "immuno",
      "pregnant",
      ...(vaccine === "dt" ? ["basic_dt", "wound"] : ["postexp"]),
    ];
  }

  // Ask about a prescription only when it can change the answer: a safety gate that a doctor's
  // order can lift (pregnancy, immunodeficiency, autoimmune), post-exposure, a missing basic dT series,
  // under 16, no vaccination record, or the engine says the canton or basic insurance needs a doctor.
  function prescriptionNeeded() {
    const S = state();
    if (S.prescription === true) return true;
    if (["pregnant", "immuno", "basic_dt"].some((key) => S.safety[key] === true)) return true;
    if (S.safety.postexp === true && S.requestedVaccines.some((v) => v !== "dt")) return true;
    if (S.treeFacts?.autoimmune === true || S.treeFacts?.record === "none") return true;
    const age = S.person.birth ? window.VV.ageOn(S.person.birth, S.person.ref) : null;
    if (age != null && age < 16) return true;
    return S.requestedVaccines.some((v) => {
      const r = window.VVX.tree?.result(v);
      return Boolean(r) && (r.layers.insurance.cover === "doctor_order" || ["not_listed", "follow_up_only"].includes(r.layers.canton.reason));
    });
  }

  X.intakeSafetyKeys = safetyKeys;
  X.prescriptionNeeded = prescriptionNeeded;

  function refreshPrescriptionPanel() {
    const form = document.querySelector("#intake-form");
    if (!form) return;
    const html = prescriptionPanel(true);
    const panel = form.querySelector(".prescription-info");
    if (panel) panel.outerHTML = html;
    else if (html) form.querySelector("#select-vaccine-note")?.insertAdjacentHTML("beforebegin", html);
  }

  function prescriptionPanel(editable = false) {
    const S = state();
    if (!S.requestedVaccines.length || !prescriptionNeeded()) return "";
    const rx = window.VV_PRESCRIPTION?.details(S.lang, S.person.ref, S.pharmacyCanton, S.safety.pregnant);
    if (!rx) return "";
    return `<section class="prescription-info" aria-label="${esc(rx.title)}">
      <div class="term-label"><h3>${esc(rx.title)}</h3> ${window.VV_TERMS?.button("prescription", S.lang) || ""}</div>
      <p>${esc(rx.cantonNote)} ${rx.cantonSource ? `<a href="${rx.cantonSource}" target="_blank" rel="noopener noreferrer">${esc(t("source"))}</a>` : ""}</p>
      <p>${esc(rx.coverageNote)} <a href="${rx.coverageSource}" target="_blank" rel="noopener noreferrer">${esc(t("source"))}</a></p>
      <p>${esc(rx.bring)}</p>
      ${editable ? `<label class="home-question"><span>${esc(rx.question)}</span><select class="input" data-prescription-answer>
        ${[[null, "unknown"], [true, "yes"], [false, "no"]].map(([value, key]) =>
          `<option value="${value}" ${(S.prescription ?? null) === value ? "selected" : ""}>${esc(t(key))}</option>`,
        ).join("")}</select></label>` : ""}
    </section>`;
  }

  function homeQuestions() {
    const S = state();
    if (!S.requestedVaccines.length) return "";
    const { SC, T } = window.VV;
    const safety = [...new Set(S.requestedVaccines.flatMap(safetyKeys))];
    // per-vaccine questions from the decision tree (features/tree-questions.js)
    const age = S.person.birth ? window.VV.ageOn(S.person.birth, S.person.ref) : null;
    const doses = (v) => S.entries.some((e) => e.review !== "excluded" && (e.antigens || []).includes(v));
    const treeQuestions = window.VV_TREE_Q.forVaccines(S.requestedVaccines, { age, doses, facts: S.treeFacts || {} });
    const questions = [
      ...safety.map((key) => [
        T("s_" + key),
        "home-safety",
        key,
        S.safety[key],
      ]),
      ...["allergy", "acute"].map((key) => [
        t(key),
        "extra-safety",
        key,
        S.extraSafety[key],
      ]),
    ];
    const TQ = window.VV_TREE_Q;
    const treeRows = treeQuestions.map((q) => {
      const value = S.treeFacts?.[q.fact];
      const options = q.options === "kidney"
        ? [["", t("unknown")], ["none", TQ.label("kidney_none", S.lang)], ["3", TQ.label("kidney_3", S.lang)], ["4", TQ.label("kidney_4", S.lang)]]
        : [["", t("unknown")], ["false", t("no")], ["true", t("yes")]];
      return `<label class="home-question">
        <span>${esc(TQ.label(q.id, S.lang))}</span>
        <select class="input" data-tree-fact="${q.fact}">${options.map(([val, text]) =>
          `<option value="${val}" ${String(value ?? "") === val ? "selected" : ""}>${esc(text)}</option>`).join("")}</select>
      </label>`;
    }).join("");
    return `<fieldset class="home-questions">
      <legend>${esc(t("consultationQuestions"))}</legend>
      <div class="home-questions-actions"><button type="button" class="btn btn-s" data-fill-no="intake">${esc(window.VV.T("fill_no"))}</button></div>
      ${questions
        .map(
          ([label, attribute, key, value]) => `<label class="home-question">
        <span>${esc(label)}</span>
        <select class="input" data-${attribute}="${key}">
          ${[
            [null, "unknown"],
            [false, "no"],
            [true, "yes"],
          ]
            .map(
              ([answer, text]) =>
                `<option value="${answer}" ${answer === value ? "selected" : ""}>${esc(t(text))}</option>`,
            )
            .join("")}
        </select>
      </label>`,
        )
        .join("")}
      ${treeRows}
      <label class="notes-reviewed" ${S.patientNotes ? "" : "hidden"}><input type="checkbox" data-notes-reviewed ${S.notesReviewed ? "checked" : ""} ${S.patientNotes ? "" : "disabled"}>${esc(t("notesReviewed"))}</label>
    </fieldset>`;
  }

  const manualButton = () => `<button type="button" class="btn btn-secondary" data-manual-booklet>${icon("edit")}${esc(t("manualEntry"))}</button>`;

  function openManualBooklet() {
    const V = window.VV;
    const dialog = document.querySelector("#manual-booklet-dialog");
    const products = [...new Set(Object.values(V.SC.dictionary).map(([product]) => product))].sort();
    dialog.innerHTML = `<form id="manual-booklet-form" class="sheet-in" autocomplete="off">
      <h2 id="manual-booklet-heading">${esc(t("manualEntry"))}</h2>
      <label class="intake-field">${esc(V.T("field_vaccine"))}<input autofocus class="input" name="product" list="booklet-products" required maxlength="90"></label>
      <datalist id="booklet-products">${products.map((product) => `<option value="${esc(product)}"></option>`).join("")}</datalist>
      <label class="intake-field">${esc(V.T("field_date"))}<input class="input" name="date" required maxlength="12" placeholder="${esc(V.T("field_date_ph"))}"></label>
      <details><summary>${esc(V.T("field_dose"))}, ${esc(V.T("field_batch"))}</summary>
        <div class="intake-fields">
          <label class="intake-field">${esc(V.T("field_dose"))}<input class="input" name="dose" maxlength="30"></label>
          <label class="intake-field">${esc(V.T("field_batch"))}<input class="input" name="batch" maxlength="40"></label>
        </div>
      </details>
      <p id="manual-booklet-error" role="alert" hidden></p>
      <div class="sheet-actions">
        <button type="button" class="btn" data-manual-done>${esc(V.T("close"))}</button>
        <button type="submit" class="btn" name="another">${esc(V.T("add_entry"))}</button>
        <button type="submit" class="btn btn-primary">${esc(V.T("confirm"))}</button>
      </div>
    </form>`;
    dialog.showModal();
    dialog.addEventListener("close", () => {
      V.render();
      document.querySelector("[data-manual-booklet]")?.focus();
    }, { once: true });
  }

  document.addEventListener("submit", (event) => {
    if (event.target.id !== "manual-booklet-form") return;
    event.preventDefault();
    const form = event.target;
    const V = window.VV;
    const error = form.querySelector("#manual-booklet-error");
    const values = Object.fromEntries(new FormData(form));
    const invalid = V.storeManualDose(values);
    if (invalid) {
      error.textContent = V.T(invalid === "date" ? "field_date_err" : "not_recognised");
      error.hidden = false;
      form.elements[invalid].focus();
      return;
    }
    V.announce(V.T("st_confirmed"));
    if (event.submitter?.name !== "another") form.closest("dialog").close();
    else {
      error.hidden = true;
      form.reset();
      form.elements.product.focus();
    }
  });

  document.addEventListener("click", (event) => {
    const fillNo = event.target.closest("[data-fill-no]");
    if (fillNo) {
      const V = window.VV;
      const S = state();
      X.invalidateAssessment();
      if (fillNo.dataset.fillNo === "intake") {
        document.querySelectorAll("#intake-form [data-home-safety], #intake-form [data-home-fact], #intake-form [data-extra-safety], #intake-form [data-tree-fact], #intake-form [data-prescription-answer]").forEach((field) => {
          field.value = "false";
          if (field.dataset.homeSafety) S.safety[field.dataset.homeSafety] = false;
          if (field.dataset.homeFact) S.facts[field.dataset.homeFact] = false;
          if (field.dataset.extraSafety) S.extraSafety[field.dataset.extraSafety] = false;
          if (field.dataset.treeFact) {
            S.treeFacts ||= {};
            S.treeFacts[field.dataset.treeFact] = field.dataset.treeFact === "kidney_stage" ? "none" : false;
            if (field.dataset.treeFact === "kidney_stage") field.value = "none";
          }
          if (field.hasAttribute("data-prescription-answer")) S.prescription = false;
        });
        refreshPrescriptionPanel();
        X.tree?.assess?.().then(() => V.render());
      } else {
        document.querySelectorAll("#view-facts [data-fact]").forEach((field) => { S.facts[field.dataset.fact] = false; field.checked = field.value === "false"; });
        document.querySelectorAll("#view-facts [data-safety]").forEach((field) => { S.safety[field.dataset.safety] = false; field.checked = field.value === "false"; });
        document.querySelectorAll("#view-facts [data-extra-safety]").forEach((field) => { S.extraSafety[field.dataset.extraSafety] = false; field.value = "false"; });
        X.tree?.assess?.().then(() => V.render());
      }
      return;
    }
    const open = event.target.closest("[data-manual-booklet]");
    if (open && state().phase !== "reading") openManualBooklet();
    event.target.closest("[data-manual-done]")?.closest("dialog").close();
  });

  // No booklet with the patient: show the advice, in the patient's language, to hand over at the counter.
  function openNoBooklet(lang) {
    const dialog = document.querySelector("#no-booklet-dialog");
    const nb = window.VV_NO_BOOKLET;
    const names = { de: "Deutsch", fr: "Français", it: "Italiano", en: "English" };
    dialog.innerHTML = `<div class="sheet-in">
      <label class="no-booklet-lang">${esc(nb.text(lang).language)}
        <select class="input" data-no-booklet-lang>${Object.entries(names).map(([code, name]) => `<option value="${code}" ${code === lang ? "selected" : ""}>${name}</option>`).join("")}</select>
      </label>
      ${nb.html(lang, "h2", 'id="no-booklet-heading"')}
      <div class="sheet-actions"><button type="button" class="btn btn-primary" data-no-booklet-close>${esc(nb.text(lang).close)}</button></div>
    </div>`;
    if (!dialog.open) dialog.showModal();
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-no-booklet]")) openNoBooklet(state().lang);
    if (event.target.closest("[data-no-booklet-close]")) document.querySelector("#no-booklet-dialog").close();
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-no-booklet-lang]")) openNoBooklet(event.target.value);
  });

  X.bookletText = t;
  X.scanSummaryText = () => {
    const sum = state().scanSummary;
    if (!sum) return "";
    const fill = (k, v) => t(k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? "");
    return `${fill("scanDone", { rows: sum.rows, s: sum.seconds ?? "–" })} ${
      sum.check ? fill("scanCheck", { n: sum.check }) : state().notes ? t("reviewRequired") : t("scanAllClear")
    }`;
  };

  function bookletPanel() {
    const S = state();
    const { T } = window.VV;
    const reading = S.phase === "reading";
    const demoReading = reading && S.demoFlow;
    const pending = S.entries.filter((entry) => entry.review === "open");
    const needsReview =
      Boolean(S.notes) || pending.some(window.VVX.requiresPhotoReview);
    const canConfirm = !needsReview && pending.length > 0;
    const accept = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";
    const camera = `<button type="button" class="btn btn-secondary" data-booklet-camera>${esc(t("camera"))}</button>`;
    const file = (label, mode, css = "", attributes = "") =>
      `<label class="btn ${css}" data-booklet-upload>${esc(label)}<input type="file" accept="${accept}" class="sr-only" data-booklet-file="${mode}" ${attributes}></label>`;

    const drop = S.photo
      ? `<div class="booklet-drop loaded" id="drop" ${demoReading ? `data-demo-stage="${demoStep}" style="--demo-duration:${demoLength}ms;--demo-elapsed:${Math.round(performance.now() - demoStarted)}ms"` : ""}>
          <img src="${esc(S.photo)}" alt="${esc(S.ownPhoto || S.demoFlow ? S.photoName : t("sample"))}">
          ${demoReading ? `<span class="demo-frame" aria-hidden="true"><span class="scan-beam"></span></span>${demoScanControls()}` : reading ? `<span class="scan-beam" aria-hidden="true"></span><div class="scan-message" role="status">${esc(t("readingBooklet"))}<button type="button" class="btn btn-s" data-cancel-intake-demo>${esc(T("cancel"))}</button></div>` : ""}
        </div>
        <div class="photo-caption"><span>${esc(S.ownPhoto || S.demoFlow ? S.photoName : t("sample"))}</span></div>
        ${S.pages.length > 1 ? `<ol class="page-thumbs" aria-label="${esc(T("pages"))}">${S.pages.map((page, index) => `<li><button type="button" data-page="${index}" aria-pressed="${index === S.page}" aria-label="${esc(T("page_n", { n: index + 1 }))}"><img src="${esc(page.url)}" alt=""><span>${index + 1}</span></button></li>`).join("")}</ol>` : ""}
        ${
          !reading
            ? `<div class="upload-actions photo-controls">
          ${file(t("addPage"), "add", "btn-secondary", "multiple")}
          ${camera}
          ${file(t("replace"), "replace", "btn-secondary")}
          <button type="button" class="btn btn-secondary" data-remove-booklet>${esc(t("removePage"))}</button>
        </div>`
            : ""
        }`
      : `<div class="booklet-drop" id="drop">
          <img src="assets/booklet-neutral.svg" alt="" width="64" height="72">
          <div class="upload-actions">${file(t("upload"), "add", "", "multiple")}${camera}${manualButton()}</div>
          <small>${esc(t("drop"))}</small>
        </div>
        <button type="button" class="link-btn no-booklet-link" data-no-booklet>${esc(window.VV_NO_BOOKLET.text(S.lang).counterLink)}</button>`;

    const check = canConfirm
      ? `<ul class="scan-entries">${pending.map((entry) => `<li><span>${esc(entry.product_name || entry.raw_text)}</span><time datetime="${esc(entry.date)}">${esc(window.VV.fmtDate(entry.date, "day"))}</time></li>`).join("")}</ul>`
      : "";
    const showReview = (!reading && S.photo) || S.entries.length > 0;
    return `<div class="intake-right">
      <section class="booklet-module" aria-labelledby="upload-title">
        <h2 id="upload-title">${esc(t("booklet"))}</h2>
        ${drop}
        <p id="booklet-scanner-status" class="booklet-scanner-status" role="status" data-state="${esc(S.scannerConnection || "")}">${S.scannerConnection ? esc(t(S.scannerConnection)) : ""}</p>
        ${S.photo && !reading ? `<div class="booklet-manual-action">${manualButton()}</div>` : ""}
        ${S.entries.some((entry) => entry._manual && entry.review === "confirmed") ? `<ul class="scan-entries manual-booklet-list">${S.entries.filter((entry) => entry._manual && entry.review === "confirmed").map((entry) => `<li><span>${esc(entry.product_name)}</span><time datetime="${esc(entry.date)}">${esc(window.VV.fmtDate(entry.date, entry.date_precision))}</time></li>`).join("")}</ul>` : ""}
      </section>
      ${S.scanSummary && !reading && S.phase === "done" ? `<p class="inline-note scan-summary" role="status">${esc(X.scanSummaryText())}</p>` : ""}
      ${S.photoMessage ? `<p class="inline-note" role="alert">${esc(t(S.photoMessage))}${S.photoDetail ? `<br><small class="scan-error-detail">${esc(S.photoDetail)}</small>` : ""}</p>` : ""}
      ${
        showReview && !reading
          ? `<div class="booklet-check">
        ${pending.length && needsReview ? `<p>${esc(t("reviewRequired"))}</p>` : ""}
        ${check}
        <div class="summary-actions">
          ${canConfirm ? `<button type="button" class="btn btn-primary" data-accept-booklet>${esc(t("confirmEntries"))}</button>` : ""}
          ${S.ownPhoto && S.phase !== "done" ? `<button type="button" class="btn btn-primary" data-scan-booklet>${esc(t("readBooklet"))}</button>` : ""}
          ${S.photo && !S.ownPhoto && S.phase === "loaded" && !S.entries.length ? `<button type="button" class="btn btn-primary" data-intake-demo>${esc(t("scan"))}</button>` : ""}
          ${S.entries.length ? `<button type="button" class="btn" data-intake-review>${esc(t("openReview"))}</button>` : ""}
        </div>
      </div>`
          : ""
      }
    </div>`;
  }

  X.capture = (view) => {
    const S = state();
    const V = window.VV;
    const locked = S.phase === "reading";
    view.innerHTML = `<div class="intake">
      <header class="intake-header">
        <h1 id="h-photo">${esc(t("title"))}</h1>
        <div class="intake-header-actions">
          <div class="queue-float">
            <button type="button" id="queue-bubble" class="queue-bubble" aria-expanded="false" aria-controls="pharmacy-queue" aria-label="${esc(queueT("bubble"))}" title="${esc(queueT("bubble"))}">${window.VV.ic("person", "ic")}<span class="queue-bubble-count" data-queue-bubble-count>0</span></button>
            <section id="pharmacy-queue" class="queue-panel queue-popover" aria-labelledby="queue-title" hidden></section>
          </div>
          <button class="btn-demo tour-eye" type="button" data-full-tour title="${esc(t("tour55"))}" aria-label="${esc(t("tour55"))}"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 5.2 5.2"/><path d="M6.8 10.5s1.4-2.2 3.7-2.2 3.7 2.2 3.7 2.2-1.4 2.2-3.7 2.2-3.7-2.2-3.7-2.2Z"/><circle cx="10.5" cy="10.5" r="1.1" fill="currentColor" stroke="none"/></svg></button>
          <button class="btn-demo" type="button" data-intake-demo title="${esc(t("demo"))}" aria-label="${esc(t("demo"))}" ${locked ? "disabled" : ""}>${icon("reading")}</button>
        </div>
      </header>
      ${homeResult()}
      <div id="software-update-notice"></div>
      <div class="intake-grid${S.photo ? " has-photo" : ""}">
        <form class="intake-panel" id="intake-form">
          <h2>${esc(t("patient"))}</h2>
          ${S.kioskReference ? `<p class="intake-queue-reference">${esc(queueT("kiosk"))} ${esc(S.kioskReference.kiosk)}, ${esc(S.kioskReference.number)}</p>` : ""}
          ${contextFields("start")}
          ${homeQuestions()}
          ${prescriptionPanel(true)}
          <p id="select-vaccine-note" class="inline-note" hidden>${esc(t("emptyRequest"))}</p>
          <div class="intake-cta"><button class="btn btn-primary" type="submit" ${locked ? "disabled" : ""}>${esc(t("showAssessment"))}${icon("next-action")}</button></div>
        </form>
        ${bookletPanel()}
      </div>
      <div class="intake-map" aria-hidden="true">${V.swissMap(null, "bg")}</div>
    </div>`;
    X.mountQueue?.();
    X.mountUpdates?.();
  };
  X.backToIntakeLabel = () => t("backToIntake");
  function renderSidebarToggle() {
    const button = document.getElementById("sidebar-toggle");
    const collapsed = document.documentElement.hasAttribute(
      "data-sidebar-collapsed",
    );
    const label = t(collapsed ? "expandSidebar" : "collapseSidebar");
    button.setAttribute("aria-expanded", String(!collapsed));
    button.setAttribute("aria-label", label);
    button.title = label;
  }
  X.factsExtras = (v) => {
    const S = state();
    const panel = document.createElement("section");
    panel.className = "card extra-facts";
    panel.innerHTML = `<h2>${esc(t("extra"))}</h2>${contextFields("facts", false)}${[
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
      ...safetyKeys(v).map((key) => S.safety[key]),
      ...Object.values(S.extraSafety),
    ];
    const safetyBlock = safetyValues.some((value) => value === true);
    const safetyKnown = safetyValues.every((value) => value === false);
    const age = S.person.birth ? V.ageOn(S.person.birth, S.person.ref) : null;
    const doses = (x) => S.entries.some((e) => e.review !== "excluded" && (e.antigens || []).includes(x));
    const vaccineFacts = window.VV_TREE_Q.forVaccines([v], { age, doses, facts: S.treeFacts || {} });
    const factsKnown = vaccineFacts.every(
      (q) => S.treeFacts?.[q.fact] != null,
    );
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
    // the engine's medical layer when it answered; the demo table otherwise
    const medicalKnown = L.tree
      ? L.tree.layers.medical.status !== "info_missing"
      : S.demoFlow && !S.assessmentDirty && !["info_missing"].includes(L.med);
    const kind =
      safetyBlock || cantonBlock
        ? "refer"
        : !safetyKnown ||
            !historyKnown ||
            !factsKnown ||
            !contextKnown ||
            !cantonKnown ||
            !medicalKnown
          ? "missing"
          : ["none", "ok"].includes(L.verdict)
            ? "notNeeded"
            : "candidate";
    // With an answer from /api/decision, its outcome decides. CONFIRM is not missing patient data:
    // every question is answered and one check is left for the pharmacist (e.g. canton TI, where only
    // pharmaSuisse confirms the permission). Only ASK (or no answer yet) means "Needs information".
    const outcome = L.tree?.outcome;
    const treeKind = !outcome
      ? "missing"
      : outcome === "DOCTOR"
        ? "refer"
        : outcome === "NOT_NOW" || (outcome === "GO" && !L.tree.action_due)
          ? "notNeeded"
          : outcome === "GO" && contextKnown
            ? "candidate"
            : outcome === "CONFIRM" && contextKnown
              ? "toConfirm"
              : "missing";
    const finalKind = X.tree ? treeKind : kind;
    return {
      v,
      kind: finalKind,
      L,
      insurance: X.tree?.coverText?.(L) || null,
      checks: [
        { label: t("confirmAge"), ok: !!S.person.birth && !!S.person.canton },
        { label: t("history"), ok: historyKnown },
        { label: t("safety"), ok: safetyKnown },
        ...(vaccineFacts.length
          ? [{ label: V.T("questions"), ok: factsKnown }]
          : []),
        { label: t("location"), ok: cantonKnown },
        { label: t("context"), ok: contextKnown },
        { label: V.T("l_medical"), ok: medicalKnown },
      ],
      next:
        finalKind === "toConfirm"
          ? t("toConfirmNext").replace("{check}", X.tree.why(L.tree.reason))
          : t(
              finalKind === "refer"
                ? "referNext"
                : finalKind === "missing"
                  ? "missingNext"
                  : "candidateNext",
            ),
    };
  };
  const checkHtml = (r) =>
    `<article class="request-card"><h3>${esc(window.VV.TT("v", r.v))}</h3><p class="request-next"><strong>${esc(t(r.kind))}</strong></p>${r.insurance ? `<p class="request-insurance">${esc(t("insurance"))}: <strong>${esc(r.insurance)}</strong></p>` : ""}<ul class="requirement-list">${r.checks.map((c) => `<li>${icon(c.ok ? "state-confirmed" : "state-unknown")}<span>${esc(c.label)}: ${esc(t(c.ok ? "confirmed" : "missing"))}</span></li>`).join("")}</ul><p class="request-next">${esc(r.next)}</p></article>`;
  function homeResult() {
    const S = state();
    if (!S.results || !S.requestedVaccines.length || S.assessmentDirty)
      return "";
    return `<section class="home-result" aria-labelledby="home-result-title"><h2 id="home-result-title" tabindex="-1">${esc(t("homeResult"))}</h2><div class="home-result-vaccines">${S.requestedVaccines
      .map((v) => {
        const r = X.requestCheck(v);
        return `<article class="home-vaccine is-${r.kind}"><div><h3>${esc(window.VV.TT("v", v))}</h3><p>${icon(r.kind === "candidate" || r.kind === "notNeeded" ? "state-confirmed" : r.kind === "toConfirm" ? "state-pending" : r.kind === "refer" ? "warning" : "state-unknown")}<strong>${esc(t(r.kind === "candidate" ? "homeEligible" : r.kind))}</strong></p></div><span>${esc(r.kind === "candidate" ? t("homeConfirm") : r.kind === "toConfirm" ? r.next : r.L.tree ? X.tree.next(r.L) : r.next)}</span>${r.insurance ? `<span class="home-insurance">${icon("coverage")}${esc(t("insurance"))}: ${esc(r.insurance)}</span>` : ""}</article>`;
      })
      .join(
        "",
      )}</div>${X.tree?.questions(S.requestedVaccines) || ""}<div class="home-result-actions"><button class="btn" type="button" data-open-receipt>${icon("coverage")}${esc(t("viewReceipt"))}</button><a href="#results">${esc(t("fullAssessment"))}${icon("next-action")}</a></div></section>`;
  }
  const originalResults = X.renderResults;
  X.renderResults = (v) => {
    originalResults(v);
    const S = state();
    const section = document.createElement("section");
    section.className = "requested-summary";
    section.innerHTML = `<h2>${esc(t("requested"))}</h2>${S.requestedVaccines.length ? S.requestedVaccines.map((x) => checkHtml(X.requestCheck(x))).join("") : `<p>${esc(t("emptyRequest"))}</p>`}<div class="summary-actions"><a class="btn" href="#photo">${esc(t("forms"))}</a><button type="button" class="btn" data-open-receipt ${S.requestedVaccines.length ? "" : "disabled"}>${icon("coverage")}${esc(t("receipt"))}</button></div>`;
    section.insertAdjacentHTML("beforeend", planHtml(true));
    v.querySelector(".page")?.prepend(section);
  };
  X.learningLabel = () => t("learning");
  function learningLibrary() {
    const V = window.VV;
    const rules = window.TEAM.rules.filter((rule) => rule.vaccine === topic || rule.vaccine === "all");
    const topicName = V.TT("v", topic);
    const layers = ["l_safety", "l_medical", "l_canton", "l_okp"];
    return `<div class="learning-library">
        <div class="learning-rules">
          <h2>${esc(topicName)}</h2>
          ${layers.map((key, layer) => {
            const records = rules.filter((rule) => rule.layer === layer);
            const term = layer === 2 ? "canton" : layer === 3 ? "insurance" : "";
            return `<div class="learning-section-group"><details class="learning-section"><summary>${icon(["warning", "clinical", "canton", "coverage"][layer])}
              <span>${esc(V.T(key))}</span><small>${records.length}</small></summary>
              ${records.length ? records.map((rule) => {
                const doc = window.TEAM.documents.find(({ id }) => id === rule.doc);
                return `<article class="learning-rule">
                  <h3>${esc(rule.rule)}</h3><p>${esc(rule.quote || t("noRules"))}</p>
                  <footer>${esc(doc?.title || rule.doc || "—")}${rule.page ? ", p. " + esc(rule.page) : ""}
                    ${X.srcLink?.(rule.doc, rule.page) || ""}</footer></article>`;
              }).join("") : `<p class="learning-empty">${esc(t("noRules"))}</p>`}
            </details>${term ? window.VV_TERMS?.button(term, V.S.lang) || "" : ""}</div>`;
          }).join("")}
          <p class="learning-empty">${esc(t("draft"))}</p>
        </div>
        <aside class="learning-reference">
          <details open><summary>${esc(t("lesson"))}</summary><p>${esc(t("lessonText"))}</p></details>
          ${X.hasBrandComparison?.(topic) ? `<details><summary>${esc(X.compareCaption())}</summary>${X.brandComparison(topic)}</details>` : ""}
        </aside>
      </div>`;
  }
  X.learning = (view) => {
    const V = window.VV;
    view.innerHTML = `<div class="page learning-page">
      <header class="learning-header"><h1 id="h-learning">${esc(t("learningTitle"))}</h1>
        <label for="learning-topic">${esc(t("topic"))}
          <select class="input" id="learning-topic">${X.VACCINES.map((id) => `<option value="${id}" ${id === topic ? "selected" : ""}>${esc(V.TT("v", id))}</option>`).join("")}</select>
        </label>
      </header>
      <div class="learning-layout"><div class="learning-chat-slot" id="learning-chat-slot"></div>${learningLibrary()}</div>
    </div>`;
    X.learningChat?.mount(view.querySelector("#learning-chat-slot"), topic);
  };
  function followUpPlan() {
    const S = state();
    return S.requestedVaccines
      .map((vaccine) => {
        const result = X.requestCheck(vaccine);
        const item = S.results?.items.find(
          (entry) => entry.vaccine === vaccine,
        );
        // Dates come from /api/decision, only for a settled outcome.
        const date =
          ["candidate", "toConfirm", "notNeeded"].includes(result.kind)
            ? item?.next_due || null
            : null;
        return { ...result, date };
      })
      .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  }

  function dateLabel(item) {
    return t(
      item.date
        ? "exampleDate"
        : item.kind === "notNeeded"
          ? "noDateNeeded"
          : "dateNeeded",
    );
  }

  function planHtml(planningLink = false) {
    const V = window.VV;
    const entries = followUpPlan();
    if (!entries.length) return "";
    return `<section class="follow-up-plan">
      <h2>${esc(t("planTitle"))}</h2>
      <ul>${entries
        .map(
          (entry) => `<li>
        <div class="plan-date">${
          entry.date
            ? `<time datetime="${esc(entry.date)}">${esc(V.fmtDate(entry.date, "day"))}</time><small>${esc(dateLabel(entry))}</small>`
            : `<span>${esc(dateLabel(entry))}</span>`
        }</div>
        <div><h3>${esc(V.TT("v", entry.v))}</h3><p class="plan-status">${esc(t(entry.kind))}</p><p>${esc(entry.next)}</p>${planningLink ? `<button type="button" class="link-btn" data-plan-vaccine="${entry.v}" data-plan-month="${esc(entry.date?.slice(0, 7) || "")}">Plan stock</button>` : ""}</div>
      </li>`,
        )
        .join("")}</ul>
    </section>`;
  }

  // Where the check took place (Alberto, 5 Dec): pharmacy from the profile, canton from settings.
  const PLACE_L = { de: "Ort der Beratung", fr: "Lieu de la consultation", it: "Luogo della consulenza", en: "Place of consultation" };
  function placeLines() {
    const S = state(), V = window.VV, p = X.profileInfo?.() || { name: X.profileName?.() };
    const c = S.pharmacyCanton;
    return [p.name, p.address, [p.postal, p.city].filter(Boolean).join(" "), c ? `${c}, ${(V.CANTON_NAMES[c] || "").split(" / ")[0]}` : "", p.phone, p.hours].filter(Boolean);
  }
  function placeHtml() {
    const S = state(), [name, ...rest] = placeLines();
    return `<section class="ticket-place">${icon("canton")}<div><h3>${esc(PLACE_L[S.lang] || PLACE_L.en)}</h3><p class="ticket-place-name">${esc(name || "")}</p>${rest.map((l) => `<p>${esc(l)}</p>`).join("")}</div></section>`;
  }
  function receiptText() {
    const S = state(),
      V = window.VV;
    return [
      t("receiptTitle"),
      t("receiptHint"),
      "",
      `${PLACE_L[S.lang] || PLACE_L.en}:`,
      ...placeLines().map((l) => `  ${l}`),
      ...(S.demoFlow ? [t("receiptDemo")] : []),
      "",
      `${t("visit")}: ${S.person.ref}`,
      `${t("birth")}: ${S.person.birth || "—"}`,
      `${t("canton")}: ${S.person.canton || "—"}`,
      "",
      t("planTitle"),
      ...followUpPlan().flatMap((r) => {
        return [
          V.TT("v", r.v),
          r.date
            ? `${V.fmtDate(r.date, "day")}, ${dateLabel(r)}`
            : dateLabel(r),
          t(r.kind),
          ...(r.insurance ? [`${t("insurance")}: ${r.insurance}`] : []),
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
  X.receiptText = receiptText; // the downloadable receipt (also read by tests)
  const PATIENT_GUIDE =
    "https://www.bag.admin.ch/en/vaccinations-and-prevention";
  X.patientGuideUrl = PATIENT_GUIDE;
  const ticketLabels = {
    en: {
      scan: "Scan for official vaccination information",
      provider: "Federal Office of Public Health",
      pending: "To clarify",
      ready: "Reviewed",
      count: "Vaccines to discuss",
    },
    de: {
      scan: "Offizielle Impfinformationen öffnen",
      provider: "Bundesamt für Gesundheit",
      pending: "Zu klären",
      ready: "Geprüft",
      count: "Impfungen zur Besprechung",
    },
    fr: {
      scan: "Scanner pour les informations officielles",
      provider: "Office fédéral de la santé publique",
      pending: "À clarifier",
      ready: "Vérifié",
      count: "Vaccins à discuter",
    },
    it: {
      scan: "Scansiona per informazioni ufficiali",
      provider: "Ufficio federale della sanità pubblica",
      pending: "Da chiarire",
      ready: "Verificato",
      count: "Vaccini da discutere",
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
    d.innerHTML = `<div class="ticket-paper"><header class="ticket-head"><div class="ticket-brand"><img src="assets/brand/vaxverify-mark-on-navy.svg" alt="" width="28" height="28"><span>Vax Verify</span><span class="ticket-date">${esc(V.fmtDate(S.person.ref, "day"))}</span></div><h2 id="receipt-title">${esc(t("receiptTitle"))}</h2><div class="ticket-meta"><div><span>${esc(t("birth"))}</span><strong>${esc(V.fmtDate(S.person.birth, "day") || "—")}</strong></div><div><span>${esc(t("canton"))}</span><strong>${esc(S.person.canton || "—")}</strong></div><div><span>${esc(copy.count)}</span><strong>${S.requestedVaccines.length}</strong></div></div></header>
    <div class="ticket-body"><p class="ticket-disclaimer">${icon("info")}${esc(t("receiptHint"))} ${S.demoFlow ? esc(t("receiptDemo")) : ""}</p>
    ${placeHtml()}
    ${prescriptionPanel()}
    ${planHtml()}
    ${S.requestedVaccines
      .map((v) => {
        const r = X.requestCheck(v);
        return `<section class="ticket-vaccine"><div class="ticket-vaccine-heading">${X.agGlyph(v, "ic ic-l")}<h3>${esc(V.TT("v", v))}</h3></div><p class="ticket-verdict">${esc(t(r.kind))}</p>${r.insurance ? `<p class="ticket-insurance">${esc(t("insurance"))}: <strong>${esc(r.insurance)}</strong></p>` : ""}<div class="ticket-checks">${r.checks.map((c) => `<span class="ticket-check ${c.ok ? "is-reviewed" : ""}">${icon(c.ok ? "state-confirmed" : "state-unknown")}<span>${esc(c.label)}<small>${esc(c.ok ? copy.ready : copy.pending)}</small></span></span>`).join("")}</div></section>`;
      })
      .join("")}
    ${S.patientNotes ? `<section class="ticket-notes"><h3>${esc(t("notes"))}</h3><p>${esc(S.patientNotes)}</p></section>` : ""}
    <section class="ticket-guide"><div><h3>${esc(copy.scan)}</h3><a href="${PATIENT_GUIDE}" target="_blank" rel="noopener noreferrer">bag.admin.ch</a><small>${esc(copy.provider)}</small></div><a class="ticket-qr" href="${PATIENT_GUIDE}" target="_blank" rel="noopener noreferrer" aria-label="${esc(copy.scan)}">${X.ticketQr()}</a></section></div></div>
    <div class="summary-actions"><button class="btn" type="button" data-receipt-download>${esc(t("download"))}</button><button class="btn" type="button" data-receipt-print>${icon("coverage")}${esc(t("print"))}</button><form method="dialog"><button class="btn btn-primary">${esc(t("close"))}</button></form></div>`;
    d.showModal();
    d.scrollTop = 0;
  }
  X.renderProfile = () => {
    renderSidebarToggle();
    const S = state(),
      V = window.VV;
    const p = document.getElementById("pharmacy-profile");
    if (!p) return;
    p.innerHTML = `<a class="pharmacy-avatar" href="#pharmacy" data-profile-settings aria-label="Edit pharmacy profile"><img class="pharmacy-emblem" src="assets/brand/start-pharmacy.svg" alt="" width="48" height="48"></a><div class="pharmacy-identity"><a href="#pharmacy" class="pharmacy-name" data-profile-settings>${esc(X.profileName?.() || "START Pharmacy")}</a><div class="pharmacy-location">${icon("canton")}<a href="#pharmacy" data-edit-canton class="pharmacy-canton-txt" aria-label="${esc(t("changeCanton"))}">${esc(V.CANTON_NAMES[S.pharmacyCanton]?.split(" / ")[0] || S.pharmacyCanton)}</a></div></div>`;
  };
  const oldInit = X.init;
  X.init = () => {
    oldInit?.();
    const S = state();
    const canton = X.savedCanton?.();
    if (window.VV.CANTONS.includes(canton))
      S.pharmacyCanton = S.person.canton = canton;
    Object.assign(window.I18N.en, {
      step_photo: "Patient intake",
      step_facts: "Safety & details",
      step_ask: "Quick question",
      next_person: "Next patient",
      svc_ready: "Session data stays local",
    });
    for (const lang of ["de", "fr", "it"]) {
      window.I18N[lang].step_ask = window.I18N[lang].tab_ask;
    }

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
    X.cancelBookletWork();
    clearDemoTimers();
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
      reviewed.closest("label").hidden = !target.value;
    }
  });
  document.addEventListener("change", (ev) => {
    const q = ev.target,
      S = state(),
      V = window.VV;

    if (q.id === "pharmacy-canton") {
      X.invalidateAssessment();
      S.pharmacyCanton = q.value;
      X.saveCanton?.(q.value);
      S.person.canton = q.value;
      V.render();
      document.getElementById("pharmacy-canton")?.focus();
      return;
    }
    if (q.hasAttribute("data-prescription-answer")) {
      S.prescription = JSON.parse(q.value);
      return;
    }
    if (q.id === "ui-language") {
      S.lang = q.value;
      renderSidebarToggle();
      V.render();
      return;
    }
    const k = q.dataset.intake;
    if (k === "birth") {
      S.person.birth = q.validity.valid ? q.value : "";
      refreshPrescriptionPanel();
      return;
    }
    if (k === "canton") {
      S.person.canton = q.value;
      return;
    }
    if (k === "vaccine" && q.value) {
      X.invalidateAssessment();
      if (!S.requestedVaccines.includes(q.value))
        S.requestedVaccines.push(q.value);
      V.render();
      document.querySelector(`[data-intake="vaccine"]`)?.focus();
      return;
    }
    if (q.dataset.homeSafety) {
      S.safety[q.dataset.homeSafety] = JSON.parse(q.value);
      X.invalidateAssessment();
      refreshPrescriptionPanel();
      return;
    }
    if (q.dataset.homeFact) {
      S.facts[q.dataset.homeFact] = JSON.parse(q.value);
      X.invalidateAssessment();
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

      }
      return;
    }
    if (ev.target.id !== "intake-form") return;
    ev.preventDefault();
    const S = state();
    const V = window.VV;
    if (!S.requestedVaccines.length) {
      V.announce(t("emptyRequest"));
      const error = document.querySelector("#select-vaccine-note");
      error.hidden = false;
      document.querySelector("#start-vaccine").focus();
      return;
    }

    if (S.phase === "reading") return;
    if (S.entries.some((entry) => entry.review === "open")) {
      V.announce(t("bookletNotReviewed"));
      (
        document.querySelector("[data-accept-booklet]") ||
        document.querySelector("[data-intake-review]")
      )?.focus();
      return;
    }
    S.manualIntake = !S.photo && !S.demoFlow;
    V.computeResults();
    V.render();
    V.announce(t("homeResult"));
    document.querySelector("#home-result-title")?.focus();
  });
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-edit-canton]")) {
      ev.preventDefault();
      window.VV.setView("pharmacy", { focus: false });
      document.getElementById("pharmacy-canton")?.focus();
      return;
    }
    if (ev.target.closest("#sidebar-toggle")) {
      document.documentElement.toggleAttribute("data-sidebar-collapsed");
      renderSidebarToggle();
      if (window.VV.S.view === "review") {
        setTimeout(window.VV.fitReview, 200);
      }
      return;
    }
    const b = ev.target.closest(
      "[data-intake-demo],[data-skip-demo],[data-cancel-intake-demo],[data-intake-review],[data-scan-booklet],[data-remove-booklet],[data-accept-booklet],[data-remove-vaccine],[data-open-receipt],[data-receipt-download],[data-receipt-print]",
    );
    if (!b) return;
    const S = state(),
      V = window.VV;
    if (b.hasAttribute("data-intake-demo")) {
      if (
        !S.demoFlow &&
        hasPatientConsultationData(S) &&
        !window.confirm(t("replaceWithDemo"))
      ) return;
      V.resetAll();
      state();
      V.loadSample();
      S.demoFlow = true;
      X.startQueueDemo?.();
      X.resetUpdateDemo?.();
      V.fillSample();
      if (!S.requestedVaccines.length) S.requestedVaccines = ["influenza"];
      S.phase = "reading";
      demoStep = 0;
      demoStarted = performance.now();
      if (window.VV_MOTION?.reduced()) {
        completeDemo(true);
      } else {
        V.render();
        document.querySelector("[data-skip-demo]")?.focus({ preventScroll: true });
        demoTimers = [
          setTimeout(() => markDemoStep(1), 590),
          setTimeout(() => markDemoStep(2), 2290),
          setTimeout(() => completeDemo(document.activeElement?.matches("[data-skip-demo]")), demoLength),
        ];
      }
      return;
    }
    if (b.hasAttribute("data-skip-demo")) {
      completeDemo(true);
      return;
    }
    if (b.hasAttribute("data-cancel-intake-demo")) {
      clearDemoTimers();
      if (S.demoFlow) X.stopQueueDemo?.();
      X.cancelBookletScan();
      S.phase = "loaded";
      V.render();
      document.querySelector("[data-intake-demo]")?.focus({ preventScroll: true });
      return;
    }
    if (b.hasAttribute("data-intake-review")) {
      // never invent a blank "Row 1 / no date / not recognised" entry: with nothing read yet,
      // the pharmacist enters doses in the manual dialog (product + date are validated there)
      if (S.entries.length) V.setView("review");
      else openManualBooklet();
      return;
    }
    if (b.hasAttribute("data-scan-booklet")) {
      void X.scanBooklet();
      return;
    }
    if (b.hasAttribute("data-remove-booklet")) {
      X.removeBookletPage();
      (
        document.querySelector("[data-remove-booklet]") ||
        document.querySelector("[data-booklet-file]")
      )?.focus();
      return;
    }
    if (b.hasAttribute("data-accept-booklet")) {
      if (
        S.notes ||
        !S.entries.length ||
        S.entries.some(
          (entry) => entry.review === "open" && X.requiresPhotoReview(entry),
        )
      )
        return;
      for (const entry of S.entries)
        if (entry.review === "open") entry.review = "confirmed";
      V.render();
      document.querySelector("#intake-form button[type=submit]")?.focus();
      return;
    }
    if (b.dataset.removeVaccine) {
      X.invalidateAssessment();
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
