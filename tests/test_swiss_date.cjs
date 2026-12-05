// Run with node --test tests/test_swiss_date.cjs.
// Review screen "Date" field: the real features/swiss-date.js, no browser.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const window = { VVX: {} };
vm.runInContext(fs.readFileSync(path.join(__dirname, "../static/vv/features/swiss-date.js"), "utf8"), vm.createContext({ window }));
const X = window.VVX;
const TODAY = "2026-12-05";

const CASES = [
  ["02. JUNI 1996", "02.06.1996", "1996-06-02"],
  ["15. JULI 1998", "15.07.1998", "1998-07-15"],
  ["03. FEB. 1997", "03.02.1997", "1997-02-03"],
  ["11. NOV. 1996", "11.11.1996", "1996-11-11"],
  ["12. JUIN 2005", "12.06.2005", "2005-06-12"],
  ["08. LUG. 2010", "08.07.2010", "2010-07-08"],
  ["15. Juli 98", "15.07.98", "1998-07-15"],
  ["02. MÄRZ 1999", "02.03.1999", "1999-03-02"],
  ["5 déc. 2001", "05.12.2001", "2001-12-05"],
];

test("stamped month names normalise to DD.MM.YYYY and parse as a day", () => {
  for (const [text, norm, iso] of CASES) {
    assert.equal(X.normalizeMonthNames(text), norm, text);
    assert.deepEqual({ ...X.parseDateInput(text, TODAY) }, { ok: true, iso, prec: "day" }, text);
  }
});

test("month + year only, and plain numeric dates still work", () => {
  assert.deepEqual({ ...X.parseDateInput("JUNI 1996", TODAY) }, { ok: true, iso: "1996-06-01", prec: "month" });
  assert.deepEqual({ ...X.parseDateInput("02.06.1996", TODAY) }, { ok: true, iso: "1996-06-02", prec: "day" });
  assert.deepEqual({ ...X.parseDateInput("4.4.96", TODAY) }, { ok: true, iso: "1996-04-04", prec: "day" });
  assert.deepEqual({ ...X.parseDateInput("2015", TODAY) }, { ok: true, iso: "2015-01-01", prec: "year" });
  assert.equal(X.parseDateInput("  ", TODAY).empty, true);
});

test("ambiguous, impossible or future dates are rejected, not guessed", () => {
  for (const t of ["12. JUI 2005", "02. JU 1996", "31. FEB. 1997", "02. JUNI 2030", "Booster"]) {
    assert.equal(X.parseDateInput(t, TODAY).ok, false, t);
  }
});

test("month names come from locale data: all Swiss languages and English", () => {
  const cases = [["7.Mai76", "1976-05-07"], ["7. Mai 76", "1976-05-07"], ["3. favrer 1990", "1990-02-03"],
    ["12 matg 2001", "2001-05-12"], ["9 avust 1999", "1999-08-09"], ["4 May 2010", "2010-05-04"],
    ["21. Maerz 1995", "1995-03-21"], ["5 août 2003", "2003-08-05"], ["30. dic. 2004", "2004-12-30"]];
  for (const [text, iso] of cases) assert.deepEqual({ ...X.parseDateInput(text, TODAY) }, { ok: true, iso, prec: "day" }, text);
  const former = [["januar", "janvier", "gennaio", "january", "janv"], ["februar", "fevrier", "febbraio", "february", "fevr"],
    ["marz", "maerz", "mars", "marzo", "march"], ["april", "avril", "aprile"], ["mai", "maggio", "may"],
    ["juni", "juin", "giugno", "june"], ["juli", "juillet", "luglio", "july"], ["august", "aout", "agosto"],
    ["september", "septembre", "settembre", "sept"], ["oktober", "octobre", "ottobre", "october"],
    ["november", "novembre"], ["dezember", "decembre", "dicembre", "december"]];
  former.forEach((names, i) => names.forEach((n) => assert.equal(X.monthNumber(n), i + 1, n)));
  assert.equal(X.monthNumber("jui"), 0);
});

test("Romansh dates accept locale articles before month names", () => {
  const cases = [
    ["7 da schaner 2001", "2001-01-07"],
    ["7 d’avrigl 2001", "2001-04-07"],
    ["7 d'avrigl 2001", "2001-04-07"],
    ["10 d’october 2026", "2026-10-10"],
  ];
  for (const [text, iso] of cases) {
    assert.deepEqual({ ...X.parseDateInput(text, TODAY) }, { ok: true, iso, prec: "day" }, text);
  }
});
