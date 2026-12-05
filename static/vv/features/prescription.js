(() => {
  "use strict";
  const federal = "https://www.bag.admin.ch/fr/vaccinations-prophylactiques";
  const change2027 = "https://www.bag.admin.ch/de/anderungen-in-der-krankenpflege-leistungsverordnung-klv";
  const zurich = "https://www.zh.ch/de/gesundheit/heilmittel-betriebe/arznei-betaeubungsmittel.html";
  const copy = {
    en: {
      title: "Prescription",
      question: "Do you already have a doctor’s prescription for this request?",
      bring: "Bring the prescription to the counter if you already have one.",
      coverage: "Until 31 December 2026, a doctor’s prescription is required to claim basic insurance for an eligible vaccine supplied in a pharmacy. The pharmacy checks the coverage conditions.",
      nextCoverage: "Since 1 January 2027, some pharmacy vaccinations can be reimbursed without a prescription. Ask the pharmacy to check the conditions for your vaccine.",
      checkCanton: "The pharmacy checks whether a prescription is needed to administer the vaccine.",
      zh: "In Zürich, authorised pharmacies can administer vaccines under the Swiss vaccination plan without a prescription when cantonal conditions are met.",
      zhPregnancy: "For vaccination in a Zürich pharmacy during pregnancy, bring a doctor’s prescription. The pharmacy will check the remaining conditions.",
    },
    de: {
      title: "Rezept",
      question: "Haben Sie bereits ein ärztliches Rezept für diese Anfrage?",
      bring: "Bringen Sie ein vorhandenes Rezept bitte mit an den Schalter.",
      coverage: "Bis 31. Dezember 2026 braucht es ein ärztliches Rezept, damit die Grundversicherung einen vergütungsfähigen Impfstoff aus der Apotheke übernehmen kann. Die Apotheke prüft die Bedingungen.",
      nextCoverage: "Seit 1. Januar 2027 können bestimmte Impfungen in Apotheken ohne Rezept vergütet werden. Die Apotheke prüft die Bedingungen für Ihre Impfung.",
      checkCanton: "Die Apotheke prüft, ob für die Verabreichung ein Rezept erforderlich ist.",
      zh: "Im Kanton Zürich dürfen bewilligte Apotheken Impfungen gemäss Schweizer Impfplan ohne Rezept verabreichen, wenn die kantonalen Bedingungen erfüllt sind.",
      zhPregnancy: "Für eine Impfung während der Schwangerschaft in einer Zürcher Apotheke ist ein ärztliches Rezept erforderlich. Die Apotheke prüft die übrigen Bedingungen.",
    },
    fr: {
      title: "Ordonnance",
      question: "Avez-vous déjà une ordonnance médicale pour cette demande ?",
      bring: "Si vous avez déjà une ordonnance, apportez-la au comptoir.",
      coverage: "Jusqu’au 31 décembre 2026, une ordonnance médicale est nécessaire pour demander le remboursement d’un vaccin admissible délivré en pharmacie par l’assurance de base. La pharmacie vérifie les conditions.",
      nextCoverage: "Depuis le 1er janvier 2027, certaines vaccinations en pharmacie peuvent être remboursées sans ordonnance. La pharmacie vérifie les conditions pour votre vaccin.",
      checkCanton: "La pharmacie vérifie si une ordonnance est nécessaire pour administrer le vaccin.",
      zh: "À Zurich, les pharmacies autorisées peuvent administrer les vaccins du plan suisse sans ordonnance lorsque les conditions cantonales sont remplies.",
      zhPregnancy: "Pour une vaccination en pharmacie à Zurich pendant la grossesse, apportez une ordonnance médicale. La pharmacie vérifiera les autres conditions.",
    },
    it: {
      title: "Ricetta",
      question: "Hai già una ricetta medica per questa richiesta?",
      bring: "Se hai già la ricetta, portala al banco.",
      coverage: "Fino al 31 dicembre 2026, serve una ricetta medica per richiedere all’assicurazione di base il rimborso di un vaccino rimborsabile dispensato in farmacia. La farmacia verifica le condizioni.",
      nextCoverage: "Dal 1° gennaio 2027 alcune vaccinazioni in farmacia possono essere rimborsate senza ricetta. La farmacia verifica le condizioni del tuo vaccino.",
      checkCanton: "La farmacia verifica se per la somministrazione occorre una ricetta.",
      zh: "A Zurigo, le farmacie autorizzate possono somministrare i vaccini del calendario svizzero senza ricetta quando sono soddisfatte le condizioni cantonali.",
      zhPregnancy: "Per la vaccinazione in una farmacia di Zurigo durante la gravidanza, porta la ricetta medica. La farmacia verificherà le altre condizioni.",
    },
  };

  const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(new Date());
  const text = (lang) => copy[lang] || copy.en;

  function details(lang, date, canton, pregnant) {
    const strings = text(lang);
    const updated = (date || today()) >= "2027-01-01";
    return {
      ...strings,
      cantonNote: canton === "ZH" ? strings[pregnant === true ? "zhPregnancy" : "zh"] : strings.checkCanton,
      cantonSource: canton === "ZH" ? zurich : "",
      coverageNote: updated ? strings.nextCoverage : strings.coverage,
      coverageSource: updated ? change2027 : federal,
    };
  }

  window.VV_PRESCRIPTION = { details, text };
})();
