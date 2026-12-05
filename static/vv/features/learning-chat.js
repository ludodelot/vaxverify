// Learning mode conversation: mascot + deterministic quiz (no LLM) + free question (/api/ask) + optional voice.
// Only text written by the app or returned as an answer is ever spoken; the pharmacist's question never is.
(() => {
  "use strict";
  const X = (window.VVX = window.VVX || {});
  const esc = (s) => (window.VV?.esc ? window.VV.esc(s) : String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

  const M = {
    en: {
      title: "Dosi", hello: "Hi, I'm Dosi. I help you learn the vaccination rules.",
      askBtn: "Ask me", quizBtn: "Test me", askPrompt: "Go ahead, type your question. I only answer from the sources.",
      placeholder: "Your question…", send: "Send", next: "Next question", you: "You",
      quizQ: (v, l) => `Which of these is a rule for ${v} (${l})?`, right: "Correct!", wrong: "Not quite.",
      wrongFrom: (v) => `That one belongs to another vaccine (${v}).`, theRule: "The rule", source: "Source",
      streak: "Streak", correct: "Correct", noQuiz: "I can't build a question for this vaccine yet. Try another one.",
      rules: "Computed from the official rules · under 1 s", deepBtn: "Explain more (AI, ~20 s)", waiting: "Reading the sources…", sec: "s", notIn: "Not in the sources", doctor: "Please refer this to a doctor.",
      offline: "I can't check the sources right now; use the library on the right.",
      voiceOn: "Voice on", voiceOff: "Voice off", voiceLabel: "Read answers aloud", answerLabel: "Answer", dropped: "Some points were left out because they could not be backed by a quote.",
      num: ["One.", "Two.", "Three.", "Four."], pageAbbr: "p.", doc: "Document", ruleNote: "Rule texts are shown in the language of the rule sheet.",
    },
    de: {
      title: "Dosi", hello: "Hallo, ich bin Dosi. Ich helfe dir, die Impfregeln zu lernen.",
      askBtn: "Frag mich", quizBtn: "Teste mich", askPrompt: "Stell deine Frage. Ich antworte nur aus den Quellen.",
      placeholder: "Deine Frage…", send: "Senden", next: "Nächste Frage", you: "Du",
      quizQ: (v, l) => `Welche dieser Aussagen ist eine Regel für ${v} (${l})?`, right: "Richtig!", wrong: "Leider nicht.",
      wrongFrom: (v) => `Diese gehört zu einer anderen Impfung (${v}).`, theRule: "Die Regel", source: "Quelle",
      streak: "Serie", correct: "Richtig", noQuiz: "Für diese Impfung kann ich noch keine Frage bauen. Wähle eine andere.",
      rules: "Mit den offiziellen Regeln berechnet · unter 1 s", deepBtn: "Mehr erklären (KI, ~20 s)", waiting: "Ich lese die Quellen…", sec: "s", notIn: "Steht nicht in den Quellen", doctor: "Bitte an eine Ärztin oder einen Arzt verweisen.",
      offline: "Ich kann die Quellen gerade nicht abfragen; nutze die Bibliothek rechts.",
      voiceOn: "Stimme an", voiceOff: "Stimme aus", voiceLabel: "Antworten vorlesen", answerLabel: "Antwort", dropped: "Einige Punkte wurden weggelassen, weil sie sich nicht mit einem Zitat belegen liessen.",
      num: ["Eins.", "Zwei.", "Drei.", "Vier."], pageAbbr: "S.", doc: "Dokument", ruleNote: "Die Regeltexte stehen in der Sprache des Regelblatts.",
    },
    fr: {
      title: "Dosi", hello: "Salut, je suis Dosi. Je t'aide à apprendre les règles de vaccination.",
      askBtn: "Pose-moi une question", quizBtn: "Teste-moi", askPrompt: "Écris ta question. Je réponds uniquement à partir des sources.",
      placeholder: "Ta question…", send: "Envoyer", next: "Question suivante", you: "Toi",
      quizQ: (v, l) => `Laquelle de ces affirmations est une règle pour ${v} (${l}) ?`, right: "Exact !", wrong: "Pas tout à fait.",
      wrongFrom: (v) => `Celle-ci concerne un autre vaccin (${v}).`, theRule: "La règle", source: "Source",
      streak: "Série", correct: "Justes", noQuiz: "Je ne peux pas encore construire de question pour ce vaccin. Essaie-en un autre.",
      rules: "Calculé avec les règles officielles · moins d'1 s", deepBtn: "Expliquer plus (IA, ~20 s)", waiting: "Je lis les sources…", sec: "s", notIn: "Ne figure pas dans les sources", doctor: "À orienter vers un médecin.",
      offline: "Je ne peux pas consulter les sources pour le moment ; utilise la bibliothèque à droite.",
      voiceOn: "Voix activée", voiceOff: "Voix coupée", voiceLabel: "Lire les réponses à voix haute", answerLabel: "Réponse", dropped: "Certains points ont été omis faute de citation pour les appuyer.",
      num: ["Un.", "Deux.", "Trois.", "Quatre."], pageAbbr: "p.", doc: "Document", ruleNote: "Les textes des règles sont dans la langue de la fiche de règles.",
    },
    it: {
      title: "Dosi", hello: "Ciao, sono Dosi. Ti aiuto a imparare le regole sulle vaccinazioni.",
      askBtn: "Chiedimi", quizBtn: "Mettimi alla prova", askPrompt: "Scrivi la tua domanda. Rispondo solo dalle fonti.",
      placeholder: "La tua domanda…", send: "Invia", next: "Prossima domanda", you: "Tu",
      quizQ: (v, l) => `Quale di queste è una regola per ${v} (${l})?`, right: "Esatto!", wrong: "Non proprio.",
      wrongFrom: (v) => `Questa riguarda un altro vaccino (${v}).`, theRule: "La regola", source: "Fonte",
      streak: "Serie", correct: "Corrette", noQuiz: "Per ora non riesco a creare una domanda per questo vaccino. Provane un altro.",
      rules: "Calcolato con le regole ufficiali · meno di 1 s", deepBtn: "Spiega di più (IA, ~20 s)", waiting: "Sto leggendo le fonti…", sec: "s", notIn: "Non è nelle fonti", doctor: "Da indirizzare a un medico.",
      offline: "Ora non posso consultare le fonti; usa la biblioteca a destra.",
      voiceOn: "Voce attiva", voiceOff: "Voce spenta", voiceLabel: "Leggi le risposte ad alta voce", answerLabel: "Risposta", dropped: "Alcuni punti sono stati omessi perché non supportati da una citazione.",
      num: ["Uno.", "Due.", "Tre.", "Quattro."], pageAbbr: "p.", doc: "Documento", ruleNote: "I testi delle regole sono nella lingua del foglio regole.",
    },
  };
  const lang = () => (M[window.VV?.S?.lang] ? window.VV.S.lang : "en");
  const t = (k, ...a) => { const v = (M[lang()][k] ?? M.en[k] ?? k); return typeof v === "function" ? v(...a) : v; };


  // ---- Voice -----------------------------------------------------------------------
  // 1. Offline voice pack: Dosi's fixed lines (greeting, quiz, feedback, rule texts), recorded ONCE
  //    with ElevenLabs by tools/build_voice.py and shipped as mp3 files. Playing them sends nothing anywhere.
  // 2. A line without a recording: /api/voice accepts only exact phrases in phrases.json, else browser voice.
  // Free-question answers are always read by the browser voice (localOnly), never sent out.
  // A spoken text is a string or a list of segments [{ text, lang }] (rule texts are English in every UI language).
  const PACK_URL = "/static/vv/assets/voice/";
  const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  let pack = null, packLoad = null;
  const packReady = () => (packLoad ||= (typeof fetch === "function" ? fetch(PACK_URL + "manifest.json") : Promise.reject())
    .then((r) => (r.ok ? r.json() : null)).then((j) => { pack = j && j.clips ? j : null; }).catch(() => {}));
  const segsOf = (input, l) => (Array.isArray(input) ? input : [{ text: input, lang: l }]).map((s) => ({ text: norm(s.text), lang: s.lang || l })).filter((s) => s.text);
  const plain = (segs) => segs.map((s) => s.text).join(" ").slice(0, 700);
  const clipUrl = (s) => { const f = pack?.clips?.[`${s.lang}|${s.text}`]; return f ? PACK_URL + f : null; };
  const LOCALES = { de: "de-DE", fr: "fr-FR", it: "it-IT", en: "en-GB" };
  let audio = null, utter = null, voiceDownUntil = 0, speakToken = 0, activeUrls = [];
  function releaseUrls() {
    activeUrls.forEach((url) => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); });
    activeUrls = [];
  }
  function stopSpeaking() {
    speakToken++;
    if (audio) { try { audio.pause(); } catch { /* already stopped */ } audio = null; }
    releaseUrls();
    try { window.speechSynthesis?.cancel(); } catch { /* no speech support */ }
    utter = null;
  }
  function browserVoice(text, l, my, cb) {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") { cb.onEnd?.(); return; }
    const u = (utter = new SpeechSynthesisUtterance(text));
    u.lang = LOCALES[l] || "en-GB";
    const voice = (synth.getVoices?.() || []).find((v) => v.lang?.toLowerCase().startsWith(l));
    if (voice) u.voice = voice;
    u.onstart = () => { if (my === speakToken) cb.onStart?.(); };
    u.onend = u.onerror = () => { if (my === speakToken) cb.onEnd?.(); };
    synth.speak(u);
  }
  function playClips(urls, fallback, l, my, cb) {
    let i = 0, started = false;
    activeUrls = urls.filter((url) => typeof url === "string" && url.startsWith("blob:"));
    const finish = () => { audio = null; releaseUrls(); cb.onEnd?.(); };
    const next = () => {
      if (my !== speakToken) return;
      if (i >= urls.length) { finish(); return; }
      const a = (audio = new Audio(urls[i++]));
      a.onplaying = () => { if (!started && my === speakToken) { started = true; cb.onStart?.(); } };
      a.onended = next;
      a.onerror = () => { if (my !== speakToken || audio !== a) return; audio = null; releaseUrls(); browserVoice(fallback, l, my, started ? { onEnd: cb.onEnd } : cb); };
      a.play().catch(() => a.onerror());
    };
    next();
  }
  async function speak(input, l, cb = {}) {
    const segs = segsOf(input, l), clean = plain(segs);
    if (!clean) { cb.onEnd?.(); return; }
    stopSpeaking();
    const my = speakToken;
    if (cb.localOnly) { browserVoice(clean, l, my, cb); return; }
    await packReady();
    if (my !== speakToken) return;
    const urls = segs.map(clipUrl);
    if (urls.some((url) => !url) && Date.now() >= voiceDownUntil) {
      try {
        const r = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ segments: segs, lang: l }) });
        if (r.status === 422) { browserVoice(clean, l, my, cb); return; }
        if (!r.ok) throw new Error("Voice phrase unavailable");
        const url = URL.createObjectURL(await r.blob());
        if (my !== speakToken) { URL.revokeObjectURL(url); return; }
        urls.splice(0, urls.length, url);
      } catch {
        if (my !== speakToken) return;
        voiceDownUntil = Date.now() + 30000;
        browserVoice(clean, l, my, cb);
        return;
      }
    }
    if (urls.every(Boolean)) { playClips(urls, clean, l, my, cb); return; }
    if (my === speakToken) browserVoice(clean, l, my, cb);
  }
  speak.stop = stopSpeaking;
  X.speak = speak;

  // ---- Quiz: deterministic, built from window.TEAM.rules ------------------------------
  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const ruleText = (r) => String(r.rule || "").trim();
  // Simple token similarity (Jaccard) so look-alike rules are never offered together ("65+ one dose every autumn" vs "65+ one dose a year").
  const SIMILAR = 0.4;
  const tokens = (txt) => new Set(String(txt).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 || /\d/.test(w)));
  function similarity(a, b) {
    const A = tokens(a), B = tokens(b);
    if (!A.size || !B.size) return 0;
    let inter = 0; A.forEach((w) => { if (B.has(w)) inter++; });
    return inter / (A.size + B.size - inter);
  }
  // Correct answer: rule summary of the chosen vaccine. Distractors: real rules of the SAME layer from OTHER vaccines.
  function makeQuiz(rules, vaccine, opts = {}) {
    const rng = opts.rng || Math.random, seen = opts.seen || new Set();
    const own = rules.filter((r) => r.vaccine === vaccine && ruleText(r));
    const build = (pool) => {
      for (const correct of shuffle(pool, rng)) {
        const kept = [correct];
        const others = shuffle(rules.filter((r) => r.layer === correct.layer && r.vaccine !== vaccine && r.vaccine !== "all" && ruleText(r)), rng)
          .filter((r) => !kept.some((k) => ruleText(k) === ruleText(r) || similarity(ruleText(k), ruleText(r)) >= SIMILAR) && kept.push(r));
        if (others.length < 2) continue;
        const picked = others.slice(0, rng() < 0.5 ? 2 : 3);
        return { vaccine, layer: correct.layer, correctId: correct.id, options: shuffle([correct, ...picked], rng).map((r) => r.id) };
      }
      return null;
    };
    return build(own.filter((r) => !seen.has(r.id))) || (seen.size ? build(own) : null);
  }

  // ---- State -------------------------------------------------------------------------
  const KEY_SCORE = "vv.learning.score.v1", KEY_VOICE = "vv.learning.voice.v1";
  const store = {
    get(k) { try { return window.VV_TOUR_FRAME ? null : window.localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  };
  const chat = { thread: [], score: { streak: 0, right: 0, total: 0 }, voice: store.get(KEY_VOICE) === "1", mode: null, root: null, topic: null, seen: new Set(), mood: "idle", moodTimer: null, ctl: null, timer: null, secs: 0, started: false };
  try { const s = JSON.parse(store.get(KEY_SCORE) || "null"); if (s && Number.isFinite(s.streak)) chat.score = { streak: s.streak | 0, right: s.right | 0, total: s.total | 0 }; } catch { /* ignore bad data */ }
  const ruleById = (id) => window.TEAM.rules.find((r) => r.id === id);
  const docTitle = (r) => window.TEAM.documents?.find((d) => d.id === r.doc)?.title || r.doc || "—";
  const vacName = (v) => window.VV.TT("v", v);
  const layerName = (n) => window.VV.T(["l_safety", "l_medical", "l_canton", "l_okp"][n] || "l_medical");
  const $ = (sel) => chat.root?.querySelector(sel);

  function setMood(state, holdMs) {
    clearTimeout(chat.moodTimer);
    chat.mood = state;
    const el = chat.root && chat.root.querySelector(".lc-mascot");
    if (el) X.mascot.set(el, state);
    if (holdMs) chat.moodTimer = setTimeout(() => setMood("idle"), holdMs);
  }

  // Speak (or just animate) a text the app wrote. talk=false keeps the current expression.
  let spokenToken = 0;
  function say(text, { talk = true, then, localOnly = false } = {}) {
    const my = ++spokenToken, l = lang();
    const shown = plain(segsOf(text, l));
    X.speak?.stop();
    const done = () => { if (my !== spokenToken) return; if (talk && chat.mood === "talking") setMood("idle"); then?.(); };
    if (chat.voice && X.speak) {
      X.speak(text, l, { localOnly, onStart: () => { if (my === spokenToken && talk) setMood("talking"); }, onEnd: done });
    } else if (talk) {
      // no voice: keep the current expression (listening, happy, oops...) instead of fake talking
      setTimeout(done, Math.min(5000, 900 + shown.length * 28));
    } else { then && then(); }
  }

  // ---- Rendering ---------------------------------------------------------------------
  const srcFoot = (r) => `<footer class="lc-src">${esc(t("source"))}: ${esc(docTitle(r))}${r.page ? ` · ${esc(t("pageAbbr"))} ${esc(r.page)}` : ""}${X.srcLink?.(r.doc, r.page) || ""}</footer>`;
  const ruleBox = (r) => `<div class="lc-rule"><strong>${esc(t("theRule"))} ${esc(r.id)}</strong><p>${esc(ruleText(r))}</p>${r.quote ? `<blockquote lang="de">«${esc(r.quote)}»</blockquote>` : ""}${srcFoot(r)}</div>`;

  function quizHtml(e, idx) {
    const picked = e.picked, last = idx === chat.thread.length - 1;
    const opts = e.q.options.map((id) => {
      const r = ruleById(id);
      const cls = picked ? (id === e.q.correctId ? "is-right" : id === picked ? "is-wrong" : "is-dim") : "";
      return `<button type="button" class="lc-opt ${cls}" data-lc="opt" data-i="${idx}" data-id="${esc(id)}" ${picked ? "disabled" : ""}>${esc(ruleText(r))}</button>`;
    }).join("");
    let fb = "";
    if (picked) {
      const ok = picked === e.q.correctId, correct = ruleById(e.q.correctId), pr = ruleById(picked);
      fb = `<div class="lc-feedback ${ok ? "ok" : "bad"}"><strong>${ok ? "🎉" : "❌"} ${esc(ok ? t("right") : t("wrong"))}</strong>${!ok && pr ? ` ${esc(t("wrongFrom", vacName(pr.vaccine)))}` : ""}${ruleBox(correct)}${last ? `<button type="button" class="btn lc-next" data-lc="quiz">${esc(t("next"))}</button>` : ""}</div>`;
    }
    return `<div class="lc-msg lc-bot"><p>${esc(t("quizQ", vacName(e.q.vaccine), layerName(e.q.layer)))}</p><div class="lc-opts" role="group">${opts}</div>${fb}</div>`;
  }
  const link = (s) => (s && /^https?:\/\//.test(s.url || "") ? ` · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.url)}</a>` : "");
  function askHtml(e) {
    const d = e.data;
    if (e.status === "loading") return `<div class="lc-msg lc-bot" aria-busy="true"><p>${esc(t("waiting"))} <span id="lc-secs">${chat.secs}</span> ${esc(t("sec"))}</p></div>`;
    if (e.status === "off") return `<div class="lc-msg lc-bot lc-off"><p>${esc(t("offline"))}</p></div>`;
    const pts = (d.points || []).map((p) => {
      const s = (d.sources || {})[p.quote_source];
      return `<li><p>${esc(p.text)}</p>${p.quote ? `<blockquote lang="de">«${esc(p.quote)}»${s ? `<footer>${esc(s.title)}${s.date ? ` · ${esc(s.date)}` : ""}${link(s)}</footer>` : ""}</blockquote>` : ""}</li>`;
    }).join("");
    return `<div class="lc-msg lc-bot"><p><strong>${esc(d.short_answer || "")}</strong></p>${pts ? `<ul class="lc-points">${pts}</ul>` : ""}
      ${d.not_in_sources ? `<div class="lc-note lc-missing"><strong>${esc(t("notIn"))}</strong><p>${esc(d.not_in_sources)}</p></div>` : ""}
      ${d.refer_to_doctor ? `<div class="lc-note lc-doctor"><strong>${esc(t("doctor"))}</strong></div>` : ""}
      ${d.dropped_points?.length ? `<p class="lc-fine">${esc(t("dropped"))}</p>` : ""}
      ${d.mode === "rules" ? `<p class="lc-fine">${esc(t("rules"))}</p><button type="button" class="btn lc-deep" data-lc="deep" data-q="${esc(e.q || "")}">${esc(t("deepBtn"))}</button>` : ""}</div>`;
  }
  function entryHtml(e, i) {
    if (e.k === "hello") return `<div class="lc-msg lc-bot"><p>${esc(t("hello"))}</p></div>`;
    if (e.k === "prompt") return `<div class="lc-msg lc-bot"><p>${esc(t("askPrompt"))}</p></div>`;
    if (e.k === "noquiz") return `<div class="lc-msg lc-bot"><p>${esc(t("noQuiz"))}</p></div>`;
    if (e.k === "user") return `<div class="lc-msg lc-me"><p>${esc(e.text)}</p></div>`;
    if (e.k === "quiz") return quizHtml(e, i);
    if (e.k === "ask") return askHtml(e);
    return "";
  }
  const scoreHtml = () => `${esc(t("streak"))} <strong>${chat.score.streak}</strong> · ${esc(t("correct"))} <strong>${chat.score.right}/${chat.score.total}</strong>`;
  const SPEAKER = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="lc-waves" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;

  function renderThread() {
    const th = $(".lc-thread"); if (!th) return;
    th.innerHTML = chat.thread.map(entryHtml).join("");
    th.scrollTop = th.scrollHeight;
    const sc = $(".lc-score"); if (sc) sc.innerHTML = scoreHtml();
  }
  function renderShell() {
    const L = lang();
    chat.root.innerHTML = `<section class="learning-chat" lang="${L}" aria-label="${esc(t("title"))}">
      <div class="lc-stage"><div class="lc-mascot">${X.mascot.svg(chat.mood, { size: 210 })}</div>
        <div class="lc-meta"><h2>${esc(t("title"))}</h2><p class="lc-score" aria-live="polite"></p>
          <button type="button" class="lc-voice" data-lc="voice" aria-pressed="${chat.voice}" title="${esc(t("voiceLabel"))}">${SPEAKER}<span>${esc(chat.voice ? t("voiceOn") : t("voiceOff"))}</span></button></div></div>
      <div class="lc-thread" role="log" aria-live="polite" aria-label="${esc(t("answerLabel"))}"></div>
      <div class="lc-actions"><button type="button" class="btn" data-lc="ask">${esc(t("askBtn"))}</button><button type="button" class="btn" data-lc="quiz">${esc(t("quizBtn"))}</button></div>
      <form class="lc-form" ${chat.mode === "ask" ? "" : "hidden"} autocomplete="off"><label class="lc-sr" for="lc-q">${esc(t("askBtn"))}</label><input class="input" id="lc-q" maxlength="500" placeholder="${esc(t("placeholder"))}"><button class="btn" type="submit">${esc(t("send"))}</button></form>
    </section>`;
    renderThread();
  }

  // ---- Spoken lines (also listed for the offline voice pack) ----------------------------
  const RULE_LANG = "en"; // the rule sheet is written in English
  const quizSegments = (q, L = lang()) => [
    { text: t("quizQ", vacName(q.vaccine), layerName(q.layer)), lang: L },
    ...q.options.flatMap((id, i) => [{ text: (M[L].num || M.en.num)[i], lang: L }, { text: ruleText(ruleById(id)), lang: RULE_LANG }]),
  ];
  // Every fixed line Dosi can say, per language: input for tools/build_voice.py (see tools/voice_phrases.js).
  function voicePhrases() {
    const S = window.VV.S, keep = S.lang, out = [], add = (text, l) => { text = norm(text); if (text) out.push({ lang: l, text }); };
    const rules = window.TEAM.rules.filter((r) => ruleText(r));
    const vaccines = [...new Set(rules.map((r) => r.vaccine))];
    try {
      for (const L of Object.keys(M)) {
        S.lang = L;
        ["hello", "askPrompt", "noQuiz", "offline", "right", "wrong"].forEach((k) => add(t(k), L));
        (M[L].num || []).forEach((n) => add(n, L));
        for (const v of vaccines) for (const layer of [...new Set(rules.filter((r) => r.vaccine === v).map((r) => r.layer))]) add(t("quizQ", vacName(v), layerName(layer)), L);
      }
    } finally { S.lang = keep; }
    rules.forEach((r) => add(ruleText(r), RULE_LANG));
    const seen = new Set();
    return out.filter((p) => { const k = `${p.lang}|${p.text}`; return !seen.has(k) && seen.add(k); });
  }

  // ---- Actions -----------------------------------------------------------------------
  function startQuiz() {
    abortAsk();
    chat.mode = "quiz";
    const q = makeQuiz(window.TEAM.rules, chat.topic, { seen: chat.seen });
    if (!q) { chat.thread.push({ k: "noquiz" }); setMood("unsure"); renderThread(); say(t("noQuiz"), { talk: false }); return; }
    chat.seen.add(q.correctId);
    chat.thread.push({ k: "quiz", q, picked: null });
    $(".lc-form")?.setAttribute("hidden", "");
    setMood("listening");
    renderThread();
    say(quizSegments(q), { talk: chat.voice });
  }
  function pick(i, id) {
    const e = chat.thread[i];
    if (!e || e.k !== "quiz" || e.picked) return;
    e.picked = id;
    const ok = id === e.q.correctId;
    chat.score.total++;
    if (ok) { chat.score.right++; chat.score.streak++; } else chat.score.streak = 0;
    store.set(KEY_SCORE, JSON.stringify(chat.score));
    setMood(ok ? (chat.score.streak >= 3 ? "celebrate" : "happy") : "oops", 2800);
    renderThread();
    $(".lc-next")?.focus({ preventScroll: true });
    say([{ text: ok ? t("right") : t("wrong"), lang: lang() }, { text: ruleText(ruleById(e.q.correctId)), lang: RULE_LANG }], { talk: false });
  }
  function openAsk() {
    chat.mode = "ask";
    if (chat.thread[chat.thread.length - 1]?.k !== "prompt") chat.thread.push({ k: "prompt" });
    const f = $(".lc-form"); f?.removeAttribute("hidden");
    setMood("listening");
    renderThread();
    $("#lc-q")?.focus();
    say(t("askPrompt"), { talk: false });
  }
  function abortAsk() {
    chat.ctl?.abort(); chat.ctl = null; clearInterval(chat.timer); chat.timer = null;
    const last = chat.thread[chat.thread.length - 1];
    if (last?.k === "ask" && last.status === "loading") chat.thread.pop();
  }
  function spokenAnswer(d) {
    const parts = [d.short_answer, ...(d.points || []).map((p) => p.text)].filter(Boolean);
    let out = "";
    for (const p of parts) { if ((out + " " + p).length > 700) break; out = out ? `${out} ${p}` : p; }
    return out || String(d.short_answer || "").slice(0, 700);
  }
  function ask(question, deep = false, prepared = null) { // deep: skip the instant rules answer ("Explain more")
    abortAsk();
    X.speak?.stop();
    if (!deep) chat.thread.push({ k: "user", text: question });
    const entry = { k: "ask", status: "loading", data: null, q: question };
    chat.thread.push(entry);
    const ctl = (chat.ctl = new AbortController()), t0 = Date.now();
    chat.secs = 0;
    setMood("thinking");
    if (!prepared) chat.timer = setInterval(() => { chat.secs = Math.round((Date.now() - t0) / 1000); const s = document.getElementById("lc-secs"); if (s) s.textContent = chat.secs; }, 1000);
    renderThread();
    const finish = (status, data) => {
      if (chat.ctl !== ctl) return;
      clearInterval(chat.timer); chat.timer = null; chat.ctl = null;
      entry.status = status; entry.data = data;
      renderThread();
      if (status === "off") { setMood("unsure"); say(t("offline"), { talk: false }); return; }
      const after = data.not_in_sources ? "unsure" : data.refer_to_doctor ? "careful" : "idle";
      if (prepared) { setMood(after); return; }
      say(spokenAnswer(data), { localOnly: true, then: () => setMood(after) });
      if (!data.short_answer) setMood(after);
    };
    if (prepared) return () => finish("done", prepared);
    fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify({ question: question.slice(0, 1000), canton: null, lang: lang(), deep }) })
      .then((r) => (r.ok ? r.json() : { unavailable: true }))
      .then((d) => (d && !d.unavailable ? finish("done", d) : finish("off", null)))
      .catch((e) => { if (e.name !== "AbortError") finish("off", null); });
  }

  function onClick(ev) {
    const b = ev.target.closest("[data-lc]"); if (!b || !chat.root?.contains(b)) return;
    const a = b.dataset.lc;
    if (a === "quiz") startQuiz();
    else if (a === "ask") openAsk();
    else if (a === "deep") ask(b.dataset.q || "", true);
    else if (a === "opt") pick(Number(b.dataset.i), b.dataset.id);
    else if (a === "voice") {
      chat.voice = !chat.voice; store.set(KEY_VOICE, chat.voice ? "1" : "0");
      if (!chat.voice) { spokenToken++; X.speak?.stop(); if (chat.mood === "talking") setMood("idle"); }
      b.setAttribute("aria-pressed", String(chat.voice)); b.querySelector("span").textContent = chat.voice ? t("voiceOn") : t("voiceOff");
    }
  }
  function onSubmit(ev) {
    ev.preventDefault();
    const input = ev.target.querySelector("#lc-q"), q = (input.value || "").trim();
    if (!q) return;
    input.value = "";
    ask(q);
  }

  function mount(root, topic) {
    if (!root) return;
    chat.root = root; chat.topic = topic;
    renderShell();
    if (!root.dataset.lcBound) { root.dataset.lcBound = "1"; root.addEventListener("click", onClick); root.addEventListener("submit", (ev) => { if (ev.target.classList?.contains("lc-form")) onSubmit(ev); }); }
    if (!chat.started) {
      chat.started = true;
      chat.thread.push({ k: "hello" });
      renderThread();
      setMood("hello", 2000);
      say(t("hello"), { talk: chat.voice });
    } else setMood(chat.ctl ? "thinking" : chat.mood === "talking" ? "idle" : chat.mood);
  }

  // Replay the paired, rules-generated training exchange in the normal chat thread.
  function beginReplay(sample) {
    if (!window.VV_TOUR_FRAME) return;
    chat.thread = [];
    return ask(sample.question, false, sample.answer);
  }
  X.learningChat = { mount, beginReplay, makeQuiz, similarity, SIMILAR, messages: M, voicePhrases };
})();
