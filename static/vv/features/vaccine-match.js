// Booklet text -> antigens, in the browser. Same rules as app/vaccines.py match_vaccine (without the
// fuzzy guess): exact name after normalisation, else every known name contained in the text
// ("DiTePer + Polio", "Boostrix Ch. AC37"), longest first, antigens joined. Short codes (Td, DT, IPV,
// Hib…) only count as whole words, so a misread "Td-apli" never becomes "Tdap".
// dictionary: { "lowercase name": [label, antigens] } (scenario.js, extended by GET /api/vaccines).
(() => {
  const VVX = (window.VVX = window.VVX || {});
  const fold = (s) => (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const norm = (s) => fold(s).replace(/[^a-z0-9]/g, "");
  const SHORT_CODE = 5;
  const cache = new WeakMap();

  function index(dictionary) {
    const keys = Object.keys(dictionary);
    const hit = cache.get(dictionary);
    if (hit && hit.size === keys.length) return hit.map;
    const map = new Map();
    for (const k of keys) {
      const n = norm(k);
      if (n && !map.has(n)) map.set(n, dictionary[k]);
    }
    cache.set(dictionary, { size: keys.length, map });
    return map;
  }

  VVX.matchVaccine = (text, dictionary) => {
    const none = { canonical: null, antigens: [] };
    const n = norm(text);
    if (!n) return none;
    const idx = index(dictionary);
    if (idx.has(n)) {
      const [canonical, antigens] = idx.get(n);
      return { canonical, antigens: [...antigens] };
    }
    const bounds = new Set([0]);
    let pos = 0;
    for (const word of fold(text).split(/[^a-z0-9]+/)) bounds.add((pos += word.length));
    const whole = (key, at) => key.length > SHORT_CODE || (bounds.has(at) && bounds.has(at + key.length));
    const starts = (key) => {
      const out = [];
      for (let at = n.indexOf(key); at >= 0; at = n.indexOf(key, at + 1)) out.push(at);
      return out;
    };
    const hits = [...idx.keys()]
      .filter((key) => key.length >= 3 && starts(key).some((at) => whole(key, at)))
      .sort((a, b) => b.length - a.length);
    if (!hits.length) return none;
    const taken = [];
    const antigens = [];
    for (const key of hits) {
      const at = starts(key).find((a) => whole(key, a) && !taken.some(([x, y]) => a < y && x < a + key.length));
      if (at === undefined) continue;
      taken.push([at, at + key.length]);
      for (const a of idx.get(key)[1]) if (!antigens.includes(a)) antigens.push(a);
    }
    return { canonical: idx.get(hits[0])[0], antigens };
  };

  // Review row after the pharmacist types or picks a vaccine name.
  VVX.applyVaccineText = (entry, text, dictionary) => {
    const m = VVX.matchVaccine(text, dictionary);
    entry.raw_text = text;
    entry.product_name = m.canonical;
    entry.antigens = m.antigens;
    entry.flags = (entry.flags || []).filter((f) => !f.startsWith("vaccine_"));
    if (!m.antigens.length) entry.flags.push("vaccine_not_recognised");
    return entry;
  };
})();
