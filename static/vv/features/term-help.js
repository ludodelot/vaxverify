(() => {
  "use strict";
  const glossary = {
    en: {
      insurance: ["Basic insurance", "OKP is the German abbreviation for Switzerland’s compulsory basic health insurance. AOS is the French abbreviation and AOMS is the Italian one. Whether a vaccination is covered depends on the vaccine, the reason for giving it and where it is given."],
      prescription: ["Prescription", "A doctor’s prescription is an order for a specific medicine or treatment. Bring it if you have one. Ask the pharmacy whether it is needed to give the vaccine or to claim insurance."],
      canton: ["Cantonal permission", "Each canton sets conditions for which vaccinations a pharmacy may give. The pharmacy checks its permission and the conditions for your visit."],
      close: "Close", help: "About",
    },
    de: {
      insurance: ["Grundversicherung", "OKP steht für obligatorische Krankenpflegeversicherung. Ob die Grundversicherung eine Impfung übernimmt, hängt vom Impfstoff, vom Grund der Impfung und vom Leistungsort ab."],
      prescription: ["Rezept", "Ein ärztliches Rezept ist eine Verordnung für ein bestimmtes Arzneimittel oder eine Behandlung. Bringen Sie es mit, wenn Sie eines haben. Die Apotheke klärt, ob es für die Impfung oder die Vergütung nötig ist."],
      canton: ["Kantonale Bewilligung", "Der Kanton legt fest, welche Impfungen Apotheken unter welchen Bedingungen anbieten dürfen. Die Apotheke prüft die Bewilligung und die Bedingungen für Ihren Besuch."],
      close: "Schliessen", help: "Info zu",
    },
    fr: {
      insurance: ["Assurance de base", "L’AOS est l’assurance obligatoire des soins en Suisse. OKP est son sigle allemand. Le remboursement dépend du vaccin, du motif de la vaccination et du lieu où elle est effectuée."],
      prescription: ["Ordonnance", "Une ordonnance médicale prescrit un médicament ou un traitement précis. Apportez-la si vous en avez une. La pharmacie vérifie si elle est nécessaire pour la vaccination ou le remboursement."],
      canton: ["Autorisation cantonale", "Chaque canton fixe les conditions dans lesquelles une pharmacie peut vacciner. La pharmacie vérifie son autorisation et les conditions de votre consultation."],
      close: "Fermer", help: "À propos de",
    },
    it: {
      insurance: ["Assicurazione di base", "L’AOMS è l’assicurazione obbligatoria delle cure medico-sanitarie in Svizzera. OKP è la sigla tedesca. La copertura dipende dal vaccino, dal motivo della vaccinazione e dal luogo in cui viene somministrato."],
      prescription: ["Ricetta", "La ricetta medica è una prescrizione per un farmaco o un trattamento specifico. Se ne hai una, portala al banco. La farmacia verifica se serve per la vaccinazione o per il rimborso."],
      canton: ["Autorizzazione cantonale", "Ogni cantone stabilisce quali vaccinazioni una farmacia può somministrare e a quali condizioni. La farmacia verifica la propria autorizzazione e le condizioni per la tua visita."],
      close: "Chiudi", help: "Informazioni su",
    },
  };
  const text = (lang) => glossary[lang] || glossary.en;

  function button(term, lang) {
    const locale = text(lang);
    return `<button class="term-help" type="button" data-help-term="${term}" aria-haspopup="dialog" aria-label="${locale.help} ${locale[term][0]}">?</button>`;
  }

  const dialog = document.getElementById("term-help");
  const headline = dialog.querySelector("h2");
  const description = dialog.querySelector("p");
  const close = dialog.querySelector("button");

  document.addEventListener("click", ({ target }) => {
    const trigger = target.closest("[data-help-term]");
    if (!trigger || dialog.open) return;
    const locale = text(document.documentElement.lang);
    const term = locale[trigger.dataset.helpTerm];
    if (!Array.isArray(term)) return;
    [headline.textContent, description.textContent] = term;
    close.textContent = locale.close;
    dialog.showModal();
  });

  window.VV_TERMS = { button };
})();
