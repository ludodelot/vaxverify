// Booklet dates typed or corrected on the Review screen -> ISO date + precision.
// Same rules as parse_date in app/extract.py and SwissDateParser.java:
//   "12.03.19" -> day, "3/2021" or "07.98" -> month (first day), "2015" -> year (1 January).
// Month names in DE/FR/IT/RM/EN are rewritten to digits first: "02. JUNI 1996" -> "02.06.1996",
// "03. FEB. 1997" -> "03.02.1997", "08. LUG. 2010" -> "08.07.2010", "Juli 98" -> "07.98".
// An abbreviation must be a >= 3-letter prefix of ONE month ("Jui" = juin or juillet stays unreadable).
// Impossible dates (31.02.) and dates after `today` are rejected, never guessed.
(() => {
  const VVX = (window.VVX = window.VVX || {});
  // Languages whose month names a booklet may use: the four Swiss national languages + English.
  const LOCALES = ["de-CH", "fr-CH", "it-CH", "rm-CH", "en"];
  const fold = (w) => w.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[. ]/g, "");
  // index = month - 1. Built from the browser's locale data (Intl / CLDR), not typed in: long and short
  // names, accents folded, dots removed ("févr." -> "fevr"); German umlauts also as "ae/oe/ue"
  // ("März" -> "marz" and "maerz"); Romansh articles are accepted before the month.
  const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => {
    const names = new Set();
    const day = new Date(Date.UTC(2000, i, 15));
    for (const locale of LOCALES) {
      for (const month of ["long", "short"]) {
        let text;
        try { text = new Intl.DateTimeFormat(locale, { month, timeZone: "UTC" }).format(day); } catch { continue; }
        const word = text.toLowerCase().split(/[\s'’]+/).pop();
        for (const v of [word, word.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")]) {
          const f = fold(v);
          if (f.length >= 3 && /^[a-z]+$/.test(f)) names.add(f);
        }
      }
    }
    return [...names];
  });
  const p2 = (n) => String(n).padStart(2, "0");

  VVX.monthNumber = (word) => {
    const w = fold(word || "");
    if (w.length < 3 || !/^[a-z]+$/.test(w)) return 0;
    const hits = new Set();
    MONTH_NAMES.forEach((names, i) => { if (names.some((n) => n.startsWith(w))) hits.add(i + 1); });
    return hits.size === 1 ? [...hits][0] : 0;
  };

  VVX.normalizeMonthNames = (txt) => {
    const m = (txt || "").trim().match(/^(?:(\d{1,2})\s*[./-]?\s*)?(?:(?:da\s+|d[’'])?)(\p{L}+)\.?\s*[./-]?\s*(\d{4}|\d{2})$/iu);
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
