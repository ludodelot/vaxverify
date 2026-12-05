(() => {
  const X = window.VVX;
  const directory = "https://www.swissmedic.ch/swissmedic/en/home/services/medicinal-product-information.html";
  const products = {
    dt: [
      { name: "Boostrix", composition: "dtp", url: "https://compendium.ch/fr/product/1610806-boostrix-inj-susp-n-fertspr/mpro" },
      { name: "Boostrix Polio", composition: "dtpPolio", url: "https://www.swissmedicinfo-pro.ch/DetailPage/681003" },
    ],
    tbe: [
      { name: "Encepur N", composition: "tbe", strain: "K23", url: "https://www.swissmedicinfo-pro.ch/showText.aspx?authNr=628&lang=FR&supportMultipleResults=1&textType=FI" },
      { name: "FSME-Immun CC", composition: "tbe", strain: "Neudörfl", url: "https://compendium.ch/fr/product/1269221-fsme-immun-cc-inj-susp-o-nadel/mpro" },
    ],
  };
  const copy = {
    en: ["Compare vaccines", "Choose a vaccine", "Product", "Composition", "Strain", "Product information", "Diphtheria, tetanus and acellular pertussis", "Diphtheria, tetanus, acellular pertussis and poliomyelitis", "Inactivated TBE virus", "Discuss suitability, local availability and cost with the pharmacy team."],
    de: ["Impfstoffe vergleichen", "Impfung auswählen", "Produkt", "Zusammensetzung", "Stamm", "Fachinformation", "Diphtherie, Tetanus und azelluläre Pertussis", "Diphtherie, Tetanus, azelluläre Pertussis und Poliomyelitis", "Inaktiviertes FSME-Virus", "Eignung, Verfügbarkeit und Kosten mit dem Apothekenteam klären."],
    fr: ["Comparer les vaccins", "Choisir un vaccin", "Produit", "Composition", "Souche", "Information professionnelle", "Diphtérie, tétanos et coqueluche acellulaire", "Diphtérie, tétanos, coqueluche acellulaire et poliomyélite", "Virus de la MEVE inactivé", "Discutez de l’adéquation, de la disponibilité et du coût avec l’équipe de la pharmacie."],
    it: ["Confronta i vaccini", "Scegli un vaccino", "Prodotto", "Composizione", "Ceppo", "Informazione professionale", "Difterite, tetano e pertosse acellulare", "Difterite, tetano, pertosse acellulare e poliomielite", "Virus della TBE inattivato", "Verifica idoneità, disponibilità e costi con il personale della farmacia."],
  };
  const labels = () => copy[window.VV.S.lang] || copy.en;
  X.compareCaption = () => labels()[0];
  X.brandGroup = (question) => {
    const text = question.toLowerCase();
    const matches = Object.entries(products).filter(([, entries]) => entries.some(({ name }) => text.includes(name.toLowerCase())));
    return matches.length === 1 ? matches[0][0] : null;
  };
  X.brandComparison = (vaccine = "", messageId) => {
    const V = window.VV;
    const { esc } = V;
    const [caption, choose, name, composition, strain, source, dtp, dtpPolio, tbe, note] = labels();
    const descriptions = { dtp, dtpPolio, tbe };
    const rows = products[vaccine];
    const filter = messageId === undefined ? "" : `<label class="brand-filter">${esc(choose)}
      <select class="input" data-brand-message="${messageId}"><option value="">${esc(choose)}</option>
      ${Object.keys(products).map((key) => `<option value="${key}" ${vaccine === key ? "selected" : ""}>${esc(V.TT("v", key))}</option>`).join("")}</select></label>`;
    const columns = rows?.some((entry) => entry.strain);
    return `<div class="brand-compare">${filter}
      ${rows ? `<table><caption class="sr-only">${esc(caption)}</caption>
      <thead><tr><th scope="col">${esc(name)}</th><th scope="col">${esc(composition)}</th>${columns ? `<th scope="col">${esc(strain)}</th>` : ""}</tr></thead>
      <tbody>${rows.map((product) => `<tr><th scope="row">${esc(product.name)}
        <a href="${esc(product.url)}" target="_blank" rel="noopener noreferrer">${esc(source)}</a></th>
        <td>${esc(descriptions[product.composition])}</td>${columns ? `<td>${esc(product.strain || "—")}</td>` : ""}</tr>`).join("")}</tbody></table>
      <p>${esc(note)}</p>` : ""}
      <a href="${directory}" target="_blank" rel="noopener noreferrer">Swissmedic · AIPS</a></div>`;
  };
  X.hasBrandComparison = (vaccine) => Object.hasOwn(products, vaccine);
})();
