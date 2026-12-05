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
    audio.src = `/api/kiosk/audio/${languagePicker.value}/${ticket ? "ticket" : "start"}`;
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
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">${esc(copy.welcome)}</h1>
      <form id="kiosk-form"><fieldset><legend>${esc(copy.choose)}</legend>
      <div class="kiosk-vaccines">${Object.entries(copy.vaccines).map(([key, value]) =>
        `<label><input type="checkbox" name="vaccine" value="${key}" ${chosen.includes(key) ? "checked" : ""}><span>${esc(value)}</span></label>`,
      ).join("")}</div></fieldset>
      <p id="kiosk-error" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit">${esc(copy.join)}</button></form>`;
  }

  function registration(focus = false) {
    clearInterval(poll);
    clearTimeout(idle);
    ticket = null;
    requestKey = null;
    setVoice(false);
    languagePicker.value = "en";
    setLanguage();
    showForm();
    if (focus) document.querySelector("#kiosk-heading").focus();
  }

  function showTicket(focus = false) {
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">${esc(copy.number)}</h1>
      <output class="kiosk-number">${esc(ticket.number)}</output>
      <p role="status" class="collection-status" data-status="${esc(ticket.status)}">${esc(copy.status[ticket.status])}</p>
      <p>${esc(copy.next)}</p>
      <div class="kiosk-actions">${ticket.approved_at ? `<button type="button" class="btn" data-kiosk-receipt>${esc(copy.viewReceipt)}</button>` : ""}
      <button type="button" class="btn btn-primary" data-kiosk-done>${esc(copy.done)}</button></div>`;
    if (focus) document.querySelector("#kiosk-heading").focus();
  }

  function armIdle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (dialog.open) dialog.close();
      registration(true);
    }, 45000);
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

  content.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const vaccines = new FormData(form).getAll("vaccine");
    const message = document.querySelector("#kiosk-error");
    if (!vaccines.length) {
      message.hidden = false;
      message.textContent = copy.required;
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    languagePicker.disabled = true;
    try {
      // Use random bytes so private-LAN HTTP kiosk screens can also check in.
      requestKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      ticket = await call("register", { method: "POST", body: { vaccines, registration_key: requestKey, kiosk }, signal: AbortSignal.timeout(8000) });
      showTicket(true);
      armIdle();
      poll = setInterval(() => void refresh(), 4000);
      void readInstructions();
    } catch {
      message.hidden = false;
      message.textContent = copy.queueError;
      button.disabled = false;
    } finally {
      languagePicker.disabled = false;
    }
  });

  languagePicker.addEventListener("change", () => {
    const chosen = [...content.querySelectorAll("input:checked")].map((input) => input.value);
    setLanguage();
    if (ticket) showTicket();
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
    if (event.target.closest("[data-kiosk-done]")) registration(true);
    if (event.target.closest("[data-kiosk-receipt]")) {
      stopAudio();
      receipt(dialog, ticket, undefined, copy);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAudio();
    else void refresh();
  });
  window.addEventListener("pagehide", () => setVoice(false));
  registration();
  document.querySelector("#kiosk-settings").hidden = false;
})();
