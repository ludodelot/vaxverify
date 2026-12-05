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
  let selected = [];
  let birth = "";
  let answers = {};
  let photo = null;
  let photoError = false;
  let busy = false;
  let encoding = false;
  let visit = 0;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(new Date());
  const intake = (key) => window.VV_INTAKE_I18N[languagePicker.value]?.[key] || window.VV_INTAKE_I18N.en[key];
  const strings = () => window.I18N[languagePicker.value];
  const t = (key) => strings()[key] || window.I18N.en[key];
  const focusHeading = () => content.querySelector("h1").focus();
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
    if (!voice || document.hidden) return;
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
      <button class="btn btn-primary" type="submit">${esc(copy.continue)}</button></form>`;
  }

  function questions() {
    const safety = ["immuno", "pregnant"];
    if (selected.includes("dt")) safety.push("basic_dt");
    if (selected.some((vaccine) => vaccine !== "dt")) safety.push("postexp");
    const relevant = window.SCENARIO.facts.filter(({ affects }) => affects.some((vaccine) => selected.includes(vaccine)));
    return [
      ["allergy", intake("allergy")], ["acute", intake("acute")],
      ...safety.map((key) => [key, t("s_" + key)]),
      ...relevant.map(({ key }) => [key, t("q_" + key)]),
    ];
  }

  function renderPreparation() {
    const fields = window.isSecureContext ? `<div class="kiosk-prep-grid">
      <section class="kiosk-booklet" aria-labelledby="kiosk-booklet-title">
        <h2 id="kiosk-booklet-title">${esc(intake("booklet"))}</h2>
        ${photo ? `<img src="${photo}" alt="${esc(intake("cameraPage"))}">` : '<img class="empty-booklet" src="/static/vv/assets/booklet-neutral.svg" alt="" width="62" height="72">'}
        <div class="kiosk-actions">
          <button class="btn btn-secondary" type="button" data-booklet-camera ${encoding ? "disabled" : ""}>${esc(photo ? copy.retake : intake("camera"))}</button>
          ${photo ? `<button class="btn btn-secondary" type="button" data-kiosk-remove-photo>${esc(copy.remove)}</button>` : `<label class="btn camera-file">${esc(intake("upload"))}<input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" data-kiosk-file ${encoding ? "disabled" : ""}></label>`}
        </div>
        ${photoError ? `<p role="alert">${esc(copy.photoError)}</p>` : ""}
      </section>
      <fieldset class="kiosk-health"><legend>${esc(intake("patient"))} <small>${esc(copy.optional)}</small></legend>
        <label class="kiosk-field"><span>${esc(copy.birth)}</span><input type="date" class="input" name="birth" min="1900-01-01" max="${today}" value="${esc(birth)}"></label>
        ${questions().map(([key, label]) => `<label class="kiosk-field"><span>${esc(label)}</span>
          <select class="input" data-answer="${key}" name="${key}">${["", "yes", "no"].map((answer) =>
            `<option value="${answer}" ${answer === (answers[key] || "") ? "selected" : ""}>${esc(t(answer || "unknown"))}</option>`,
          ).join("")}</select></label>`).join("")}
      </fieldset>
    </div><p class="kiosk-privacy">${esc(copy.privacy)}</p>` : `<p class="kiosk-privacy">${esc(copy.secureNotice)}</p>`;
    content.innerHTML = `${step(2)}<h1 id="kiosk-heading" tabindex="-1">${esc(copy.prepare)}</h1>
      <p class="kiosk-selection">${selected.map((vaccine) => esc(copy.vaccines[vaccine])).join(" · ")}</p>
      <form id="kiosk-prepare">${fields}
        <p id="kiosk-error" role="alert" hidden></p>
        <div class="kiosk-actions"><button class="btn" type="button" data-kiosk-back>${esc(copy.back)}</button>
          <button class="btn" type="button" data-kiosk-cancel>${esc(t("cancel"))}</button>
          <button class="btn btn-primary" type="submit" ${encoding ? "disabled" : ""}>${esc(copy.join)}</button></div>
      </form>`;
  }

  async function attachBooklet([file]) {
    if (!file || busy || encoding) return;
    const activeVisit = visit;
    encoding = true;
    renderPreparation();
    const url = URL.createObjectURL(file);
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error();
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      let result = canvas.toDataURL("image/jpeg", .86);
      if (result.length > 1_398_112) result = canvas.toDataURL("image/jpeg", .70);
      if (result.length > 1_398_112 || !result.startsWith("data:image/jpeg;base64,")) throw new Error();
      if (visit === activeVisit) { photo = result; photoError = false; }
    } catch {
      if (visit === activeVisit) photoError = true;
    } finally {
      URL.revokeObjectURL(url);
      if (visit === activeVisit) {
        encoding = false;
        if (stage === "prepare") {
          renderPreparation();
          content.querySelector("[data-booklet-camera]")?.focus();
        }
      }
    }
  }

  const closeCamera = window.mountBookletCamera({
    dialog: document.querySelector("#booklet-camera"),
    text: intake, esc,
    canOpen: () => stage === "prepare" && !busy && !encoding,
    filename: () => "booklet.jpg",
    accept: attachBooklet,
    closeLabel: () => copy.receipt.close,
  });

  function registration(focus = false) {
    clearInterval(poll);
    clearTimeout(idle);
    visit++;
    closeCamera();
    ticket = null;
    requestKey = null;
    stage = "start";
    selected = [];
    birth = "";
    answers = {};
    photo = null;
    photoError = false;
    encoding = false;
    busy = false;
    languagePicker.disabled = false;
    setVoice(false);
    languagePicker.value = "en";
    setLanguage();
    showForm();
    if (focus) focusHeading();
  }

  function showTicket(focus = false) {
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">${esc(copy.number)}</h1>
      <output class="kiosk-number">${esc(ticket.number)}</output>
      <p role="status" class="collection-status" data-status="${esc(ticket.status)}">${esc(copy.status[ticket.status])}</p>
      <p>${esc(copy.next)}</p>
      <div class="kiosk-actions">${ticket.approved_at ? `<button type="button" class="btn" data-kiosk-receipt>${esc(copy.viewReceipt)}</button>` : ""}
      <button type="button" class="btn btn-primary" data-kiosk-done>${esc(copy.done)}</button></div>`;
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
    if (target.name === "birth") birth = target.value;
    if (target.dataset.answer) answers[target.dataset.answer] = target.value;
  });
  content.addEventListener("change", ({ target }) => {
    if (target.matches("[data-kiosk-file]")) void attachBooklet(Array.from(target.files));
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
    if (stage !== "prepare" || busy || encoding) return;
    const activeVisit = visit;
    busy = true;
    languagePicker.disabled = true;
    form.querySelectorAll("button, input, select").forEach((node) => { node.disabled = true; });
    try {
      requestKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const body = { vaccines: selected, registration_key: requestKey, kiosk };
      const relevant = new Set(questions().map(([key]) => key));
      const known = Object.fromEntries(Object.entries(answers).filter(([key, answer]) => relevant.has(key) && answer)
        .map(([key, answer]) => [key, answer === "yes"]));
      if (window.isSecureContext && (birth || photo || Object.keys(known).length)) {
        body.intake = { birth: birth || null, answers: known, photo: photo?.split(",")[1] || null };
      }
      const result = await call(body.intake ? "prepare" : "register", {
        method: "POST", body, signal: AbortSignal.timeout(10000),
      });
      if (visit !== activeVisit) return;
      ticket = result;
      stage = "ticket";
      selected = [];
      birth = "";
      answers = {};
      photo = null;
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
    const chosen = [...content.querySelectorAll("input:checked")].map((input) => input.value);
    setLanguage();
    if (ticket) showTicket();
    else if (stage === "prepare") renderPreparation();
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
      focusHeading();
      void readInstructions();
    }
    if (event.target.closest("[data-kiosk-remove-photo]")) {
      photo = null;
      photoError = false;
      renderPreparation();
      content.querySelector("[data-booklet-camera]")?.focus();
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
