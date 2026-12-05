(() => {
  const X = window.VVX;
  const registry = "https://www.swissmedic.ch/de/therapeutic-products-lists-data/listen-und-verzeichnisse/verzeichnisse-impfstoffe-blutprodukte-und-andere-immunologische-humanarzneimittel.html";
  const products = {
    influenza: [
      ["Celldemic", "69948"], ["Efluelda Tetra", "67704"], ["Efluelda TIV", "69863"], ["Fluarix", "70042"],
      ["Fluarix Tetra", "62961"], ["Flucelvax", "70144"], ["Foclivia", "66156"],
      ["Incellipan", "69941"], ["Influvac", "69992"], ["Influvac Tetra", "68087"], ["Vaxigrip", "70051"],
      ["VaxigripTetra", "66427"],
    ],
    covid19: [
      ["Comirnaty LP.8.1", "70403"], ["Comirnaty XFG", "70893"], ["mNEXSPIKE", "70272"],
      ["Spikevax LP.8.1", "70205"], ["Spikevax XFG", "70847"],
    ],
    tbe: [["Encepur N", "627"], ["Encepur N Kinder", "628"], ["FSME-Immun CC", "450"], ["FSME-Immun Junior", "683"]],
    zoster: [["Shingrix", "67987"]],
    dt: [
      ["Adacel", "68317"], ["Adacel-Polio", "68110"], ["Boostrix", "637"],
      ["Boostrix Polio", "681"], ["Infanrix DTPa-IPV", "638"],
      ["Infanrix DTPa-IPV+Hib", "619"], ["Infanrix hexa", "640"],
      ["Revaxis", "646"], ["Tetravac", "612"], ["Vaxelis", "66940"],
    ],
    pneumococcal: [
      ["Capvaxive", "69781"], ["Pneumovax-23", "65675"], ["Prevenar 13", "60129"],
      ["Prevenar 20", "69222"], ["Vaxneuvance", "68752"],
    ],
    meningococcal: [["Bexsero", "65730"], ["MenQuadfi", "68221"], ["Menveo", "62502"]],
    rsv: [["Abrysvo", "69691"], ["Arexvy", "69310"], ["mResvia", "69995"]],
  };
  const copy = {
    en: { title: "Vaccines authorised in Switzerland", choose: "Choose vaccine", product: "Product", authorization: "Swissmedic number / listing date", authorizationValue: (number) => `No. ${number} · listed 31 Oct 2026`, availability: "Market availability", listed: "Listed on 31 Oct 2026", verify: "To verify", source: "Swissmedic product information", note: "Swissmedic authorization does not confirm current market supply. Confirm availability with the pharmacy team.", rsv: "Beyfortus and Enflonsia are RSV antibodies, not vaccines, so they are not included in this vaccine list.", pediatric: "Some listed formulations are for paediatric use.", pandemic: "Includes pandemic influenza products; this is not a seasonal recommendation." },
    de: { title: "In der Schweiz zugelassene Impfstoffe", choose: "Impfstoff auswählen", product: "Produkt", authorization: "Swissmedic-Nr. / Verzeichnisdatum", authorizationValue: (number) => `Nr. ${number} · aufgeführt am 31.10.2026`, availability: "Marktverfügbarkeit", listed: "Am 31.10.2026 aufgeführt", verify: "Zu überprüfen", source: "Swissmedic-Fachinformation", note: "Eine Swissmedic-Zulassung bestätigt nicht die aktuelle Marktverfügbarkeit. Verfügbarkeit beim Apothekenteam bestätigen.", rsv: "Beyfortus und Enflonsia sind RSV-Antikörper und keine Impfstoffe; sie sind daher nicht in dieser Impfstoffliste enthalten.", pediatric: "Einige aufgeführte Formulierungen sind für Kinder bestimmt.", pandemic: "Enthält Pandemie-Influenza-Impfstoffe; dies ist keine saisonale Empfehlung." },
    fr: { title: "Vaccins autorisés en Suisse", choose: "Choisir un vaccin", product: "Produit", authorization: "N° Swissmedic / date du registre", authorizationValue: (number) => `N° ${number} · répertorié le 31.10.2026`, availability: "Disponibilité sur le marché", listed: "Répertorié le 31.10.2026", verify: "À vérifier", source: "Information professionnelle Swissmedic", note: "L’autorisation Swissmedic ne confirme pas la disponibilité actuelle sur le marché. Vérifiez la disponibilité auprès de l’équipe de la pharmacie.", rsv: "Beyfortus et Enflonsia sont des anticorps contre le VRS, pas des vaccins ; ils ne figurent donc pas dans cette liste de vaccins.", pediatric: "Certaines formulations répertoriées sont destinées aux enfants.", pandemic: "Inclut des vaccins pandémiques contre la grippe ; ce n’est pas une recommandation saisonnière." },
    it: { title: "Vaccini omologati in Svizzera", choose: "Scegliere un vaccino", product: "Prodotto", authorization: "N. Swissmedic / data del registro", authorizationValue: (number) => `N. ${number} · nell’elenco del 31.10.2026`, availability: "Disponibilità sul mercato", listed: "Presente nell’elenco del 31.10.2026", verify: "Da verificare", source: "Informazione professionale Swissmedic", note: "L’omologazione Swissmedic non conferma la disponibilità attuale sul mercato. Verificare la disponibilità con il personale della farmacia.", rsv: "Beyfortus ed Enflonsia sono anticorpi contro l’RSV, non vaccini; per questo non compaiono in questo elenco di vaccini.", pediatric: "Alcune formulazioni elencate sono destinate ai bambini.", pandemic: "Include vaccini pandemici contro l’influenza; non è una raccomandazione stagionale." },
  };
  const labels = () => copy[window.VV.S.lang] || copy.en;
  const infoUrl = (authorization) => {
    const lang = ({ de: "DE", fr: "FR", it: "IT", en: "EN" })[window.VV.S.lang] || "EN";
    return `https://www.swissmedicinfo-pro.ch/showText.aspx?authNr=${encodeURIComponent(authorization)}&lang=${lang}&supportMultipleResults=1&textType=FI`;
  };
  X.compareCaption = () => labels().title;
  X.brandGroup = (question) => {
    const text = question.toLowerCase();
    const matches = Object.entries(products).filter(([, entries]) => entries.some(([name]) => text.includes(name.toLowerCase())));
    return matches.length === 1 ? matches[0][0] : null;
  };
  X.brandComparison = (vaccine = "", messageId) => {
    const V = window.VV, { esc } = V, c = labels();
    const entries = products[vaccine];
    const filter = messageId === undefined ? "" : `<label class="brand-filter">${esc(c.choose)}
      <select class="input" data-brand-message="${messageId}"><option value="">${esc(c.choose)}</option>
      ${Object.keys(products).sort((a, b) => V.TT("v", a).localeCompare(V.TT("v", b))).map((key) => `<option value="${key}" ${vaccine === key ? "selected" : ""}>${esc(V.TT("v", key))}</option>`).join("")}</select></label>`;
    const rows = entries ? [...entries].sort((a, b) => a[0].localeCompare(b[0], "en")).map(([name, authorization]) => `<tr>
      <th scope="row">${esc(name)} <a href="${esc(infoUrl(authorization))}" target="_blank" rel="noopener noreferrer">${esc(c.source)} ↗</a></th>
      <td>${esc(c.authorizationValue(authorization))}</td><td>${esc(c.verify)}</td></tr>`).join("") : "";
    const extra = `${vaccine === "rsv" ? `<p>${esc(c.rsv)}</p>` : ""}${vaccine === "influenza" ? `<p>${esc(c.pandemic)}</p>` : ""}`;
    return `<div class="brand-compare">${filter}${entries ? `<table><caption class="sr-only">${esc(c.title)}</caption>
      <thead><tr><th scope="col">${esc(c.product)}</th><th scope="col">${esc(c.authorization)}</th><th scope="col">${esc(c.availability)}</th></tr></thead>
      <tbody>${rows}</tbody></table><p>${esc(c.note)} ${esc(c.pediatric)}</p>${extra}` : ""}
      <a href="${registry}" target="_blank" rel="noopener noreferrer">Swissmedic · ${esc(c.listed)} ↗</a></div>`;
  };
  X.hasBrandComparison = (vaccine) => Object.hasOwn(products, vaccine);
})();
