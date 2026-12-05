(async () => {
  "use strict";
  const { call, esc, receipt } = window.VV_KIOSK;
  const content = document.querySelector("#kiosk-content");
  const dialog = document.querySelector("#collection-receipt");
  const languagePicker = document.querySelector("#kiosk-language");
  const voiceButton = document.querySelector("#kiosk-listen");
  const voiceMessage = document.querySelector("#kiosk-audio-message");
  const kiosk = new URLSearchParams(location.search).get("station") === "B" ? "B" : "A";
  let translations;
  try {
    const result = await fetch("/static/vv/data/kiosk-copy.json");
    if (!result.ok) throw new Error("Kiosk copy unavailable.");
    translations = await result.json();
  } catch {
    content.textContent = "Please speak to pharmacy staff.";
    return;
  }

  const audio = new Audio();
  audio.preload = "none";
  let voice = false;
  let audioRequest = 0;
  let copy = translations.en;
  let ticket;
  let poll;
  let idle;
  let requestKey;
  let stage = "start";
  let renderedStage = "";
  let selected = [];
  let birth = "";
  let answers = {};
  let busy = false;
  let visit = 0;
  let hasBooklet = "";
  let ticketNeedsPrescription = false;
  const noBooklet = () => window.VV_NO_BOOKLET.text(languagePicker.value);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(new Date());
  const REFERENCE_DATE = "2027-01-04"; // rules in force: same date as the counter (rules.json reference_date)
  const intake = (key) => window.VV_INTAKE_I18N[languagePicker.value]?.[key] || window.VV_INTAKE_I18N.en[key];
  const strings = () => window.I18N[languagePicker.value];
  const t = (key) => strings()[key] || window.I18N.en[key];
  const focusHeading = () => content.querySelector("h1").focus();
  function animateStage() {
    if (renderedStage === stage) return;
    renderedStage = stage;
    window.VV_MOTION?.enter(content, "kiosk");
  }
  const step = (current) => `<p class="kiosk-step"><span>${current} / 2</span></p>`;

  function stopAudio() {
    audioRequest++;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  function setVoice(enabled) {
    voice = enabled;
    voiceButton.setAttribute("aria-pressed", String(voice));
    voiceMessage.textContent = "";
    if (!enabled) stopAudio();
  }

  async function readInstructions() {
    if (!voice || document.hidden || stage === "lost") return;
    const request = ++audioRequest;
    voiceMessage.textContent = "";
    audio.src = `/api/kiosk/audio/${languagePicker.value}/${stage}`;
    try {
      await audio.play();
    } catch {
      if (request !== audioRequest) return;
      setVoice(false);
      voiceMessage.textContent = copy.audioError;
    }
  }

  function setLanguage() {
    copy = translations[languagePicker.value];
    document.documentElement.lang = languagePicker.value;
    document.querySelector("#kiosk-brand-label").textContent = `${copy.brand} · ${copy.kiosk} ${kiosk}`;
    document.querySelector("#kiosk-language-label").textContent = copy.language;
    voiceButton.querySelector("span").textContent = copy.listen;
    voiceMessage.textContent = "";
  }

  function showForm(chosen = []) {
    content.innerHTML = `${step(1)}<h1 id="kiosk-heading" tabindex="-1">${esc(copy.welcome)}</h1>
      <form id="kiosk-form"><fieldset><legend>${esc(copy.choose)}</legend>
      <div class="kiosk-vaccines">${Object.entries(copy.vaccines).map(([key, value]) =>
        `<label><input type="checkbox" name="vaccine" value="${key}" ${chosen.includes(key) ? "checked" : ""}><span>${esc(value)}</span></label>`,
      ).join("")}</div></fieldset>
      <p id="kiosk-error" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit">${esc(copy.continue)}</button></form>
      <button class="btn kiosk-lost-booklet" type="button" data-kiosk-lost>${esc(noBooklet().button)}</button>`;
  }

  function renderLost() {
    content.innerHTML = `${window.VV_NO_BOOKLET.html(languagePicker.value, "h1", 'id="kiosk-heading" tabindex="-1"')}
      <div class="kiosk-actions"><button class="btn btn-primary" type="button" data-kiosk-lost-back>${esc(copy.back)}</button></div>`;
    animateStage();
  }

  function bookletQuestion() {
    const nb = noBooklet();
    return `<fieldset class="kiosk-question kiosk-booklet-question">
        <legend>${esc(nb.question)}</legend>
        <div class="kiosk-answers">${[["yes", nb.yes], ["no", nb.no]].map(([answer, label]) =>
          `<label class="kiosk-answer"><input class="sr-only" type="radio" name="has_booklet" value="${answer}" ${hasBooklet === answer ? "checked" : ""}><span>${esc(label)}</span></label>`,
        ).join("")}</div>
      </fieldset>
      ${hasBooklet === "no" ? window.VV_NO_BOOKLET.html(languagePicker.value, "h2") : `<p class="kiosk-counter-note"><img src="/static/vv/assets/booklet-neutral.svg" alt="" width="26" height="30"> ${esc(copy.scanAtCounter)}</p>`}`;
  }

  function questions() {
    const safety = ["immuno", "pregnant", "postexp"];
    if (selected.includes("dt")) safety.push("basic_dt", "wound");
    // the selected vaccines' questions from the decision tree; yes/no ones only (the counter asks the rest)
    const age = ageNow();
    const facts = Object.fromEntries(Object.entries(answers).map(([key, value]) => [window.VV_TREE_Q.byKiosk(key)?.fact || key, value === "yes" ? true : value === "no" ? false : null]));
    const tree = window.VV_TREE_Q.forVaccines(selected, { age, facts }).filter((q) => q.kiosk);
    return [
      ["allergy", intake("allergy")], ["acute", intake("acute")],
      ...safety.map((key) => [key, t("s_" + key)]),
      ...tree.map((q) => [q.kiosk, window.VV_TREE_Q.label(q.id, languagePicker.value)]),
      ...(prescriptionNeeded() ? [["prescription", window.VV_PRESCRIPTION.text(languagePicker.value).question]] : []),
    ];
  }

  // Ask about a prescription only when an answer means it can matter (same triggers as the counter).
  const PRESCRIPTION_TRIGGERS = ["immuno", "pregnant", "postexp", "basic_dt"];
  function prescriptionNeeded() {
    if (answers.prescription === "yes" || PRESCRIPTION_TRIGGERS.some((key) => answers[key] === "yes")) return true;
    const age = ageNow();
    return age != null && age < 16;
  }
  function ageNow() {
    if (!birth) return null;
    const [y, m, d] = birth.split("-").map(Number);
    const [ry, rm, rd] = REFERENCE_DATE.split("-").map(Number);
    return ry - y - (rm < m || (rm === m && rd < d) ? 1 : 0);
  }
  const questionSet = () => questions().map(([key]) => key).join();

  function renderPreparation() {
    const rx = window.VV_PRESCRIPTION.details(languagePicker.value, REFERENCE_DATE);
    const fields = window.isSecureContext ? `
      <fieldset class="kiosk-health"><legend>${esc(intake("patient"))} <small>${esc(copy.optional)}</small></legend>
        <label class="kiosk-field"><span>${esc(copy.birth)}</span><input type="date" class="input" name="birth" min="1900-01-01" max="${today}" value="${esc(birth)}"></label>
        <div class="kiosk-question-grid">${questions().map(([key, label]) => `<fieldset class="kiosk-question">
          <legend>${esc(label)}</legend>
          <div class="kiosk-answers">${[["yes", t("yes")], ["no", t("no")], ["unsure", copy.unsure]].map(([answer, label]) =>
            `<label class="kiosk-answer"><input class="sr-only" type="radio" name="${key}" value="${answer}" data-answer="${key}" ${answers[key] === answer ? "checked" : ""}><span>${esc(label)}</span></label>`,
          ).join("")}</div>
        </fieldset>`).join("")}</div>
      </fieldset>
    <p class="kiosk-privacy">${esc(copy.privacy)}</p>` : `<p class="kiosk-privacy">${esc(copy.secureNotice)}</p>`;
    content.innerHTML = `${step(2)}<h1 id="kiosk-heading" tabindex="-1">${esc(copy.prepare)}</h1>
      <p class="kiosk-selection">${selected.map((vaccine) => esc(copy.vaccines[vaccine])).join(" · ")}</p>
      ${bookletQuestion()}
      ${prescriptionNeeded() ? `<section class="prescription-info" aria-label="${esc(rx.title)}">
        <div class="term-label"><strong>${esc(rx.title)}</strong> ${window.VV_TERMS.button("prescription", languagePicker.value)}</div><p>${esc(rx.bring)}</p><p>${esc(rx.coverageNote)}</p>
      </section>` : ""}
      <form id="kiosk-prepare">${fields}
        <p id="kiosk-error" role="alert" hidden></p>
        <div class="kiosk-actions"><button class="btn" type="button" data-kiosk-back>${esc(copy.back)}</button>
          <button class="btn" type="button" data-kiosk-cancel>${esc(t("cancel"))}</button>
          <button class="btn btn-primary" type="submit">${esc(copy.join)}</button></div>
      </form>`;
    animateStage();
  }

  function registration(focus = false) {
    const help = document.querySelector("#term-help[open]");
    if (help) help.close();
    clearInterval(poll);
    clearTimeout(idle);
    visit++;
    ticket = null;
    requestKey = null;
    stage = "start";
    selected = [];
    birth = "";
    answers = {};
    hasBooklet = "";
    busy = false;
    languagePicker.disabled = false;
    setVoice(false);
    languagePicker.value = "en";
    setLanguage();
    showForm();
    animateStage();
    if (focus) focusHeading();
  }

  function showTicket(focus = false) {
    const rx = window.VV_PRESCRIPTION.text(languagePicker.value);
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">${esc(copy.number)}</h1>
      <output class="kiosk-number">${esc(ticket.number)}</output>
      <p role="status" class="collection-status" data-status="${esc(ticket.status)}">${esc(copy.status[ticket.status])}</p>
      <p>${esc(copy.next)}</p>${ticketNeedsPrescription ? `<p>${esc(rx.bring)}</p>` : ""}
      <div class="kiosk-actions">${ticket.approved_at ? `<button type="button" class="btn" data-kiosk-receipt>${esc(copy.viewReceipt)}</button>` : ""}
      <button type="button" class="btn btn-primary" data-kiosk-done>${esc(copy.done)}</button></div>`;
    animateStage();
    if (focus) focusHeading();
  }

  function armIdle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (dialog.open) dialog.close();
      registration(true);
    }, ticket ? 45000 : 120000);
  }

  async function refresh() {
    const token = ticket?.ticket;
    if (!token || document.hidden || dialog.open) return;
    try {
      const updated = await call("ticket", { method: "POST", body: { ticket: token }, signal: AbortSignal.timeout(4000) });
      if (ticket?.ticket === token && updated.status !== ticket.status) {
        ticket = updated;
        showTicket(content.contains(document.activeElement));
      }
    } catch (error) {
      if (error.status === 404 && ticket?.ticket === token) registration(true);
    }
  }

  content.addEventListener("input", ({ target }) => {
    if (target.name === "birth") {
      const before = prescriptionNeeded() + questionSet();
      birth = target.value;
      if (before !== prescriptionNeeded() + questionSet()) renderPreparation(), content.querySelector('input[name="birth"]')?.focus();
    }
    if (target.dataset.answer) {
      const before = prescriptionNeeded() + questionSet();
      answers[target.dataset.answer] = target.value;
      if (before !== prescriptionNeeded() + questionSet()) {
        renderPreparation();
        content.querySelector(`input[name="${target.name}"][value="${target.value}"]`)?.focus();
      }
    }
    if (target.name === "has_booklet") {
      hasBooklet = target.value;
      renderPreparation();
      content.querySelector(`input[name="has_booklet"][value="${hasBooklet}"]`)?.focus();
    }
  });
  content.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const message = document.querySelector("#kiosk-error");
    if (stage === "start") {
      selected = new FormData(form).getAll("vaccine");
      if (!selected.length) {
        message.hidden = false;
        message.textContent = copy.required;
        return;
      }
      stage = "prepare";
      renderPreparation();
      focusHeading();
      void readInstructions();
      return;
    }
    if (stage !== "prepare" || busy) return;
    const activeVisit = visit;
    busy = true;
    languagePicker.disabled = true;
    form.querySelectorAll("button, input, select").forEach((node) => { node.disabled = true; });
    try {
      requestKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const body = { vaccines: selected, registration_key: requestKey, kiosk };
      const relevant = new Set(questions().map(([key]) => key));
      const known = Object.fromEntries(Object.entries(answers).filter(([key, answer]) => relevant.has(key) && ["yes", "no"].includes(answer))
        .map(([key, answer]) => [key, answer === "yes"]));
      if (window.isSecureContext && (birth || Object.keys(known).length)) {
        body.intake = { birth: birth || null, answers: known };
      }
      const result = await call(body.intake ? "prepare" : "register", {
        method: "POST", body, signal: AbortSignal.timeout(10000),
      });
      if (visit !== activeVisit) return;
      ticket = result;
      ticketNeedsPrescription = prescriptionNeeded();
      stage = "ticket";
      selected = [];
      birth = "";
      answers = {};
      showTicket(true);
      armIdle();
      poll = setInterval(() => void refresh(), 4000);
      void readInstructions();
    } catch {
      if (visit !== activeVisit) return;
      message.hidden = false;
      message.textContent = copy.queueError;
      form.querySelectorAll("button, input, select").forEach((node) => { node.disabled = false; });
    } finally {
      if (visit === activeVisit) {
        busy = false;
        languagePicker.disabled = false;
      }
    }
  });

  languagePicker.addEventListener("change", () => {
    const chosen = [...content.querySelectorAll('input[name="vaccine"]:checked')].map((input) => input.value);
    setLanguage();
    if (ticket) showTicket();
    else if (stage === "prepare") renderPreparation();
    else if (stage === "lost") renderLost();
    else showForm(chosen);
    armIdle();
    void readInstructions();
  });
  voiceButton.addEventListener("click", () => {
    setVoice(!voice);
    if (voice) void readInstructions();
    armIdle();
  });
  for (const event of ["pointerdown", "keydown"]) {
    document.querySelector("main").addEventListener(event, armIdle);
  }
  content.addEventListener("click", (event) => {
    if (event.target.closest("[data-kiosk-back]")) {
      stage = "start";
      showForm(selected);
      animateStage();
      focusHeading();
      void readInstructions();
    }
    if (event.target.closest("[data-kiosk-lost]")) {
      selected = [...content.querySelectorAll('input[name="vaccine"]:checked')].map((input) => input.value);
      stopAudio();
      stage = "lost";
      renderLost();
      focusHeading();
    }
    if (event.target.closest("[data-kiosk-lost-back]")) {
      stage = "start";
      showForm(selected);
      animateStage();
      focusHeading();
    }
    if (event.target.closest("[data-kiosk-done],[data-kiosk-cancel]")) registration(true);
    if (event.target.closest("[data-kiosk-receipt]")) {
      stopAudio();
      receipt(dialog, ticket, undefined, copy);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAudio();
    else void refresh();
  });
  window.addEventListener("pagehide", () => registration());
  registration();
  document.querySelector("#kiosk-settings").hidden = false;
})();
