// Local consultation copy. English is the default interface language.
(() => {
  const E = {
    title: "A clearer path to vaccination.",
    intro:
      "Start with the patient. Bring their vaccination history into focus.",
    demo: "Watch demo",
    patient: "Patient & vaccination",
    patientHint:
      "Add what you know. We’ll ask for anything the booklet can’t tell us.",
    birth: "Date of birth",
    canton: "Pharmacy canton",
    chooseCanton: "Select canton",
    vaccine: "Requested vaccines",
    chooseVaccine: "Choose a vaccine…",
    notes: "Additional patient details",
    notesPh:
      "Allergies, medicines, medical conditions, travel plans or a question from the patient…",
    notesHint:
      "Notes support the pharmacist’s review; they don’t automatically answer safety questions.",
    continue: "Continue with forms",
    formHint: "No booklet? You can still start a consultation.",
    booklet: "Vaccination booklet",
    local: "On this device",
    bookletHint:
      "Upload a clear photo. Review every entry before the assessment.",
    drop: "Bring the booklet into focus",
    formats: "JPG, PNG or another image · multiple pages supported",
    upload: "Upload photo",
    camera: "Take photo",
    scan: "Run demo scan",
    manual: "Review photo",
    replace: "Replace",
    reading: "Reading the sample booklet…",
    readingHint: "Demo scan · fictional patient · review follows",
    sample: "Fictional sample booklet",
    demoNote:
      "Demo data illustrates the workflow. Medical and coverage results are examples, not a clinical clearance.",
    ownNote:
      "Photo ready. This UI does not extract real booklets yet. Enter and verify the entries manually using your photo.",
    flow: "From history to next steps",
    flowHint:
      "Check the record, fill the gaps and leave with a clear consultation summary.",
    record: "Record",
    review: "Review",
    plan: "Next steps",
    privacy: "Session only. Clear everything with Next patient.",
    extra: "Complete the safety picture",
    extraHint:
      "A booklet doesn’t contain every answer. Ask the patient directly.",
    allergy: "Previous severe reaction to a vaccine or an ingredient?",
    acute: "Acute illness or fever that needs a pharmacist’s review?",
    unknown: "Not yet confirmed",
    yes: "Yes",
    no: "No",
    notesReviewed:
      "I have reviewed these notes with the patient and reflected relevant details in the safety questions.",
    requested: "Requested vaccination review",
    requestedHint:
      "Each requirement is checked separately. Final decisions remain with the pharmacist.",
    emptyRequest: "Select the vaccines the patient wants to discuss.",
    history: "Vaccination history",
    safety: "Safety questions",
    location: "Cantonal permission",
    context: "Patient notes reviewed",
    confirmed: "Reviewed",
    missing: "Needs information",
    refer: "Pharmacist / medical review needed",
    candidate: "Discuss with pharmacist · demo",
    notNeeded: "No action indicated · demo",
    candidateNext:
      "Review the cited guidance, confirm product-specific requirements and consent before making a decision.",
    missingNext:
      "Complete the missing fields and verify the vaccination history. No eligibility decision can be made yet.",
    referNext:
      "Do not treat this as permission to vaccinate. Resolve the safety concern or cantonal restriction with the appropriate clinician.",
    forms: "Complete missing details",
    receipt: "Patient summary",
    receiptTitle: "Your vaccination consultation",
    receiptHint:
      "Consultation record — not proof of administration or payment.",
    receiptDemo: "Illustrative assessment · not a validated clinical decision",
    requestedLabel: "Requested vaccines",
    next: "Suggested next steps",
    close: "Close",
    print: "Print summary",
    download: "Download .txt",
    learning: "Learning mode",
    learningHint:
      "Understand the reasoning behind a quick question, with the team’s source material.",
    learningTitle: "Go beyond the answer.",
    learningIntro:
      "Explore the four checks: safety, medical indication, cantonal permission and coverage. Draft rules still need professional validation.",
    topic: "Explore a vaccine",
    noRules: "No source material for this topic.",
    source: "Source",
    draft: "Draft team rule · verify before clinical use",
    lesson: "Why the checks are separate",
    lessonText:
      "A vaccine being recommended does not establish that this pharmacy may administer it or that insurance will cover it. Confirm each layer independently.",
    confirmAge: "Date of birth and canton",
    formRecord:
      "No booklet supplied. History is undocumented until confirmed with the patient or entered manually.",
    demoLoaded: "Demo loaded. Review the fictional entries before continuing.",
    addPage: "Add page",
    remove: "Remove",
    ask: "Quick question",
    visit: "Consultation",
    noteNone: "No additional details entered.",
    resetDone: "New patient. Session data cleared.",
    readingCancel: "Cancel demo",
  };
  const labels = {
    de: {
      title: "Ein klarer Weg zur Impfung.",
      intro: "Beim Menschen beginnen. Die Impfgeschichte im Blick.",
      demo: "Demo ansehen",
      patient: "Person & Impfung",
      birth: "Geburtsdatum",
      canton: "Apothekenkanton",
      vaccine: "Gewünschte Impfungen",
      chooseVaccine: "Impfung auswählen…",
      notes: "Zusätzliche Angaben",
      continue: "Mit Formular fortfahren",
      booklet: "Impfausweis",
      upload: "Foto hochladen",
      camera: "Foto aufnehmen",
      manual: "Foto prüfen",
      extra: "Sicherheitsfragen ergänzen",
      unknown: "Noch nicht bestätigt",
      yes: "Ja",
      no: "Nein",
      receipt: "Zusammenfassung",
      close: "Schliessen",
      print: "Drucken",
      learning: "Lernmodus",
      forms: "Fehlende Angaben ergänzen",
      requested: "Gewünschte Impfungen prüfen",
      ask: "Schnellfrage",
    },
    fr: {
      title: "Un parcours vaccinal plus clair.",
      intro: "Partir du patient. Éclairer son historique vaccinal.",
      demo: "Voir la démo",
      patient: "Patient et vaccination",
      birth: "Date de naissance",
      canton: "Canton de la pharmacie",
      vaccine: "Vaccins souhaités",
      chooseVaccine: "Choisir un vaccin…",
      notes: "Informations complémentaires",
      continue: "Continuer par formulaire",
      booklet: "Carnet de vaccination",
      upload: "Importer une photo",
      camera: "Prendre une photo",
      manual: "Vérifier la photo",
      extra: "Compléter les questions de sécurité",
      unknown: "Pas encore confirmé",
      yes: "Oui",
      no: "Non",
      receipt: "Résumé patient",
      close: "Fermer",
      print: "Imprimer",
      learning: "Mode apprentissage",
      forms: "Compléter les informations",
      requested: "Vérification des vaccins souhaités",
      ask: "Question rapide",
    },
    it: {
      title: "Un percorso vaccinale più chiaro.",
      intro: "Partire dal paziente. Chiarire la sua storia vaccinale.",
      demo: "Guarda la demo",
      patient: "Paziente e vaccinazione",
      birth: "Data di nascita",
      canton: "Cantone della farmacia",
      vaccine: "Vaccini richiesti",
      chooseVaccine: "Scegli un vaccino…",
      notes: "Informazioni aggiuntive",
      continue: "Continua con i moduli",
      booklet: "Libretto di vaccinazione",
      upload: "Carica foto",
      camera: "Scatta foto",
      manual: "Verifica foto",
      extra: "Completa le domande di sicurezza",
      unknown: "Non ancora confermato",
      yes: "Sì",
      no: "No",
      receipt: "Riepilogo paziente",
      close: "Chiudi",
      print: "Stampa",
      learning: "Modalità apprendimento",
      forms: "Completa i dettagli",
      requested: "Verifica dei vaccini richiesti",
      ask: "Domanda rapida",
    },
  };
  Object.assign(labels.de, {
    patientHint:
      "Vorhandene Angaben erfassen. Fehlendes wird gezielt nachgefragt.",
    chooseCanton: "Kanton auswählen",
    notesPh: "Allergien, Medikamente, Erkrankungen, Reisepläne oder Fragen…",
    notesHint:
      "Notizen unterstützen die Prüfung, beantworten Sicherheitsfragen aber nicht automatisch.",
    formHint: "Auch ohne Impfausweis ist eine Beratung möglich.",
    local: "Auf diesem Gerät",
    bookletHint:
      "Ein scharfes Foto hochladen. Jeden Eintrag vor der Beurteilung prüfen.",
    drop: "Den Impfausweis im Blick",
    formats: "JPG, PNG oder anderes Bild · mehrere Seiten möglich",
    scan: "Demo-Scan starten",
    replace: "Ersetzen",
    reading: "Beispielausweis wird gelesen…",
    readingHint: "Demo · fiktive Person · danach Einträge prüfen",
    sample: "Fiktiver Beispielausweis",
    demoNote:
      "Demo mit Beispieldaten. Medizinische und Versicherungsresultate sind keine klinische Freigabe.",
    ownNote:
      "Foto bereit. Diese Oberfläche liest echte Ausweise noch nicht automatisch. Einträge anhand des Fotos manuell erfassen und prüfen.",
    flow: "Von der Vorgeschichte zum nächsten Schritt",
    flowHint:
      "Einträge prüfen, Lücken ergänzen und eine klare Zusammenfassung mitgeben.",
    record: "Ausweis",
    review: "Prüfung",
    plan: "Nächste Schritte",
    privacy:
      "Nur in dieser Sitzung. Mit «Nächste Person» alle Angaben löschen.",
    extraHint:
      "Ein Impfausweis enthält nicht alle Antworten. Direkt bei der Person nachfragen.",
    allergy: "Frühere schwere Reaktion auf einen Impfstoff oder Inhaltsstoff?",
    acute: "Akute Erkrankung oder Fieber, das fachlich abgeklärt werden muss?",
    notesReviewed:
      "Ich habe diese Notizen mit der Person geprüft und relevante Angaben in den Sicherheitsfragen berücksichtigt.",
    requestedHint:
      "Voraussetzungen einzeln prüfen. Die abschliessende Entscheidung liegt bei der Fachperson.",
    emptyRequest: "Gewünschte Impfungen für die Beratung auswählen.",
    history: "Impfgeschichte",
    safety: "Sicherheitsfragen",
    location: "Kantonale Befugnis",
    context: "Patientennotizen geprüft",
    confirmed: "Geprüft",
    missing: "Angaben fehlen",
    refer: "Fachliche oder ärztliche Abklärung nötig",
    candidate: "Mit Fachperson besprechen · Demo",
    notNeeded: "Keine Massnahme angezeigt · Demo",
    candidateNext:
      "Quellen, produktspezifische Voraussetzungen und Einwilligung vor einer Entscheidung prüfen.",
    missingNext:
      "Fehlende Angaben ergänzen und Impfgeschichte prüfen. Noch keine Aussage zur Impffähigkeit möglich.",
    referNext:
      "Dies ist keine Impferlaubnis. Sicherheitsbedenken oder kantonale Einschränkungen fachlich klären.",
    receiptTitle: "Ihre Impfberatung",
    receiptHint:
      "Beratungszusammenfassung — kein Nachweis einer Verabreichung oder Zahlung.",
    receiptDemo:
      "Beispielbeurteilung · keine validierte klinische Entscheidung",
    requestedLabel: "Gewünschte Impfungen",
    next: "Empfohlene nächste Schritte",
    download: "Als .txt herunterladen",
    learningHint:
      "Hintergründe einer Schnellfrage anhand der Teamquellen verstehen.",
    learningTitle: "Die Antwort verstehen.",
    learningIntro:
      "Vier Ebenen: Sicherheit, medizinische Indikation, kantonale Befugnis und Kostenübernahme. Entwurfsregeln müssen fachlich validiert werden.",
    topic: "Impfung erkunden",
    noRules: "Keine Quelle zu diesem Thema vorhanden.",
    source: "Quelle",
    draft: "Teamregel im Entwurf · vor klinischer Anwendung prüfen",
    lesson: "Warum die Ebenen getrennt sind",
    lessonText:
      "Eine Impfempfehlung bestätigt weder die Befugnis dieser Apotheke noch die Kostenübernahme. Jede Ebene einzeln prüfen.",
    confirmAge: "Geburtsdatum und Kanton",
    formRecord:
      "Kein Impfausweis vorhanden. Vorgeschichte bleibt undokumentiert, bis sie erfragt oder manuell erfasst wurde.",
    demoLoaded: "Demo geladen. Fiktive Einträge vor dem Fortfahren prüfen.",
    addPage: "Seite hinzufügen",
    remove: "Entfernen",
    visit: "Beratung",
    noteNone: "Keine zusätzlichen Angaben.",
    resetDone: "Neue Person. Sitzungsdaten gelöscht.",
    readingCancel: "Demo abbrechen",
  });
  Object.assign(labels.fr, {
    patientHint:
      "Saisir les informations connues. Les données manquantes seront demandées.",
    chooseCanton: "Choisir le canton",
    notesPh:
      "Allergies, médicaments, maladies, projets de voyage ou questions…",
    notesHint:
      "Les notes aident à la vérification sans répondre automatiquement aux questions de sécurité.",
    formHint: "Une consultation est possible même sans carnet.",
    local: "Sur cet appareil",
    bookletHint:
      "Importer une photo nette. Vérifier chaque entrée avant l’évaluation.",
    drop: "Le carnet en toute clarté",
    formats: "JPG, PNG ou autre image · plusieurs pages possibles",
    scan: "Lancer la démo",
    replace: "Remplacer",
    reading: "Lecture du carnet d’exemple…",
    readingHint: "Démo · patient fictif · vérification ensuite",
    sample: "Carnet d’exemple fictif",
    demoNote:
      "Données de démonstration. Les résultats médicaux et de couverture ne constituent pas une autorisation clinique.",
    ownNote:
      "Photo prête. Cette interface ne lit pas encore les vrais carnets automatiquement. Saisir et vérifier les entrées à partir de la photo.",
    flow: "De l’historique aux prochaines étapes",
    flowHint:
      "Vérifier le carnet, compléter les informations et remettre un résumé clair.",
    record: "Carnet",
    review: "Vérification",
    plan: "Étapes suivantes",
    privacy:
      "Cette session uniquement. « Patient suivant » efface les données.",
    extraHint:
      "Le carnet ne contient pas toutes les réponses. Interroger directement le patient.",
    allergy: "Réaction grave antérieure à un vaccin ou à un composant ?",
    acute:
      "Maladie aiguë ou fièvre nécessitant une vérification professionnelle ?",
    notesReviewed:
      "J’ai vérifié ces notes avec le patient et intégré les éléments pertinents aux questions de sécurité.",
    requestedHint:
      "Vérifier chaque condition séparément. La décision finale revient au pharmacien.",
    emptyRequest: "Choisir les vaccins que le patient souhaite discuter.",
    history: "Historique vaccinal",
    safety: "Questions de sécurité",
    location: "Autorisation cantonale",
    context: "Notes patient vérifiées",
    confirmed: "Vérifié",
    missing: "Informations manquantes",
    refer: "Vérification pharmaceutique ou médicale nécessaire",
    candidate: "À discuter avec le pharmacien · démo",
    notNeeded: "Aucune mesure indiquée · démo",
    candidateNext:
      "Vérifier les sources, les conditions propres au produit et le consentement avant toute décision.",
    missingNext:
      "Compléter les informations et vérifier l’historique. Aucune décision d’éligibilité n’est encore possible.",
    referNext:
      "Ceci ne constitue pas une autorisation de vacciner. Clarifier les risques ou restrictions avec le professionnel compétent.",
    receiptTitle: "Votre consultation vaccinale",
    receiptHint:
      "Résumé de consultation — ne prouve ni une administration ni un paiement.",
    receiptDemo: "Évaluation illustrative · aucune décision clinique validée",
    requestedLabel: "Vaccins souhaités",
    next: "Prochaines étapes suggérées",
    download: "Télécharger le .txt",
    learningHint:
      "Comprendre le raisonnement d’une question rapide à partir des sources de l’équipe.",
    learningTitle: "Comprendre la réponse.",
    learningIntro:
      "Quatre vérifications : sécurité, indication médicale, autorisation cantonale et couverture. Les règles provisoires nécessitent une validation professionnelle.",
    topic: "Explorer un vaccin",
    noRules: "Aucune source disponible sur ce thème.",
    source: "Source",
    draft: "Règle provisoire de l’équipe · vérifier avant usage clinique",
    lesson: "Pourquoi séparer les vérifications",
    lessonText:
      "Une recommandation vaccinale ne confirme ni l’autorisation de cette pharmacie ni la couverture d’assurance. Vérifier chaque niveau séparément.",
    confirmAge: "Date de naissance et canton",
    formRecord:
      "Aucun carnet fourni. L’historique reste non documenté tant qu’il n’est pas confirmé ou saisi manuellement.",
    demoLoaded:
      "Démo chargée. Vérifier les entrées fictives avant de continuer.",
    addPage: "Ajouter une page",
    remove: "Retirer",
    visit: "Consultation",
    noteNone: "Aucun détail complémentaire.",
    resetDone: "Nouveau patient. Données de session effacées.",
    readingCancel: "Annuler la démo",
  });
  Object.assign(labels.it, {
    patientHint:
      "Inserire i dati disponibili. Quelli mancanti verranno richiesti.",
    chooseCanton: "Scegli il cantone",
    notesPh: "Allergie, farmaci, patologie, viaggi previsti o domande…",
    notesHint:
      "Le note aiutano la verifica, ma non rispondono automaticamente alle domande di sicurezza.",
    formHint: "La consulenza è possibile anche senza libretto.",
    local: "Su questo dispositivo",
    bookletHint:
      "Caricare una foto nitida. Verificare ogni voce prima della valutazione.",
    drop: "Il libretto in primo piano",
    formats: "JPG, PNG o altra immagine · più pagine supportate",
    scan: "Avvia la demo",
    replace: "Sostituisci",
    reading: "Lettura del libretto di esempio…",
    readingHint: "Demo · paziente fittizio · segue la verifica",
    sample: "Libretto di esempio fittizio",
    demoNote:
      "Dati dimostrativi. I risultati medici e di copertura non costituiscono un’autorizzazione clinica.",
    ownNote:
      "Foto pronta. Questa interfaccia non legge ancora i libretti reali automaticamente. Inserire e verificare le voci dalla foto.",
    flow: "Dalla storia ai prossimi passi",
    flowHint:
      "Verificare le voci, completare i dati e consegnare un riepilogo chiaro.",
    record: "Libretto",
    review: "Verifica",
    plan: "Prossimi passi",
    privacy:
      "Solo in questa sessione. «Prossimo paziente» cancella tutti i dati.",
    extraHint:
      "Il libretto non contiene tutte le risposte. Chiedere direttamente al paziente.",
    allergy: "Precedente reazione grave a un vaccino o a un ingrediente?",
    acute: "Malattia acuta o febbre che richiede una verifica professionale?",
    notesReviewed:
      "Ho verificato queste note con il paziente e riportato gli elementi rilevanti nelle domande di sicurezza.",
    requestedHint:
      "Verificare ogni requisito separatamente. La decisione finale spetta al farmacista.",
    emptyRequest: "Scegliere i vaccini che il paziente desidera discutere.",
    history: "Storia vaccinale",
    safety: "Domande di sicurezza",
    location: "Autorizzazione cantonale",
    context: "Note del paziente verificate",
    confirmed: "Verificato",
    missing: "Informazioni mancanti",
    refer: "Verifica farmaceutica o medica necessaria",
    candidate: "Da discutere con il farmacista · demo",
    notNeeded: "Nessun intervento indicato · demo",
    candidateNext:
      "Verificare le fonti, i requisiti specifici del prodotto e il consenso prima della decisione.",
    missingNext:
      "Completare i dati e verificare la storia vaccinale. Non è ancora possibile decidere l’idoneità.",
    referNext:
      "Questo non autorizza la vaccinazione. Chiarire i dubbi di sicurezza o le restrizioni con il professionista competente.",
    receiptTitle: "La sua consulenza vaccinale",
    receiptHint:
      "Riepilogo della consulenza — non attesta somministrazione o pagamento.",
    receiptDemo:
      "Valutazione illustrativa · nessuna decisione clinica validata",
    requestedLabel: "Vaccini richiesti",
    next: "Prossimi passi suggeriti",
    download: "Scarica .txt",
    learningHint:
      "Comprendere il ragionamento di una domanda rapida tramite le fonti del team.",
    learningTitle: "Comprendere la risposta.",
    learningIntro:
      "Quattro verifiche: sicurezza, indicazione medica, autorizzazione cantonale e copertura. Le regole provvisorie richiedono validazione professionale.",
    topic: "Esplora un vaccino",
    noRules: "Nessuna fonte disponibile per questo tema.",
    source: "Fonte",
    draft: "Regola provvisoria del team · verificare prima dell’uso clinico",
    lesson: "Perché separare le verifiche",
    lessonText:
      "Una raccomandazione vaccinale non conferma né l’autorizzazione della farmacia né la copertura assicurativa. Verificare ogni livello separatamente.",
    confirmAge: "Data di nascita e cantone",
    formRecord:
      "Nessun libretto fornito. La storia resta non documentata finché non viene confermata o inserita manualmente.",
    demoLoaded:
      "Demo caricata. Verificare le voci fittizie prima di continuare.",
    addPage: "Aggiungi pagina",
    remove: "Rimuovi",
    visit: "Consulenza",
    noteNone: "Nessun dettaglio aggiuntivo.",
    resetDone: "Nuovo paziente. Dati della sessione cancellati.",
    readingCancel: "Annulla demo",
  });

  Object.assign(E, {
    homeResult: "Your vaccination review is ready.",
    homeResultHint: "The outcome for the vaccines you requested, at a glance.",
    homeEligible: "Eligible in this demo",
    homeConfirm:
      "Pharmacist confirmation and product-specific checks are required before administration.",
    viewReceipt: "View receipt",
    fullAssessment: "View full assessment",
  });
  Object.assign(labels.de, {
    homeResult: "Ihre Impfprüfung ist bereit.",
    homeResultHint: "Ergebnis der gewünschten Impfungen auf einen Blick.",
    homeEligible: "Im Demo-Fall impffähig",
    homeConfirm:
      "Vor Verabreichung sind fachliche Bestätigung und produktspezifische Prüfungen nötig.",
    viewReceipt: "Beleg ansehen",
    fullAssessment: "Vollständige Beurteilung",
  });
  Object.assign(labels.fr, {
    homeResult: "Votre évaluation vaccinale est prête.",
    homeResultHint: "Les résultats des vaccins souhaités en un coup d’œil.",
    homeEligible: "Éligible dans cette démo",
    homeConfirm:
      "Confirmation du pharmacien et vérifications propres au produit nécessaires avant administration.",
    viewReceipt: "Voir le reçu",
    fullAssessment: "Voir l’évaluation complète",
  });
  Object.assign(labels.it, {
    homeResult: "La verifica vaccinale è pronta.",
    homeResultHint: "Il risultato dei vaccini richiesti a colpo d’occhio.",
    homeEligible: "Idoneo in questa demo",
    homeConfirm:
      "Prima della somministrazione servono conferma del farmacista e verifiche specifiche del prodotto.",
    viewReceipt: "Visualizza ricevuta",
    fullAssessment: "Valutazione completa",
  });
  E.changeCanton = "Change pharmacy canton";
  labels.de.changeCanton = "Apothekenkanton ändern";
  labels.fr.changeCanton = "Changer le canton de la pharmacie";
  labels.it.changeCanton = "Cambia il cantone della farmacia";
  window.VV_INTAKE_I18N = { en: E, ...labels };
})();
