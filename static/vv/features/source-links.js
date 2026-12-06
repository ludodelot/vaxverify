// Official source links for every quoted rule (Alberto, 5 Dec). URLs come from the rule sheet
// (data/rule-sheet/GSK_rule_sheet_draft.xlsx, "Documents"), never from a model. Opening one is the only
// online step, and it sends no patient data.
(() => {
  const VVX = (window.VVX = window.VVX || {});
  const URLS = {
    D01: "https://www.bag.admin.ch/dam/de/sd-web/Oj0BSN-w-Ggs/Schweizerischer%20Impfplan_2026_DE_Web_final%20(3).pdf",
    D02: "https://www.bag.admin.ch/dam/de/sd-web/i47oc0NkmKhD/KLV_Art.%2012a_Referenzdokument%20Prophylaktische%20Impfungen%20vom%201.%20Januar%202027.pdf",
    D03: "https://www.bag.admin.ch/dam/it/sd-web/hB7uwEMylr2J/Kommentar%20zu%20den%20%C3%84nderungen%20der%20KLV%20per%201.7.2026%20und%201.1.2027.pdf",
    D04: "https://pharmasuisse.org/system/files/media/documents/2026-11/261111_Erlaubte%20Impfungen%20in%20der%20Apotheke%20nach%20Kantonen.pdf",
    D05: "https://www.bag.admin.ch/de/bag-bulletin-2026-1-36",
    T01: "https://pharmasuisse.org/system/files/media/documents/2026-11/261111_Erlaubte%20Impfungen%20in%20der%20Apotheke%20nach%20Kantonen.pdf",
  };
  const LABEL = { de: "Quelle", fr: "Source", it: "Fonte", en: "Source" };
  VVX.sourceUrl = (docId, page) => {
    const u = URLS[docId]; if (!u) return "";
    const p = String(page ?? "").match(/\d+/);
    return u.endsWith(".pdf") && p ? `${u}#page=${p[0]}` : u;
  };
  VVX.srcLink = (docId, page) => {
    const url = VVX.sourceUrl(docId, page); if (!url) return "";
    const lang = window.VV?.S?.lang || "de";
    return ` <a class="src-link" href="${url}" target="_blank" rel="noopener noreferrer" title="${url.split("#")[0]}">${LABEL[lang] || LABEL.en} ↗</a>`;
  };
})();
