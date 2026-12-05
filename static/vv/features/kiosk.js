(async () => {
  "use strict";
  // Step-by-step patient kiosk with Dosi. One thing per screen:
  // welcome -> vaccines -> date of birth -> safety questions (one each) -> booklet -> traffic-light result -> ticket.
  // The colours come from POST /api/kiosk/check (app/kiosk_check.py): red only when certain, amber = pharmacist decides.
  const { call, esc, receipt } = window.VV_KIOSK;
  const content = document.querySelector("#kiosk-content");
  const dialog = document.querySelector("#collection-receipt");
  const languagePicker = document.querySelector("#kiosk-language");
  const voiceButton = document.querySelector("#kiosk-listen");
  const voiceMessage = document.querySelector("#kiosk-audio-message");
  const dosiHost = document.querySelector("#kiosk-dosi");
  const kiosk = new URLSearchParams(location.search).get("station") === "B" ? "B" : "A";
  let translations;
  try {
    const result = await fetch("/static/vv/data/kiosk-copy.json?v=20261205dob1");
    if (!result.ok) throw new Error("Kiosk copy unavailable.");
    translations = await result.json();
  } catch {
    content.textContent = "Please speak to pharmacy staff.";
    return;
  }

  let voice = false;
  let kioskAudio = null;
  let kioskAudioUrl = "";
  let speechToken = 0;
  let copy = translations.en;
  let ticket;
  let poll;
  let idle;
  let attract;
  let requestKey;
  let stage = "welcome";
  let renderedStage = "";
  let selected = [];
  let birthDate = null;
  let birthDraft = "";
  let answers = {};
  let qKey = "";
  let busy = false;
  let visit = 0;
  let hasBooklet = "";
  let result = null; // { results: [{vaccine,color,reasons,notes}] }
  let preRed = new Set();
  let lostFrom = "welcome";
  let ticketNeedsPrescription = false;
  let ticketed = [];
  let retryFn = null;
  let baseState = "hello";
  const noBooklet = () => window.VV_NO_BOOKLET.text(languagePicker.value);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(new Date());
  const REFERENCE_DATE = "2027-01-04"; // rules in force: same date as the counter (rules.json reference_date)
  const REF_YEAR = Number(REFERENCE_DATE.slice(0, 4));
  const intake = (key) => window.VV_INTAKE_I18N[languagePicker.value]?.[key] || window.VV_INTAKE_I18N.en[key];
  const strings = () => window.I18N[languagePicker.value];
  const t = (key) => strings()[key] || window.I18N.en[key];
  const flow = () => copy.flow;
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
  const secure = () => window.isSecureContext;
  const focusHeading = () => content.querySelector("h1")?.focus({ preventScroll: true });
  const vaccineName = (key) => copy.vaccines[key];

  // The pharmacy canton comes from the pharmacy settings (same browser), ?canton= for a dedicated kiosk, else ZH.
  function pharmacyCanton() {
    const fromUrl = (new URLSearchParams(location.search).get("canton") || "").toUpperCase();
    if (/^[A-Z]{2}$/.test(fromUrl)) return fromUrl;
    try {
      const saved = JSON.parse(localStorage.getItem("vaxverify.pharmacy.v1") || "{}")?.profile?.canton;
      if (/^[A-Z]{2}$/.test(saved || "")) return saved;
    } catch { /* no saved settings */ }
    return "ZH";
  }

  function animateStage() {
    if (renderedStage === stage) return;
    renderedStage = stage;
    window.VV_MOTION?.enter(content, "kiosk");
  }

  // ---- Dosi ----
  function setDosi(state, base = true) {
    if (base) baseState = state;
    window.VVX?.mascot?.set(dosiHost, state);
  }
  function mountDosi() {
    if (!window.VVX?.mascot) return;
    dosiHost.innerHTML = window.VVX.mascot.html("hello", { size: 300, label: "Dosi" });
  }

  // Kiosk voice uses fixed cues only. Never derive spoken or uploaded text from screen content.
  function cueForStage() {
    if (stage === "welcome") return "start";
    if (stage === "ticket") return "ticket";
    if (["result", "noticket", "lost", "error", "checking"].includes(stage)) return null;
    return "prepare";
  }
  function cueText(cue) {
    if (cue === "start") return `${copy.choose}. ${copy.continue}.`;
    if (cue === "ticket") return copy.next;
    return copy.prepareAudio;
  }
  function stopAudio() {
    speechToken++;
    if (kioskAudio) {
      kioskAudio.pause();
      kioskAudio.src = "";
      kioskAudio = null;
    }
    if (kioskAudioUrl) URL.revokeObjectURL(kioskAudioUrl);
    kioskAudioUrl = "";
    try { window.speechSynthesis?.cancel(); } catch { /* no browser speech support */ }
    setDosi(baseState, false);
  }
  function setVoice(enabled) {
    voice = enabled;
    voiceButton.setAttribute("aria-pressed", String(voice));
    voiceMessage.textContent = enabled ? flow().listenHint : "";
    if (!enabled) stopAudio();
  }
  function readInstructions() {
    if (!voice || document.hidden) return;
    stopAudio();
    const token = speechToken;
    const cue = cueForStage();
    if (!cue) return;
    const fallback = () => {
      if (token !== speechToken || !voice || document.hidden) return;
      voiceMessage.textContent = copy.audioError;
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
      const utterance = new SpeechSynthesisUtterance(cueText(cue));
      utterance.lang = { en: "en-GB", de: "de-CH", fr: "fr-CH", it: "it-CH" }[languagePicker.value] || "en-GB";
      utterance.onstart = () => { if (token === speechToken) setDosi("talking", false); };
      utterance.onend = () => { if (token === speechToken) setDosi(baseState, false); };
      window.speechSynthesis.speak(utterance);
    };
    fetch(`/api/kiosk/audio/${encodeURIComponent(languagePicker.value)}/${cue}`, { cache: "no-store" })
      .then((response) => { if (!response.ok) throw new Error("Kiosk audio unavailable"); return response.blob(); })
      .then((blob) => {
        if (token !== speechToken || !voice || document.hidden) return;
        kioskAudioUrl = URL.createObjectURL(blob);
        kioskAudio = new Audio(kioskAudioUrl);
        kioskAudio.onplaying = () => { if (token === speechToken) setDosi("talking", false); };
        kioskAudio.onended = () => { if (token === speechToken) setDosi(baseState, false); };
        return kioskAudio.play().catch(fallback);
      })
      .catch(fallback);
  }

  function setLanguage() {
    copy = translations[languagePicker.value];
    document.documentElement.lang = languagePicker.value;
    document.querySelector("#kiosk-brand-label").textContent = `${copy.kiosk} ${kiosk}`;
    document.querySelector("#kiosk-language-label").textContent = copy.language;
    voiceButton.querySelector("span").textContent = copy.listen;
    document.querySelectorAll("#kiosk-seg [data-lang]").forEach((node) => node.setAttribute("aria-pressed", String(node.dataset.lang === languagePicker.value)));
    voiceMessage.textContent = voice ? flow().listenHint : "";
  }

  // ---- questions: same keys and order as before (contract with app/kiosk.py) ----
  const activeVaccines = () => selected.filter((vaccine) => !preRed.has(vaccine));
  function questions() {
    const chosen = activeVaccines();
    const safety = ["immuno", "pregnant"];
    if (chosen.some((vaccine) => vaccine !== "dt")) safety.push("postexp");
    if (chosen.includes("dt")) safety.push("basic_dt", "wound");
    // the selected vaccines' questions from the decision tree; yes/no ones only (the counter asks the rest)
    const age = ageNow();
    const facts = Object.fromEntries(Object.entries(answers).map(([key, value]) => [window.VV_TREE_Q.byKiosk(key)?.fact || key, value === "yes" ? true : value === "no" ? false : null]));
    const tree = window.VV_TREE_Q.forVaccines(chosen, { age, facts }).filter((q) => q.kiosk);
    return [
      ["allergy", intake("allergy")], ["acute", intake("acute")],
      ...safety.map((key) => [key, t("s_" + key)]),
      ...tree.map((q) => [q.kiosk, window.VV_TREE_Q.label(q.id, languagePicker.value)]),
      ...(prescriptionNeeded() ? [["prescription", window.VV_PRESCRIPTION.text(languagePicker.value).question]] : []),
    ];
  }

  // Ask about a prescription only when an answer means it can matter (same triggers as the counter).
  const PRESCRIPTION_TRIGGERS = ["immuno", "pregnant", "basic_dt"];
  function prescriptionNeeded() {
    const postExposureMatters = activeVaccines().some((vaccine) => vaccine !== "dt") && answers.postexp === "yes";
    if (answers.prescription === "yes" || postExposureMatters || PRESCRIPTION_TRIGGERS.some((key) => answers[key] === "yes")) return true;
    const age = ageNow();
    return age != null && age < 16;
  }
  function ageNow() {
    if (!birthDate) return null;
    const [year, month, day] = birthDate.split("-").map(Number);
    const [refYear, refMonth, refDay] = REFERENCE_DATE.split("-").map(Number);
    return refYear - year - ((month > refMonth || (month === refMonth && day > refDay)) ? 1 : 0);
  }

  // ---- progress / navigation ----
  function stepList() {
    if (!secure()) return ["vaccines", "booklet"];
    return ["vaccines", "age", ...questions().map(([key]) => "q:" + key), "booklet"];
  }
  function stepNow() {
    return stage === "question" ? "q:" + qKey : stage;
  }
  function shell(inner, { back = true, cancel = true, why = "", whyState = "" } = {}) {
    const list = stepList();
    const at = list.indexOf(stepNow());
    const progress = at >= 0 ? `<div class="kx-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${list.length}" aria-valuenow="${at + 1}"
        aria-label="${esc(fill(flow().step, { n: at + 1, total: list.length }))}"><span style="width:${((at + 1) / list.length) * 100}%"></span>
        <small>${esc(fill(flow().step, { n: at + 1, total: list.length }))}</small></div>` : "";
    const bubble = why ? `<p class="kx-why" data-speak>${esc(why)}</p>` : "";
    const body = bubble && inner.includes("</h1>") ? inner.replace("</h1>", `</h1>${bubble}`) : inner + bubble;
    return `${progress}${body}
      <div class="kx-nav">${back ? `<button class="btn kx-btn" type="button" data-act="back">${esc(flow().back)}</button>` : "<span></span>"}
      ${cancel ? `<button class="btn kx-btn" type="button" data-act="cancel">${esc(flow().cancel)}</button>` : ""}</div>`;
  }
  function paint(html, state, focus = true) {
    content.innerHTML = html;
    content.dataset.stage = stage;
    content.closest(".kx-stage").dataset.stage = stage;
    setDosi(state);
    animateStage();
    if (focus) focusHeading();
    readInstructions();
    content.scrollTop = 0;
  }

  // ---- screens ----
  function renderWelcome(focus = false) {
    const f = flow();
    const lock = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    paint(`<div class="kx-landing" data-welcome>
      <h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(f.landingTitle)}</h1>
      <p class="kx-sub" data-speak>${esc(f.sub)}</p>
      <ol class="kx-steps" data-speak>${f.steps.map((text) => `<li><span class="kx-step-text">${esc(text)}</span></li>`).join("")}</ol>
      <div class="kx-cta"><button class="btn btn-primary kx-start" type="button" data-act="start">${esc(f.start)}</button>
        <span class="kx-tap">${esc(f.tap)}</span></div>
      <p class="kx-trust" data-speak>${lock}<span>${esc(f.trust)}</span></p>
      <div class="kx-foot"><p class="kx-scope" aria-label="${esc(f.scope)}">${Object.values(copy.vaccines).map(esc).join(", ")}</p>
        <button class="kx-link" type="button" data-act="lost">${esc(noBooklet().button)}</button></div>
    </div>`, "hello", focus);
    startAttract();
  }

  // Attract loop: every ~20 s without use Dosi waves or smiles; touching Dosi makes it say hello.
  function startAttract() {
    clearInterval(attract);
    let turn = 0;
    attract = setInterval(() => {
      if (stage !== "welcome" || voice) return;
      setDosi(turn++ % 2 ? "happy" : "hello", false);
    }, 20000);
  }

  function renderLost() {
    paint(`${window.VV_NO_BOOKLET.html(languagePicker.value, "h1", 'id="kiosk-heading" tabindex="-1"')}
      <div class="kx-nav"><button class="btn btn-primary kx-btn" type="button" data-act="lost-back">${esc(flow().back)}</button></div>`, "curious");
  }

  function renderVaccines() {
    paint(shell(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(flow().vaccinesTitle)}</h1>
      <div class="kx-tiles">${Object.entries(copy.vaccines).map(([key, name]) =>
        `<button type="button" class="kx-tile" data-act="vacc" data-v="${key}" aria-pressed="${selected.includes(key)}"><span class="kx-check" aria-hidden="true"></span><span>${esc(name)}</span></button>`).join("")}</div>
      <p id="kiosk-error" role="alert" hidden></p>
      <button class="btn btn-primary kx-btn kx-next" type="button" data-act="vaccines-next" ${selected.length ? "" : "disabled"}>${esc(flow().next)}</button>`,
    { why: flow().vaccinesWhy }), "pointing");
  }

  function renderAge() {
    paint(shell(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(flow().ageTitle)}</h1>
      <label class="sr-only" for="kx-birth-date">${esc(flow().ageHint)}</label>
      <input class="kx-date" id="kx-birth-date" type="date" min="1900-01-01" max="${today}" value="${esc(birthDraft)}" autocomplete="off" aria-label="${esc(flow().ageHint)}">
      <button class="btn btn-primary kx-btn kx-next" type="button" data-act="age-next" ${birthDateValid(birthDraft) ? "" : "disabled"}>${esc(flow().next)}</button>
      <button class="btn kx-btn kx-skip" type="button" data-act="age-skip">${esc(flow().ageSkip)}</button>`,
    { why: flow().ageWhy }), "curious");
  }
  function birthDateValid(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01" || value > today) return false;
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
  }

  function renderQuestion() {
    const list = questions();
    const entry = list.find(([key]) => key === qKey);
    if (!entry) return goAfter(qKey);
    const [key, label] = entry;
    const why = flow().why[key] || flow().why.other;
    const prescription = key === "prescription"
      ? `<p class="kx-note">${esc(window.VV_PRESCRIPTION.details(languagePicker.value, REFERENCE_DATE).bring)}</p>` : "";
    paint(shell(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(label)}</h1>${prescription}
      <div class="kx-answers" role="group" aria-labelledby="kiosk-heading">${[["yes", flow().yes], ["no", flow().no], ["unsure", flow().unsure]].map(([value, text]) =>
        `<button type="button" class="kx-answer" data-act="answer" data-value="${value}" aria-pressed="${answers[key] === value}">${esc(text)}</button>`).join("")}</div>
      <button type="button" class="kx-link kx-no-all" data-act="no-to-all">${esc(flow().noToAll)}</button>`,
    { why }), "listening");
  }

  function renderBooklet() {
    const nb = noBooklet();
    paint(shell(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(nb.question)}</h1>
      <div class="kx-answers kx-two" role="group" aria-labelledby="kiosk-heading">${[["yes", nb.yes], ["no", nb.no]].map(([value, text]) =>
        `<button type="button" class="kx-answer" data-act="booklet" data-value="${value}" aria-pressed="${hasBooklet === value}">${esc(text)}</button>`).join("")}</div>
      ${hasBooklet === "no" ? window.VV_NO_BOOKLET.html(languagePicker.value, "h2") : `<p class="kiosk-counter-note"><img src="/static/vv/assets/booklet-neutral.svg" alt="" width="26" height="30"> ${esc(copy.scanAtCounter)}</p>`}
      <button class="btn btn-primary kx-btn kx-next" type="button" data-act="booklet-next" ${hasBooklet ? "" : "disabled"}>${esc(flow().next)}</button>`,
    { why: flow().bookletWhy }), "listening");
  }

  function renderChecking() {
    paint(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(flow().checking)}</h1>`, "thinking");
  }

  function renderError() {
    paint(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(flow().checkError)}</h1>
      <p>${esc(copy.queueError)}</p>
      <div class="kx-nav kx-nav-end"><button class="btn btn-primary kx-btn" type="button" data-act="retry">${esc(flow().retry)}</button>
      <button class="btn kx-btn" type="button" data-act="anyway">${esc(flow().takeNumberAnyway)}</button>
      <button class="btn kx-btn" type="button" data-act="cancel">${esc(flow().cancel)}</button></div>`, "oops");
  }

  // ---- result ----
  const ICON = {
    green: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    amber: '<path d="M12 7v6"/><path d="M12 17.2v.1"/>',
    red: '<path d="M6 6l12 12M18 6 6 18"/>',
  };
  function reasonText(code, canton) {
    const f = flow();
    if (f.reason[code]) return fill(f.reason[code], { canton });
    const unknown = code.endsWith("_unknown");
    const key = unknown ? code.slice(0, -8) : code;
    if (f.topic[key]) return fill(unknown ? f.reasonUnknown : f.reasonYes, { topic: f.topic[key] });
    return code;
  }
  const colorOrder = { green: 0, amber: 1, red: 2 };
  function renderResult() {
    const f = flow();
    const canton = result.canton;
    const rows = [...result.results].sort((a, b) => colorOrder[a.color] - colorOrder[b.color]);
    const anyGreen = rows.some((r) => r.color === "green");
    const keep = rows.filter((r) => r.color !== "red");
    const lost = rows.filter((r) => r.color === "red");
    const ageNote = rows.some((r) => r.notes?.includes("age_unknown")) ? `<p class="kx-note">${esc(f.ageUnknown)}</p>` : "";
    const label = { green: f.green, amber: f.amber, red: f.red };
    const sub = { green: f.greenSub, amber: f.amberSub, red: f.redSub };
    const cards = rows.map((r) => {
      const reasons = r.reasons.map((code) => reasonText(code, canton));
      const shown = reasons.slice(0, 1);
      return `<li class="kx-result" data-color="${r.color}"><span class="kx-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICON[r.color]}</svg></span>
        <div><h2>${esc(vaccineName(r.vaccine))}</h2><p class="kx-status">${esc(label[r.color])}</p>
        ${shown.length ? `<ul class="kx-reasons">${shown.map((text) => `<li>${esc(text)}</li>`).join("")}${reasons.length > shown.length ? `<li>+${reasons.length - shown.length}</li>` : ""}</ul>` : `<p class="kx-sub">${esc(sub[r.color])}</p>`}
        </div></li>`;
    }).join("");
    const action = keep.length
      ? `<p class="kx-note">${esc(fill(f.ticketNote, { list: keep.map((r) => vaccineName(r.vaccine)).join(", ") }))}${lost.length ? ` ${esc(fill(f.ticketSkipped, { list: lost.map((r) => vaccineName(r.vaccine)).join(", ") }))}` : ""}</p>
        <button class="btn btn-primary kx-btn kx-next" type="button" data-act="get-ticket">${esc(f.getNumber)}</button>`
      : `<button class="btn btn-primary kx-btn kx-next" type="button" data-act="no-ticket">${esc(f.next)}</button>`;
    paint(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(f.resultTitle)}</h1><p class="kx-intro" data-speak>${esc(f.resultIntro)}</p>
      <p hidden data-speak>${esc(f.legend)}</p><p hidden data-speak>${esc(f.voiceResult)}</p>
      ${ageNote}<ul class="kx-results">${cards}</ul>${rows.some((r) => r.color === "amber") ? `<p class="kx-note">${esc(sub.amber)}</p>` : ""}${action}
      <div class="kx-nav"><button class="btn kx-btn" type="button" data-act="back">${esc(f.back)}</button><button class="btn kx-btn" type="button" data-act="cancel">${esc(f.cancel)}</button></div>`,
    anyGreen ? "happy" : "careful");
  }

  function renderNoTicket() {
    const f = flow();
    const canton = result.canton;
    paint(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(f.noTicketTitle)}</h1><p class="kx-intro" data-speak>${esc(f.noTicketText)}</p>
      <section id="kx-summary" class="kx-summary" aria-label="${esc(f.summaryTitle)}"><h2>${esc(f.summaryTitle)}</h2><p>${esc(today)}, ${esc(canton)}</p>
        <ul>${result.results.map((r) => `<li><strong>${esc(vaccineName(r.vaccine))}</strong> ${esc(fill(f.summaryReason, { canton }))}</li>`).join("")}</ul>
        <p>${esc(f.summaryNote)}</p></section>
      <div class="kx-nav kx-nav-end"><button class="btn kx-btn" type="button" data-act="print">${esc(f.print)}</button>
        <button class="btn btn-primary kx-btn" type="button" data-act="done">${esc(f.finish)}</button></div>`, "careful");
  }

  function showTicket(focus = false) {
    const rx = window.VV_PRESCRIPTION.text(languagePicker.value);
    paint(`<h1 id="kiosk-heading" tabindex="-1" data-speak>${esc(copy.number)}</h1>
      <output class="kiosk-number">${esc(ticket.number)}</output>
      <p role="status" class="collection-status" data-status="${esc(ticket.status)}">${esc(copy.status[ticket.status])}</p>
      <p data-speak>${esc(copy.next)}</p>${ticketNeedsPrescription ? `<p>${esc(rx.bring)}</p>` : ""}
      <div class="kx-nav kx-nav-end">${ticket.approved_at ? `<button type="button" class="btn kx-btn" data-act="receipt">${esc(copy.viewReceipt)}</button>` : ""}
      <button type="button" class="btn btn-primary kx-btn" data-act="done">${esc(copy.done)}</button></div>`, "celebrate", focus);
  }

  // ---- flow control ----
  function registration(focus = false) {
    const help = document.querySelector("#term-help[open]");
    if (help) help.close();
    clearInterval(poll);
    clearTimeout(idle);
    visit++;
    ticket = null;
    requestKey = null;
    stage = "welcome";
    selected = [];
    birthDate = null;
    birthDraft = "";
    answers = {};
    qKey = "";
    hasBooklet = "";
    result = null;
    preRed = new Set();
    ticketed = [];
    busy = false;
    languagePicker.disabled = false;
    setVoice(false);
    languagePicker.value = "en";
    setLanguage();
    renderWelcome(focus);
  }

  function armIdle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (dialog.open) dialog.close();
      registration(true);
    }, ticket ? 45000 : 120000);
    if (stage === "welcome" && !ticket) clearTimeout(idle); // the landing is the resting screen
  }

  function render() {
    ({ welcome: renderWelcome, lost: renderLost, vaccines: renderVaccines, age: renderAge, question: renderQuestion,
      booklet: renderBooklet, checking: renderChecking, error: renderError, result: renderResult, noticket: renderNoTicket,
      ticket: showTicket }[stage])();
  }
  function go(next, key = "") {
    stage = next;
    qKey = key;
    render();
    armIdle();
  }

  // After the question `key`, go to the next question or to the booklet question.
  function goAfter(key) {
    const list = questions().map(([k]) => k);
    const next = list[list.indexOf(key) + 1];
    if (key && next) return go("question", next);
    return go("booklet");
  }
  function goBack() {
    const list = questions().map(([k]) => k);
    if (stage === "vaccines") return go("welcome");
    if (stage === "age") return go("vaccines");
    if (stage === "question") return go(list.indexOf(qKey) > 0 ? "question" : "age", list[list.indexOf(qKey) - 1]);
    if (stage === "booklet") return list.length && secure() && !allRed() ? go("question", list[list.length - 1]) : go(secure() ? "age" : "vaccines");
    if (stage === "result") return go("booklet");
    return go("vaccines");
  }
  const allRed = () => selected.length > 0 && selected.every((vaccine) => preRed.has(vaccine));

  function checkBody(withAnswers) {
    const body = { vaccines: selected, canton: pharmacyCanton() };
    if (!withAnswers) return { ...body, birth: birthDate ?? undefined };
    const relevant = new Set(questions().map(([key]) => key));
    const sent = {};
    for (const [key, value] of Object.entries(answers)) {
      if (!relevant.has(key)) continue;
      sent[key] = value === "yes" ? true : value === "no" ? false : null;
    }
    return { ...body, birth: birthDate ?? undefined, answers: sent,
      // Booklet history is health data too; never send it from an insecure remote kiosk.
      has_booklet: secure() && hasBooklet ? hasBooklet === "yes" : undefined };
  }

  async function runCheck(withAnswers) {
    const activeVisit = visit;
    renderChecking();
    try {
      const out = await call("check", { method: "POST", body: checkBody(withAnswers), signal: AbortSignal.timeout(8000) });
      if (visit !== activeVisit) return null;
      return out;
    } catch {
      if (visit !== activeVisit) return null;
      retryFn = withAnswers ? finalCheck : afterAge;
      stage = "error";
      render();
      return null;
    }
  }

  // After the birth date: anything certainly refused (under 16, vaccine not allowed here for that age) skips its questions.
  async function afterAge() {
    const out = await runCheck(false);
    if (!out) return;
    preRed = new Set(out.results.filter((r) => r.color === "red").map((r) => r.vaccine));
    if (allRed()) return showResult(out);
    go("question", questions()[0][0]);
  }

  async function finalCheck() {
    const out = await runCheck(true);
    if (!out) return;
    if (!secure()) {
      for (const r of out.results) if (r.color !== "red") { r.color = "amber"; r.reasons = ["no_secure"]; }
    }
    fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canton: out.canton, mode: "kiosk", results: out.results.map((r) => ({
        vaccine: r.vaccine, outcome: r.color, reason: r.reasons[0] || "",
      })) }), cache: "no-store" }).catch(() => {});
    showResult(out);
  }
  function showResult(out) {
    result = out;
    go("result");
  }

  async function beforeQuestions() {
    if (!secure()) return go("booklet");
    go("age");
  }

  async function takeNumber(vaccinesForTicket) {
    if (busy) return;
    const activeVisit = visit;
    busy = true;
    languagePicker.disabled = true;
    content.querySelectorAll("button").forEach((node) => { node.disabled = true; });
    try {
      requestKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const body = { vaccines: vaccinesForTicket, registration_key: requestKey, kiosk };
      // answers go with the ticket only on a secure connection, only for the ticketed vaccines, as before
      const saved = selected;
      selected = vaccinesForTicket;
      const relevant = new Set(questions().map(([key]) => key));
      const known = Object.fromEntries(Object.entries(answers).filter(([key, answer]) => relevant.has(key) && ["yes", "no"].includes(answer))
        .map(([key, answer]) => [key, answer === "yes"]));
      ticketNeedsPrescription = prescriptionNeeded();
      selected = saved;
      if (secure() && (birthDate !== null || Object.keys(known).length))
        body.intake = { birth: birthDate, answers: known };
      const out = await call(body.intake ? "prepare" : "register", { method: "POST", body, signal: AbortSignal.timeout(10000) });
      if (visit !== activeVisit) return;
      ticket = out;
      ticketed = vaccinesForTicket;
      stage = "ticket";
      answers = {};
      birthDate = null;
      birthDraft = "";
      result = null;
      showTicket(true);
      armIdle();
      poll = setInterval(() => void refresh(), 4000);
    } catch {
      if (visit !== activeVisit) return;
      retryFn = () => takeNumber(vaccinesForTicket);
      stage = "error";
      render();
    } finally {
      if (visit === activeVisit) {
        busy = false;
        languagePicker.disabled = false;
      }
    }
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

  // ---- events ----
  function answerQuestion(value) {
    answers[qKey] = value;
    const key = qKey;
    content.querySelectorAll(".kx-answer").forEach((node) => node.setAttribute("aria-pressed", String(node.dataset.value === value)));
    setTimeout(() => { if (stage === "question" && qKey === key) goAfter(key); }, 220);
  }
  // "No to all remaining questions": unanswered questions (this one and the next ones) become No,
  // answers already given stay; the pharmacy check still runs on every answer.
  function answerNoToAll() {
    for (let pass = 0; pass < 5; pass++) {   // a No can change which questions follow
      const open = questions().map(([k]) => k).filter((k) => answers[k] == null);
      if (!open.length) break;
      for (const k of open) answers[k] = "no";
    }
    go("booklet");
  }
  const actions = {
    start: () => go("vaccines"),
    "no-to-all": () => answerNoToAll(),
    lang: (node) => { languagePicker.value = node.dataset.lang; languagePicker.dispatchEvent(new Event("change")); },
    lost: () => { lostFrom = stage; stopAudio(); go("lost"); },
    "lost-back": () => go(lostFrom === "lost" ? "welcome" : lostFrom),
    vacc: (node) => {
      const key = node.dataset.v;
      selected = selected.includes(key) ? selected.filter((v) => v !== key) : [...selected, key];
      node.setAttribute("aria-pressed", String(selected.includes(key)));
      content.querySelector('[data-act="vaccines-next"]').disabled = !selected.length;
    },
    "vaccines-next": () => { preRed = new Set(); void beforeQuestions(); },
    "age-next": () => { if (!birthDateValid(birthDraft)) return; birthDate = birthDraft; void afterAge(); },
    "age-skip": () => { birthDate = null; birthDraft = ""; void afterAge(); },
    answer: (node) => answerQuestion(node.dataset.value),
    booklet: (node) => {
      hasBooklet = node.dataset.value;
      renderBooklet();
    },
    "booklet-next": () => void finalCheck(),
    back: () => goBack(),
    cancel: () => registration(true),
    "get-ticket": () => void takeNumber(result.results.filter((r) => r.color !== "red").map((r) => r.vaccine)),
    "no-ticket": () => go("noticket"),
    print: () => {
      document.body.classList.add("print-summary");
      try { window.print(); } finally { document.body.classList.remove("print-summary"); }
    },
    done: () => registration(true),
    receipt: () => { stopAudio(); receipt(dialog, ticket, undefined, copy); },
    retry: () => void retryFn?.(),
    anyway: () => void takeNumber(selected),
  };
  content.addEventListener("input", (event) => {
    if (event.target.id !== "kx-birth-date") return;
    birthDraft = event.target.value;
    const next = content.querySelector('[data-act="age-next"]');
    if (next) next.disabled = !birthDateValid(birthDraft);
  });
  content.addEventListener("change", (event) => {
    if (event.target.id !== "kx-birth-date") return;
    birthDraft = event.target.value;
    const next = content.querySelector('[data-act="age-next"]');
    if (next) next.disabled = !birthDateValid(birthDraft);
  });
  content.addEventListener("click", (event) => {
    const node = event.target.closest("[data-act]");
    if (node && !node.disabled) actions[node.dataset.act]?.(node);
  });
  // The whole welcome screen is a start button, except the controls on it.
  document.querySelector("main").addEventListener("click", (event) => {
    if (stage !== "welcome" || event.target.closest("button, select, a, #kiosk-settings, #kiosk-dosi, dialog")) return;
    go("vaccines");
  });
  dosiHost.addEventListener("click", () => {
    setDosi("hello", false);
    armIdle();
  });
  dosiHost.style.cursor = "pointer";
  dosiHost.setAttribute("aria-hidden", "true");

  document.querySelector("#kiosk-seg")?.addEventListener("click", (event) => {
    const node = event.target.closest("[data-lang]");
    if (!node || languagePicker.disabled || languagePicker.value === node.dataset.lang) return;
    languagePicker.value = node.dataset.lang;
    languagePicker.dispatchEvent(new Event("change"));
  });
  languagePicker.addEventListener("change", () => {
    setLanguage();
    render();
    armIdle();
  });
  voiceButton.addEventListener("click", () => {
    setVoice(!voice);
    if (voice) readInstructions();
    armIdle();
  });
  for (const event of ["pointerdown", "keydown"]) {
    document.querySelector("main").addEventListener(event, () => {
      armIdle();
      if (stage === "welcome") startAttract();
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAudio();
    else void refresh();
  });
  window.addEventListener("pagehide", () => registration());
  mountDosi();
  registration();
  document.querySelector("#kiosk-settings").hidden = false;
})();
