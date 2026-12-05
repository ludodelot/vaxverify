// Booklet dates typed or corrected on the Review screen -> ISO date + precision.
// Same rules as parse_date in app/extract.py and SwissDateParser.java:
//   "12.03.19" -> day, "3/2021" or "07.98" -> month (first day), "2015" -> year (1 January).
// Stamped month names in DE/FR/IT/EN are rewritten to digits first: "02. JUNI 1996" -> "02.06.1996",
// "03. FEB. 1997" -> "03.02.1997", "08. LUG. 2010" -> "08.07.2010", "Juli 98" -> "07.98".
// An abbreviation must be a >= 3-letter prefix of ONE month ("Jui" = juin or juillet stays unreadable).
// Impossible dates (31.02.) and dates after `today` are rejected, never guessed.
(() => {
  const VVX = (window.VVX = window.VVX || {});
  // index = month - 1; accents folded, lowercase (same table as MONTH_NAMES in app/extract.py)
  const MONTH_NAMES = [
    ["januar", "janvier", "gennaio", "january", "janv"], ["februar", "fevrier", "febbraio", "february", "fevr"],
    ["marz", "maerz", "mars", "marzo", "march"], ["april", "avril", "aprile"], ["mai", "maggio", "may"],
    ["juni", "juin", "giugno", "june"], ["juli", "juillet", "luglio", "july"], ["august", "aout", "agosto"],
    ["september", "septembre", "settembre", "sept"], ["oktober", "octobre", "ottobre", "october"],
    ["november", "novembre"], ["dezember", "decembre", "dicembre", "december"],
  ];
  const p2 = (n) => String(n).padStart(2, "0");

  VVX.monthNumber = (word) => {
    const w = (word || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[. ]/g, "");
    if (w.length < 3 || !/^[a-z]+$/.test(w)) return 0;
    const hits = new Set();
    MONTH_NAMES.forEach((names, i) => { if (names.some((n) => n.startsWith(w))) hits.add(i + 1); });
    return hits.size === 1 ? [...hits][0] : 0;
  };

  VVX.normalizeMonthNames = (txt) => {
    const m = (txt || "").trim().match(/^(?:(\d{1,2})\s*[./-]?\s*)?(\p{L}+)\.?\s*[./-]?\s*(\d{4}|\d{2})$/u);
    const mo = m ? VVX.monthNumber(m[2]) : 0;
    if (!mo) return txt;
    return m[1] ? `${p2(+m[1])}.${p2(mo)}.${m[3]}` : `${p2(mo)}.${m[3]}`;
  };

  // today: "YYYY-MM-DD" (the review's reference day)
  VVX.parseDateInput = (txt, today) => {
    const t = (VVX.normalizeMonthNames(txt) || "").trim().replace(/\s/g, "");
    if (!t) return { ok: false, empty: true };
    const yy = (y) => { y = +y; return y < 100 ? (y <= +today.slice(2, 4) ? 2000 + y : 1900 + y) : y; };
    let m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
    if (m) {
      const y = yy(m[3]), mo = +m[2], d = +m[1];
      const dt = new Date(Date.UTC(y, mo - 1, d));
      const iso = `${y}-${p2(mo)}-${p2(d)}`;
      return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && iso <= today ? { ok: true, iso, prec: "day" } : { ok: false };
    }
    m = t.match(/^(\d{1,2})[./-](\d{4}|\d{2})$/);
    if (m && +m[1] >= 1 && +m[1] <= 12) {
      const iso = `${yy(m[2])}-${p2(+m[1])}-01`;
      return iso <= today ? { ok: true, iso, prec: "month" } : { ok: false };
    }
    if (/^(19|20)\d{2}$/.test(t)) return { ok: true, iso: `${t}-01-01`, prec: "year" };
    return { ok: false };
  };
})();
