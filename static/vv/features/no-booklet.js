// "No booklet with you?" advice for the patient, shared by the kiosk and the counter.
// Content based on comparis.ch "Vaccination records lost: what should I do?" (25.07.2023), kept neutral.
// Safety rule: without a record the history is unknown. Vaccines that depend on earlier doses
// are asked about or referred; flu and COVID-19 may still be possible after the pharmacist's questions.
(() => {
  "use strict";
  const SOURCE = {
    en: "https://en.comparis.ch/krankenkassen/leistungen/elektronischer-impfausweis",
    de: "https://www.comparis.ch/krankenkassen/leistungen/elektronischer-impfausweis",
    fr: "https://fr.comparis.ch/krankenkassen/leistungen/elektronischer-impfausweis",
    it: "https://it.comparis.ch/krankenkassen/leistungen/elektronischer-impfausweis",
  };
  const TEXT = {
    en: {
      button: "Lost your vaccination booklet?",
      question: "Do you have your vaccination booklet with you?",
      counterLink: "Patient has no booklet?",
      yes: "Yes", no: "No",
      title: "No vaccination booklet with you?",
      intro: "Without the booklet, we can’t see which vaccines you have already had. That doesn’t mean you are not vaccinated.",
      todayTitle: "Today at the pharmacy",
      today: "Some vaccinations, such as flu or COVID-19, may still be possible after the pharmacist’s questions. For vaccines that depend on earlier doses, the pharmacist will ask for your record or refer you to a doctor.",
      findTitle: "How to find your vaccination history",
      steps: [
        "Bring the booklet next time, or a photo of all its pages.",
        "Ask your family doctor, current or former. They can usually reconstruct your vaccinations.",
        "Did military service? Your service booklet lists the vaccinations given in the army.",
        "If you have an electronic patient record (EPD), your vaccinations may be saved there.",
        "A blood test can show protection against some diseases, but not how many doses you had.",
        "If nothing can be found, your doctor or pharmacist will advise which vaccinations to catch up.",
      ],
      tip: "Tip: keep a photo or copy of your booklet with your important documents.",
      source: "Source: comparis.ch, “Vaccination records lost: what should I do?” (25.07.2023)",
      back: "Back", close: "Close", language: "Language",
    },
    de: {
      button: "Impfausweis verloren?",
      question: "Haben Sie Ihren Impfausweis dabei?",
      counterLink: "Kein Impfausweis dabei?",
      yes: "Ja", no: "Nein",
      title: "Impfausweis nicht dabei?",
      intro: "Ohne Impfausweis sehen wir nicht, welche Impfungen Sie schon erhalten haben. Das heisst nicht, dass Sie nicht geimpft sind.",
      todayTitle: "Heute in der Apotheke",
      today: "Einige Impfungen, zum Beispiel gegen Grippe oder COVID-19, sind nach den Fragen der Apothekerin oder des Apothekers eventuell trotzdem möglich. Bei Impfungen, die von früheren Dosen abhängen, fragt die Apotheke nach Ihrem Nachweis oder verweist Sie an eine Ärztin oder einen Arzt.",
      findTitle: "So finden Sie Ihre Impfgeschichte",
      steps: [
        "Bringen Sie den Ausweis beim nächsten Mal mit, oder ein Foto aller Seiten.",
        "Fragen Sie Ihre Hausärztin oder Ihren Hausarzt, auch frühere. Sie können Ihre Impfungen meist rekonstruieren.",
        "Militärdienst geleistet? Im Dienstbüchlein stehen die Impfungen aus dem Militär.",
        "Falls Sie ein elektronisches Patientendossier (EPD) haben, können Ihre Impfungen dort gespeichert sein.",
        "Ein Bluttest kann den Schutz gegen einige Krankheiten zeigen, aber nicht, wie viele Dosen Sie erhalten haben.",
        "Lässt sich nichts finden, berät Sie Ihre Ärztin, Ihr Arzt oder die Apotheke, welche Impfungen nachgeholt werden sollen.",
      ],
      tip: "Tipp: Bewahren Sie ein Foto oder eine Kopie Ihres Impfausweises bei Ihren wichtigen Dokumenten auf.",
      source: "Quelle: comparis.ch, «Impfausweis verloren: Was tun?» (25.07.2023)",
      back: "Zurück", close: "Schliessen", language: "Sprache",
    },
    fr: {
      button: "Carnet de vaccination perdu ?",
      question: "Avez-vous votre carnet de vaccination avec vous ?",
      counterLink: "Pas de carnet avec la personne ?",
      yes: "Oui", no: "Non",
      title: "Pas de carnet de vaccination avec vous ?",
      intro: "Sans le carnet, nous ne voyons pas quels vaccins vous avez déjà reçus. Cela ne veut pas dire que vous n’êtes pas vacciné·e.",
      todayTitle: "Aujourd’hui à la pharmacie",
      today: "Certaines vaccinations, comme la grippe ou le COVID-19, peuvent rester possibles après les questions du pharmacien ou de la pharmacienne. Pour les vaccins qui dépendent des doses précédentes, la pharmacie vous demandera votre justificatif ou vous orientera vers un médecin.",
      findTitle: "Comment retrouver votre historique de vaccination",
      steps: [
        "Apportez le carnet la prochaine fois, ou une photo de toutes ses pages.",
        "Demandez à votre médecin de famille, actuel ou ancien. Il peut en général reconstituer vos vaccinations.",
        "Vous avez fait du service militaire ? Votre livret de service indique les vaccins reçus à l’armée.",
        "Si vous avez un dossier électronique du patient (DEP), vos vaccinations peuvent y être enregistrées.",
        "Une prise de sang peut montrer la protection contre certaines maladies, mais pas le nombre de doses reçues.",
        "Si rien ne peut être retrouvé, votre médecin ou votre pharmacie vous conseillera sur les vaccins à rattraper.",
      ],
      tip: "Conseil : gardez une photo ou une copie de votre carnet avec vos documents importants.",
      source: "Source : comparis.ch, « Carnet de vaccination perdu : que faire ? » (25.07.2023)",
      back: "Retour", close: "Fermer", language: "Langue",
    },
    it: {
      button: "Libretto delle vaccinazioni perso?",
      question: "Ha con sé il libretto delle vaccinazioni?",
      counterLink: "La persona non ha il libretto?",
      yes: "Sì", no: "No",
      title: "Non ha con sé il libretto delle vaccinazioni?",
      intro: "Senza il libretto non vediamo quali vaccini ha già ricevuto. Questo non significa che non sia vaccinato/a.",
      todayTitle: "Oggi in farmacia",
      today: "Alcune vaccinazioni, ad esempio contro l’influenza o il COVID-19, possono essere comunque possibili dopo le domande del farmacista. Per i vaccini che dipendono dalle dosi precedenti, la farmacia le chiederà un documento o la indirizzerà a un medico.",
      findTitle: "Come ritrovare la sua storia vaccinale",
      steps: [
        "Porti il libretto la prossima volta, oppure una foto di tutte le pagine.",
        "Chieda al suo medico di famiglia, attuale o precedente. Di solito può ricostruire le sue vaccinazioni.",
        "Ha prestato servizio militare? Il libretto di servizio riporta le vaccinazioni fatte nell’esercito.",
        "Se ha una cartella informatizzata del paziente (CIP), le sue vaccinazioni potrebbero esservi salvate.",
        "Un esame del sangue può mostrare la protezione contro alcune malattie, ma non quante dosi ha ricevuto.",
        "Se non si trova nulla, il medico o la farmacia le consiglieranno quali vaccinazioni recuperare.",
      ],
      tip: "Consiglio: conservi una foto o una copia del libretto insieme ai documenti importanti.",
      source: "Fonte: comparis.ch, «Libretto delle vaccinazioni perso: cosa fare?» (25.07.2023)",
      back: "Indietro", close: "Chiudi", language: "Lingua",
    },
  };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const text = (lang) => TEXT[lang] || TEXT.en;
  // The advice block. headingTag lets the kiosk use its own h1.
  function html(lang, headingTag = "h2", headingAttrs = "") {
    const c = text(lang);
    return `<div class="no-booklet">
      <${headingTag} ${headingAttrs}>${esc(c.title)}</${headingTag}>
      <p class="no-booklet-intro">${esc(c.intro)}</p>
      <h3>${esc(c.todayTitle)}</h3><p>${esc(c.today)}</p>
      <h3>${esc(c.findTitle)}</h3>
      <ol class="no-booklet-steps">${c.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      <p class="no-booklet-tip">${esc(c.tip)}</p>
      <p class="no-booklet-source"><a href="${esc(SOURCE[lang] || SOURCE.en)}" target="_blank" rel="noopener noreferrer">${esc(c.source)}</a></p>
    </div>`;
  }
  window.VV_NO_BOOKLET = { text, html };
})();
