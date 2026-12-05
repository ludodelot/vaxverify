// Run with node --test tests/test_ask_parse.cjs. Canton detection in quick questions and the chat.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = { VVX: {} };
vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/ask-x.js"), "utf8"),
  vm.createContext({ window, document: { addEventListener() {} } }));
const canton = (q) => window.VVX.parseQuestion(q).canton;

test("German words ending in -ge after an umlaut are not canton GE", () => {
  assert.equal(canton("Welche Einträge fehlen?"), "");
  assert.equal(canton("Welche Beiträge zahlt die OKP?"), "");
});

test("lower-case two-letter words are not canton codes", () => {
  assert.equal(canton("so what, ne pas oublier"), "");
});

test("canton names and capital codes are found", () => {
  assert.equal(canton("Darf die Apotheke in Neuenburg gegen Pneumokokken impfen?"), "NE");
  assert.equal(canton("Patient de 67 ans à Zurich"), "ZH");
  assert.equal(canton("vaccin à Genève"), "GE");
  assert.equal(canton("Grippe in ZH?"), "ZH");
  assert.equal(canton("Kanton BE, 55 Jahre"), "BE");
});
