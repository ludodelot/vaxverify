// Run with node --test tests/test_learning_chat.cjs. Quiz is deterministic data, no LLM.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const window = { VVX: {} };
const context = vm.createContext({ window, document: {}, localStorage: {}, setTimeout, clearTimeout, console });
for (const f of ["data/team-data.js", "features/learning-chat.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv", f), "utf8"), context, { filename: f });
}
const { makeQuiz, similarity, SIMILAR, messages } = window.VVX.learningChat;
const rules = window.TEAM.rules;
const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
const lcg = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test("distractors are real rules of the same layer from other vaccines, distinct from the correct one", () => {
  let built = 0;
  for (const vaccine of window.VVX.VACCINES || ["influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"]) {
    for (let seed = 1; seed <= 40; seed++) {
      const q = makeQuiz(rules, vaccine, { rng: lcg(seed) });
      if (!q) continue;
      built++;
      const correct = byId[q.correctId];
      assert.equal(correct.vaccine, vaccine);
      assert.ok(q.options.length >= 3 && q.options.length <= 4);
      assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(q.options.includes(q.correctId));
      const texts = q.options.map((id) => byId[id].rule);
      assert.equal(new Set(texts).size, texts.length, "texts must be distinct");
      for (const i of q.options) for (const j of q.options) {
        if (i < j) assert.ok(similarity(byId[i].rule, byId[j].rule) < SIMILAR, `${i} ~ ${j}`);
      }
      for (const id of q.options.filter((x) => x !== q.correctId)) {
        assert.equal(byId[id].layer, correct.layer);
        assert.notEqual(byId[id].vaccine, vaccine);
        assert.notEqual(byId[id].vaccine, "all");
      }
    }
  }
  assert.ok(built > 100);
});

test("quiz is reproducible with the same seed and skips seen rules", () => {
  assert.deepEqual(makeQuiz(rules, "influenza", { rng: lcg(7) }), makeQuiz(rules, "influenza", { rng: lcg(7) }));
  const seen = new Set();
  const a = makeQuiz(rules, "zoster", { rng: lcg(3), seen }); seen.add(a.correctId);
  const b = makeQuiz(rules, "zoster", { rng: lcg(3), seen });
  assert.notEqual(a.correctId, b.correctId);
});

test("all four languages carry the same keys and name the mascot", () => {
  const keys = Object.keys(messages.en).sort();
  for (const l of ["de", "fr", "it"]) assert.deepEqual(Object.keys(messages[l]).sort(), keys);
  for (const l of ["en", "de", "fr", "it"]) assert.match(messages[l].hello, /Dosi/);
});

test("look-alike rules are similar, unrelated ones are not", () => {
  assert.ok(similarity("Everyone 65+: one flu dose every year.", "65+: one dose every autumn, flu") >= SIMILAR);
  assert.ok(similarity("Everyone 65+: one flu dose every year.", "Do not vaccinate during an active shingles episode") < SIMILAR);
  assert.equal(similarity("", "x"), 0);
});

test("mascot: animated states have an 8-frame sprite sheet, still states a PNG", () => {
  const w2 = { VVX: {} };
  const ctx = vm.createContext({ window: w2, document: {}, setTimeout, clearTimeout, Image: function () {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/mascot.js"), "utf8"), ctx);
  const m = w2.VVX.mascot, assets = path.join(__dirname, "../static/vv/assets/mascot");
  assert.equal(m.html, m.svg);
  for (const a of Object.keys(m.ANIM)) assert.ok(fs.existsSync(path.join(assets, "anim", `${a}.webp`)), `${a}.webp`);
  for (const f of ["listening", "careful", "pointing", "sleepy", "sleeping", "curious", "idle"]) assert.ok(fs.existsSync(path.join(assets, `dosi-${f}.webp`)), f);
  for (const st of m.STATES) {
    const html = m.svg(st);
    assert.match(html, /<div class="dosi"/);
    assert.match(html, /aria-label="Dosi, mascot"/);
    assert.ok(m.ANIM[st] || ["listening", "careful", "pointing", "sleepy", "sleeping", "curious"].includes(st), st);
  }
  // sheets are 8 frames of the same size
  const head = fs.readFileSync(path.join(assets, "anim", "idle.webp"));
  assert.equal(head.subarray(0, 4).toString(), "RIFF");
  const w = head.readUIntLE(24, 3) + 1, h = head.readUIntLE(27, 3) + 1;
  // 8 frames of 350x420, or a whole-number upscale of it (tools/enhance_mascot.py makes 700x840)
  assert.equal(w % 8, 0); assert.equal((w / 8) * 420, 350 * h); assert.ok(h >= 420 && h % 420 === 0, `height ${h}`);
});

test("sprite sequences stay inside the 8 frames and talking is a soft pattern", () => {
  const w2 = { VVX: {} };
  const ctx = vm.createContext({ window: w2, document: {}, setTimeout, clearTimeout, Image: function () {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/mascot.js"), "utf8"), ctx);
  const { ANIM } = w2.VVX.mascot;
  for (const [name, c] of Object.entries(ANIM)) {
    assert.ok(c.seq.every((i) => i >= 0 && i < 8), name);
    assert.ok(c.fps <= 10, `${name} fps`);
  }
  assert.ok(ANIM.talking.fps <= 8 && ANIM.talking.seq.length === 4);
});

test("offline voice pack lists every fixed line, rule texts once in English", () => {
  window.VV = { S: { lang: "de" }, T: (k) => k, TT: (g, k) => k };
  const phrases = window.VVX.learningChat.voicePhrases();
  assert.equal(window.VV.S.lang, "de", "language restored");
  for (const L of ["en", "de", "fr", "it"]) {
    const mine = phrases.filter((p) => p.lang === L).map((p) => p.text);
    for (const k of ["hello", "right", "wrong"]) assert.ok(mine.includes(messages[L][k]), `${L} ${k}`);
    messages[L].num.forEach((n) => assert.ok(mine.includes(n), `${L} ${n}`));
  }
  for (const r of rules.filter((r) => String(r.rule || "").trim())) assert.ok(phrases.some((p) => p.lang === "en" && p.text === r.rule.replace(/\s+/g, " ").trim()), r.id);
  assert.equal(new Set(phrases.map((p) => p.lang + "|" + p.text)).size, phrases.length, "no duplicates");
});

test("an unapproved kiosk phrase does not disable ElevenLabs for the next learning line", async () => {
  let voiceRequests = 0, browserSpeeches = 0, audioPlayers = 0;
  const w = { VVX: {}, speechSynthesis: {
    getVoices: () => [], cancel: () => {}, speak: () => { browserSpeeches++; },
  } };
  const ctx = vm.createContext({
    window: w, document: {}, localStorage: {}, setTimeout, clearTimeout, console,
    SpeechSynthesisUtterance: function (text) { this.text = text; },
    fetch: async (url) => {
      if (url.endsWith("manifest.json")) return { ok: false };
      voiceRequests++;
      return voiceRequests === 1
        ? { ok: false, status: 422 }
        : { ok: true, status: 200, blob: async () => ({}) };
    },
    URL: { createObjectURL: () => "blob:fixture", revokeObjectURL: () => {} },
    Audio: function () { audioPlayers++; this.play = () => Promise.resolve(); this.pause = () => {}; },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/learning-chat.js"), "utf8"), ctx);
  await w.VVX.speak([{ text: "Correct!", lang: "en" }], "en");
  await w.VVX.speak([{ text: "Correct!", lang: "en" }], "en");
  assert.equal(voiceRequests, 2, "the second approved line should still reach ElevenLabs");
  assert.equal(browserSpeeches, 1, "only the rejected kiosk phrase should use browser speech");
  assert.equal(audioPlayers, 1, "the following approved phrase should play the ElevenLabs audio");
});
