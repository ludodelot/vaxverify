// Local consultation copy. English is the default interface language.
(() => {
  const E = {
    title: "Vaccination consultation",
    demo: "Run demo",
    replaceWithDemo:
      "This will replace the current patient consultation with the demo sample. Continue?",
    tour55: "Full product walkthrough, 55 sec",
    patient: "Patient details",
    birth: "Date of birth",
    canton: "Pharmacy canton",
    chooseCanton: "Select canton",
    vaccine: "Requested vaccines",
    chooseVaccine: "Choose a vaccine…",
    notes: "Additional patient details",
    notesHint:
      "Notes support the pharmacist’s review; they don’t automatically answer safety questions.",
    continue: "Continue with forms",
    booklet: "Vaccination booklet",
    drop: "Or drop photos here",
    upload: "Upload photo",
    camera: "Take photo",
    scan: "Start scan",
    manual: "Review photo",
    replace: "Replace",
    reading: "Reading the sample booklet…",
    sample: "Sample booklet",
    demoNote: "",
    ownNote: "Enter doses manually from the photo.",
    privacy: "Session only. Clear everything with Next patient.",
    extra: "Complete the safety picture",
    allergy: "Previous severe reaction to a vaccine or an ingredient?",
    acute: "Acute illness or fever that needs a pharmacist’s review?",
    unknown: "Not yet confirmed",
    yes: "Yes",
    no: "No",
    notesReviewed:
      "I have reviewed these notes with the patient and reflected relevant details in the safety questions.",
    requested: "Requested vaccination review",
    emptyRequest: "Select the vaccines the patient wants to discuss.",
    history: "Vaccination history",
    safety: "Safety questions",
    location: "Cantonal permission",
    context: "Patient notes reviewed",
    confirmed: "Reviewed",
    missing: "Needs information",
    refer: "Pharmacist / medical review needed",
    candidate: "Discuss with pharmacist",
    notNeeded: "No action indicated",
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
    receiptDemo: "Illustrative assessment, not a validated clinical decision",
    requestedLabel: "Requested vaccines",
    next: "Suggested next steps",
    close: "Close",
    print: "Print summary",
    download: "Download .txt",
    learning: "Learning mode",
    learningHint:
      "Understand the reasoning behind a quick question, with the team’s source material.",
    learningTitle: "Vaccine rules",
    topic: "Explore a vaccine",
    noRules: "No source material for this topic.",
    source: "Source",
    draft: "Draft team rule, verify before clinical use",
    lesson: "Why the checks are separate",
    lessonText:
      "A vaccine being recommended does not establish that this pharmacy may administer it or that insurance will cover it. Confirm each layer independently.",
    confirmAge: "Date of birth and canton",
    formRecord:
      "No booklet supplied. History is undocumented until confirmed with the patient or entered manually.",
    demoLoaded: "Booklet loaded. Review the entries before continuing.",
    addPage: "Add page",
    remove: "Remove",
    ask: "Quick question",
    visit: "Consultation",
    noteNone: "No additional details entered.",
    resetDone: "New patient. Session data cleared.",
    readingCancel: "Cancel",
  };
  const labels = {
    de: {
      title: "Impfberatung",
      demo: "Demo starten",
      replaceWithDemo:
        "Die aktuelle Patientenberatung wird durch das Demobeispiel ersetzt. Fortfahren?",
      tour55: "Kompletter Produktrundgang, 55 Sek.",
      patient: "Patientendaten",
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
      title: "Consultation vaccinale",
      demo: "Lancer la démo",
      replaceWithDemo:
        "La consultation en cours sera remplacée par l’exemple de démonstration. Continuer ?",
      tour55: "Visite complète du produit, 55 s",
      patient: "Données patient",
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
      title: "Consulenza vaccinale",
      demo: "Avvia demo",
      replaceWithDemo:
        "La consulenza in corso sarà sostituita con l’esempio dimostrativo. Continuare?",
      tour55: "Percorso completo del prodotto, 55 s",
      patient: "Dati del paziente",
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
    chooseCanton: "Kanton auswählen",
    notesHint:
      "Notizen unterstützen die Prüfung, beantworten Sicherheitsfragen aber nicht automatisch.",
    drop: "Oder Fotos hier ablegen",
    scan: "Scan starten",
    replace: "Ersetzen",
    reading: "Beispielausweis wird gelesen…",
    sample: "Musterausweis",
    demoNote: "",
    ownNote: "Impfdosen anhand des Fotos manuell erfassen.",
    privacy:
      "Nur in dieser Sitzung. Mit «Nächste Person» alle Angaben löschen.",
    allergy: "Frühere schwere Reaktion auf einen Impfstoff oder Inhaltsstoff?",
    acute: "Akute Erkrankung oder Fieber, das fachlich abgeklärt werden muss?",
    notesReviewed:
      "Ich habe diese Notizen mit der Person geprüft und relevante Angaben in den Sicherheitsfragen berücksichtigt.",
    emptyRequest: "Gewünschte Impfungen für die Beratung auswählen.",
    history: "Impfgeschichte",
    safety: "Sicherheitsfragen",
    location: "Kantonale Befugnis",
    context: "Patientennotizen geprüft",
    confirmed: "Geprüft",
    missing: "Angaben fehlen",
    refer: "Fachliche oder ärztliche Abklärung nötig",
    candidate: "Mit Fachperson besprechen",
    notNeeded: "Keine Massnahme angezeigt",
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
      "Beispielbeurteilung, keine validierte klinische Entscheidung",
    requestedLabel: "Gewünschte Impfungen",
    next: "Empfohlene nächste Schritte",
    download: "Als .txt herunterladen",
    learningHint:
      "Hintergründe einer Schnellfrage anhand der Teamquellen verstehen.",
    learningTitle: "Impfregeln",
    topic: "Impfung erkunden",
    noRules: "Keine Quelle zu diesem Thema vorhanden.",
    source: "Quelle",
    draft: "Teamregel im Entwurf, vor klinischer Anwendung prüfen",
    lesson: "Warum die Ebenen getrennt sind",
    lessonText:
      "Eine Impfempfehlung bestätigt weder die Befugnis dieser Apotheke noch die Kostenübernahme. Jede Ebene einzeln prüfen.",
    confirmAge: "Geburtsdatum und Kanton",
    formRecord:
      "Kein Impfausweis vorhanden. Vorgeschichte bleibt undokumentiert, bis sie erfragt oder manuell erfasst wurde.",
    demoLoaded: "Ausweis geladen. Einträge vor dem Fortfahren prüfen.",
    addPage: "Seite hinzufügen",
    remove: "Entfernen",
    visit: "Beratung",
    noteNone: "Keine zusätzlichen Angaben.",
    resetDone: "Neue Person. Sitzungsdaten gelöscht.",
    readingCancel: "Abbrechen",
  });
  Object.assign(labels.fr, {
    chooseCanton: "Choisir le canton",
    notesHint:
      "Les notes aident à la vérification sans répondre automatiquement aux questions de sécurité.",
    drop: "Ou déposer les photos ici",
    scan: "Lancer le scan",
    replace: "Remplacer",
    reading: "Lecture du carnet d’exemple…",
    sample: "Carnet exemple",
    demoNote: "",
    ownNote: "Saisir les doses manuellement à partir de la photo.",
    privacy:
      "Cette session uniquement. « Patient suivant » efface les données.",
    allergy: "Réaction grave antérieure à un vaccin ou à un composant ?",
    acute:
      "Maladie aiguë ou fièvre nécessitant une vérification professionnelle ?",
    notesReviewed:
      "J’ai vérifié ces notes avec le patient et intégré les éléments pertinents aux questions de sécurité.",
    emptyRequest: "Choisir les vaccins que le patient souhaite discuter.",
    history: "Historique vaccinal",
    safety: "Questions de sécurité",
    location: "Autorisation cantonale",
    context: "Notes patient vérifiées",
    confirmed: "Vérifié",
    missing: "Informations manquantes",
    refer: "Vérification pharmaceutique ou médicale nécessaire",
    candidate: "À discuter avec le pharmacien",
    notNeeded: "Aucune mesure indiquée",
    candidateNext:
      "Vérifier les sources, les conditions propres au produit et le consentement avant toute décision.",
    missingNext:
      "Compléter les informations et vérifier l’historique. Aucune décision d’éligibilité n’est encore possible.",
    referNext:
      "Ceci ne constitue pas une autorisation de vacciner. Clarifier les risques ou restrictions avec le professionnel compétent.",
    receiptTitle: "Votre consultation vaccinale",
    receiptHint:
      "Résumé de consultation — ne prouve ni une administration ni un paiement.",
    receiptDemo: "Évaluation illustrative, aucune décision clinique validée",
    requestedLabel: "Vaccins souhaités",
    next: "Prochaines étapes suggérées",
    download: "Télécharger le .txt",
    learningHint:
      "Comprendre le raisonnement d’une question rapide à partir des sources de l’équipe.",
    learningTitle: "Règles de vaccination",
    topic: "Explorer un vaccin",
    noRules: "Aucune source disponible sur ce thème.",
    source: "Source",
    draft: "Règle provisoire de l’équipe, vérifier avant usage clinique",
    lesson: "Pourquoi séparer les vérifications",
    lessonText:
      "Une recommandation vaccinale ne confirme ni l’autorisation de cette pharmacie ni la couverture d’assurance. Vérifier chaque niveau séparément.",
    confirmAge: "Date de naissance et canton",
    formRecord:
      "Aucun carnet fourni. L’historique reste non documenté tant qu’il n’est pas confirmé ou saisi manuellement.",
    demoLoaded:
      "Carnet chargé. Vérifier les entrées avant de continuer.",
    addPage: "Ajouter une page",
    remove: "Retirer",
    visit: "Consultation",
    noteNone: "Aucun détail complémentaire.",
    resetDone: "Nouveau patient. Données de session effacées.",
    readingCancel: "Annuler",
  });
  Object.assign(labels.it, {
    chooseCanton: "Scegli il cantone",
    notesHint:
      "Le note aiutano la verifica, ma non rispondono automaticamente alle domande di sicurezza.",
    drop: "Oppure trascina qui le foto",
    scan: "Avvia scansione",
    replace: "Sostituisci",
    reading: "Lettura del libretto di esempio…",
    sample: "Libretto di esempio",
    demoNote: "",
    ownNote: "Inserire le dosi manualmente dalla foto.",
    privacy:
      "Solo in questa sessione. «Prossimo paziente» cancella tutti i dati.",
    allergy: "Precedente reazione grave a un vaccino o a un ingrediente?",
    acute: "Malattia acuta o febbre che richiede una verifica professionale?",
    notesReviewed:
      "Ho verificato queste note con il paziente e riportato gli elementi rilevanti nelle domande di sicurezza.",
    emptyRequest: "Scegliere i vaccini che il paziente desidera discutere.",
    history: "Storia vaccinale",
    safety: "Domande di sicurezza",
    location: "Autorizzazione cantonale",
    context: "Note del paziente verificate",
    confirmed: "Verificato",
    missing: "Informazioni mancanti",
    refer: "Verifica farmaceutica o medica necessaria",
    candidate: "Da discutere con il farmacista",
    notNeeded: "Nessun intervento indicato",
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
      "Valutazione illustrativa, nessuna decisione clinica validata",
    requestedLabel: "Vaccini richiesti",
    next: "Prossimi passi suggeriti",
    download: "Scarica .txt",
    learningHint:
      "Comprendere il ragionamento di una domanda rapida tramite le fonti del team.",
    learningTitle: "Regole di vaccinazione",
    topic: "Esplora un vaccino",
    noRules: "Nessuna fonte disponibile per questo tema.",
    source: "Fonte",
    draft: "Regola provvisoria del team, verificare prima dell’uso clinico",
    lesson: "Perché separare le verifiche",
    lessonText:
      "Una raccomandazione vaccinale non conferma né l’autorizzazione della farmacia né la copertura assicurativa. Verificare ogni livello separatamente.",
    confirmAge: "Data di nascita e cantone",
    formRecord:
      "Nessun libretto fornito. La storia resta non documentata finché non viene confermata o inserita manualmente.",
    demoLoaded:
      "Libretto caricato. Verificare le voci prima di continuare.",
    addPage: "Aggiungi pagina",
    remove: "Rimuovi",
    visit: "Consulenza",
    noteNone: "Nessun dettaglio aggiuntivo.",
    resetDone: "Nuovo paziente. Dati della sessione cancellati.",
    readingCancel: "Annulla",
  });

  Object.assign(E, {
    homeResult: "Vaccination assessment",
    homeEligible: "Eligible",
    homeConfirm:
      "Pharmacist confirmation and product-specific checks are required before administration.",
    viewReceipt: "View receipt",
    fullAssessment: "View full assessment",
  });
  Object.assign(labels.de, {
    homeResult: "Impfbeurteilung",
    homeEligible: "Impffähig",
    homeConfirm:
      "Vor Verabreichung sind fachliche Bestätigung und produktspezifische Prüfungen nötig.",
    viewReceipt: "Beleg ansehen",
    fullAssessment: "Vollständige Beurteilung",
  });
  Object.assign(labels.fr, {
    homeResult: "Évaluation vaccinale",
    homeEligible: "Éligible",
    homeConfirm:
      "Confirmation du pharmacien et vérifications propres au produit nécessaires avant administration.",
    viewReceipt: "Voir le reçu",
    fullAssessment: "Voir l’évaluation complète",
  });
  Object.assign(labels.it, {
    homeResult: "Valutazione vaccinale",
    homeEligible: "Idoneo",
    homeConfirm:
      "Prima della somministrazione servono conferma del farmacista e verifiche specifiche del prodotto.",
    viewReceipt: "Visualizza ricevuta",
    fullAssessment: "Valutazione completa",
  });
  E.changeCanton = "Change pharmacy canton";
  labels.de.changeCanton = "Apothekenkanton ändern";
  labels.fr.changeCanton = "Changer le canton de la pharmacie";
  labels.it.changeCanton = "Cambia il cantone della farmacia";
  Object.assign(E, {
    consultationQuestions: "Questions for the selected vaccines",
    showAssessment: "Show assessment",
    readingBooklet: "Reading booklet…",
    scanDone: "{rows} entries read in {s} s.",
    scanCheck: "{n} to check: open Review.",
    scanAllClear: "All readable: confirm them below.",
    reviewRequired: "Some entries need verification. Open Review to continue.",
    confirmEntries: "Confirm these entries",
    readBooklet: "Read booklet",
    openReview: "Open review",
    manualEntry: "Enter booklet manually",
    removePage: "Remove page",
    invalidPhoto: "Use a readable JPG, PNG, WebP or HEIC image up to 12 MB.",
    scannerUnavailable:
      "Local scanner unavailable. You can enter doses manually.",
    scanEmpty:
      "No doses were found. Try a clearer photo or enter doses manually.",
    scanFailed: "Couldn’t read the booklet. Try again or enter doses manually.",
    scanTooLarge: "Photos are too large. Use fewer or smaller photos.",
    scanTimeout: "Reading took too long. Try again with fewer photos.",
    backToIntake: "Back to consultation",
    expandSidebar: "Expand sidebar",
    collapseSidebar: "Collapse sidebar",
    planTitle: "Vaccination follow-up",
    exampleDate: "Example date",
    dateNeeded: "Date to confirm",
    noDateNeeded: "No date recorded",
    bookletNotReviewed:
      "Confirm the booklet entries before using them in the assessment.",
  });
  Object.assign(labels.de, {
    consultationQuestions: "Fragen zu den ausgewählten Impfungen",
    showAssessment: "Beurteilung anzeigen",
    readingBooklet: "Impfausweis wird gelesen…",
    scanDone: "{rows} Einträge in {s} s gelesen.",
    scanCheck: "{n} zu prüfen: Prüfung öffnen.",
    scanAllClear: "Alles lesbar: unten bestätigen.",
    reviewRequired: "Einträge müssen geprüft werden. Öffnen Sie die Prüfung.",
    confirmEntries: "Einträge bestätigen",
    readBooklet: "Ausweis lesen",
    openReview: "Prüfung öffnen",
    manualEntry: "Impfdosen erfassen",
    removePage: "Seite entfernen",
    invalidPhoto:
      "Bitte ein lesbares JPG-, PNG-, WebP- oder HEIC-Bild bis 12 MB verwenden.",
    scannerUnavailable:
      "Der lokale Scanner ist nicht verfügbar. Impfdosen können manuell erfasst werden.",
    scanEmpty:
      "Keine Impfdosen gefunden. Nutzen Sie ein schärferes Foto oder erfassen Sie die Dosen manuell.",
    scanFailed:
      "Impfausweis konnte nicht gelesen werden. Erneut versuchen oder Dosen manuell erfassen.",
    scanTooLarge: "Die Fotos sind zu gross. Weniger oder kleinere Fotos verwenden.",
    scanTimeout: "Das Lesen dauerte zu lange. Mit weniger Fotos erneut versuchen.",
    backToIntake: "Zurück zur Beratung",
    expandSidebar: "Seitenleiste öffnen",
    collapseSidebar: "Seitenleiste einklappen",
    planTitle: "Impfplanung",
    exampleDate: "Beispieldatum",
    dateNeeded: "Datum noch offen",
    noDateNeeded: "Kein Datum erfasst",
    bookletNotReviewed: "Bestätigen Sie die Einträge vor der Beurteilung.",
  });
  Object.assign(labels.fr, {
    consultationQuestions: "Questions pour les vaccins sélectionnés",
    showAssessment: "Voir l’évaluation",
    readingBooklet: "Lecture du carnet…",
    scanDone: "{rows} entrées lues en {s} s.",
    scanCheck: "{n} à vérifier : ouvrez la vérification.",
    scanAllClear: "Tout est lisible : confirmez ci-dessous.",
    reviewRequired:
      "Certaines doses sont à vérifier. Ouvrez la page de vérification.",
    confirmEntries: "Confirmer les entrées",
    readBooklet: "Lire le carnet",
    openReview: "Ouvrir la vérification",
    manualEntry: "Saisir les doses",
    removePage: "Retirer la page",
    invalidPhoto:
      "Utilisez une image JPG, PNG, WebP ou HEIC lisible de 12 Mo maximum.",
    scannerUnavailable:
      "Le lecteur local est indisponible. Vous pouvez saisir les doses manuellement.",
    scanEmpty:
      "Aucune dose trouvée. Essayez une photo plus nette ou saisissez les doses.",
    scanFailed:
      "Impossible de lire le carnet. Réessayez ou saisissez les doses.",
    scanTooLarge: "Les photos sont trop lourdes. Utilisez moins de photos ou des photos plus petites.",
    scanTimeout: "La lecture a pris trop de temps. Réessayez avec moins de photos.",
    backToIntake: "Retour à la consultation",
    expandSidebar: "Déplier le menu",
    collapseSidebar: "Replier le menu",
    planTitle: "Suivi vaccinal",
    exampleDate: "Exemple de date",
    dateNeeded: "Date à confirmer",
    noDateNeeded: "Aucune date saisie",
    bookletNotReviewed: "Confirmez les entrées du carnet avant l’évaluation.",
  });
  Object.assign(labels.it, {
    consultationQuestions: "Domande sui vaccini selezionati",
    showAssessment: "Mostra valutazione",
    readingBooklet: "Lettura del libretto…",
    scanDone: "{rows} voci lette in {s} s.",
    scanCheck: "{n} da verificare: apri la verifica.",
    scanAllClear: "Tutto leggibile: conferma qui sotto.",
    reviewRequired:
      "Alcune voci richiedono verifica. Apri la verifica per continuare.",
    confirmEntries: "Conferma le voci",
    readBooklet: "Leggi il libretto",
    openReview: "Apri la verifica",
    manualEntry: "Inserisci le dosi",
    removePage: "Rimuovi pagina",
    invalidPhoto: "Usa un’immagine JPG, PNG, WebP o HEIC leggibile fino a 12 MB.",
    scannerUnavailable:
      "Il lettore locale non è disponibile. Puoi inserire le dosi manualmente.",
    scanEmpty:
      "Nessuna dose trovata. Prova con una foto più nitida o inserisci le dosi.",
    scanFailed: "Impossibile leggere il libretto. Riprova o inserisci le dosi.",
    scanTooLarge: "Le foto sono troppo grandi. Usa meno foto o foto più piccole.",
    scanTimeout: "La lettura ha richiesto troppo tempo. Riprova con meno foto.",
    backToIntake: "Torna alla consulenza",
    expandSidebar: "Espandi il menu",
    collapseSidebar: "Comprimi il menu",
    planTitle: "Piano vaccinale",
    exampleDate: "Data di esempio",
    dateNeeded: "Data da confermare",
    noDateNeeded: "Nessuna data inserita",
    bookletNotReviewed:
      "Conferma le voci del libretto prima della valutazione.",
  });
  Object.assign(E, {
    cameraStarting: "Allow camera access if your browser asks.", cameraFrame: "Place the open booklet in the frame.",
    cameraUnavailable: "Camera unavailable. Check your browser permission or choose a photo.",
    cameraCapture: "Capture", cameraRetake: "Retake", cameraUse: "Use photo", cameraFile: "Choose photo", cameraPage: "Booklet photo",
    cameraDone: "Done",
    maxBookletPages: "A vaccination booklet can contain up to four photos. Some selected photos were not added.",
    scanCloser: "Move closer to fit the booklet in the frame.",
    scanHold: "Hold still…",
    scanFocus: "Hold steady for focus…",
    scanDark: "Too dark, add more light.",
    scanGlare: "Glare on the page, tilt slightly.",
    scanBlurry: "Too blurry, hold still and try again.",
    scanCapturing: "Scanning page…",
    scanAdded: "Page added. Turn to the next page or press Done.",
    scanMaxPages: "Maximum pages reached. Press Done to continue.",
  });
  Object.assign(labels.de, {
    cameraStarting: "Erlauben Sie den Kamerazugriff, wenn der Browser danach fragt.", cameraFrame: "Legen Sie den offenen Impfausweis in den Rahmen.",
    cameraUnavailable: "Kamera nicht verfügbar. Prüfen Sie die Browserberechtigung oder wählen Sie ein Foto.",
    cameraCapture: "Aufnehmen", cameraRetake: "Erneut aufnehmen", cameraUse: "Foto verwenden", cameraFile: "Foto auswählen", cameraPage: "Impfausweisfoto",
    cameraDone: "Fertig",
    maxBookletPages: "Ein Impfausweis kann bis zu vier Fotos enthalten. Einige ausgewählte Fotos wurden nicht hinzugefügt.",
    scanCloser: "Näher heran, bis der Ausweis im Rahmen liegt.",
    scanHold: "Ruhig halten…",
    scanFocus: "Kurz ruhig halten…",
    scanDark: "Zu dunkel, mehr Licht bitte.",
    scanGlare: "Spiegelung auf der Seite, leicht kippen.",
    scanBlurry: "Zu unscharf, ruhig halten und erneut versuchen.",
    scanCapturing: "Seite wird erfasst…",
    scanAdded: "Seite hinzugefügt. Umblättern oder auf Fertig drücken.",
    scanMaxPages: "Maximale Seitenzahl erreicht. Auf Fertig drücken.",
  });
  Object.assign(labels.fr, {
    cameraStarting: "Autorisez l’accès à la caméra si le navigateur le demande.", cameraFrame: "Placez le carnet ouvert dans le cadre.",
    cameraUnavailable: "Caméra indisponible. Vérifiez l’autorisation du navigateur ou choisissez une photo.",
    cameraCapture: "Prendre la photo", cameraRetake: "Reprendre", cameraUse: "Utiliser la photo", cameraFile: "Choisir une photo", cameraPage: "Photo du carnet",
    cameraDone: "Terminé",
    maxBookletPages: "Un carnet de vaccination peut contenir jusqu’à quatre photos. Certaines photos sélectionnées n’ont pas été ajoutées.",
    scanCloser: "Rapprochez le carnet pour remplir le cadre.",
    scanHold: "Ne bougez plus…",
    scanFocus: "Stabilisez pour la mise au point…",
    scanDark: "Trop sombre, ajoutez de la lumière.",
    scanGlare: "Reflet sur la page, inclinez légèrement.",
    scanBlurry: "Trop flou, restez stable et réessayez.",
    scanCapturing: "Capture de la page…",
    scanAdded: "Page ajoutée. Tournez la page ou appuyez sur Terminé.",
    scanMaxPages: "Nombre maximal de pages atteint. Appuyez sur Terminé.",
  });
  Object.assign(labels.it, {
    cameraStarting: "Consenti l’accesso alla fotocamera se il browser lo richiede.", cameraFrame: "Posiziona il libretto aperto nel riquadro.",
    cameraUnavailable: "Fotocamera non disponibile. Controlla l’autorizzazione del browser o scegli una foto.",
    cameraCapture: "Scatta", cameraRetake: "Riprova", cameraUse: "Usa foto", cameraFile: "Scegli foto", cameraPage: "Foto del libretto",
    cameraDone: "Fatto",
    maxBookletPages: "Un libretto di vaccinazione può contenere al massimo quattro foto. Alcune foto selezionate non sono state aggiunte.",
    scanCloser: "Avvicina il libretto per riempire il riquadro.",
    scanHold: "Tieni fermo…",
    scanFocus: "Tieni fermo per la messa a fuoco…",
    scanDark: "Troppo scuro, aggiungi luce.",
    scanGlare: "Riflesso sulla pagina, inclina leggermente.",
    scanBlurry: "Troppo sfocato, tieni fermo e riprova.",
    scanCapturing: "Acquisizione pagina…",
    scanAdded: "Pagina aggiunta. Volta pagina o premi Fatto.",
    scanMaxPages: "Numero massimo di pagine raggiunto. Premi Fatto.",
  });
  Object.assign(E, {"scannerConnecting": "Connecting to scanner…", "scannerReady": "Scanner ready", "scannerOffline": "Scanner unavailable. You can still upload a photo."});
  Object.assign(labels.de, {"scannerConnecting": "Verbindung zum Scanner…", "scannerReady": "Scanner bereit", "scannerOffline": "Scanner nicht verfügbar. Sie können ein Foto hochladen."});
  Object.assign(labels.fr, {"scannerConnecting": "Connexion au scanner…", "scannerReady": "Scanner prêt", "scannerOffline": "Scanner indisponible. Vous pouvez ajouter une photo."});
  Object.assign(labels.it, {"scannerConnecting": "Connessione allo scanner…", "scannerReady": "Scanner pronto", "scannerOffline": "Scanner non disponibile. Puoi caricare una foto."});
  Object.assign(E, {"demoPhoto": "Booklet photo", "demoRead": "Read entries", "demoReview": "Review", "skipAnimation": "Skip animation"});
  Object.assign(labels.de, {"demoPhoto": "Ausweisfoto", "demoRead": "Einträge lesen", "demoReview": "Prüfen", "skipAnimation": "Animation überspringen"});
  Object.assign(labels.fr, {"demoPhoto": "Photo du carnet", "demoRead": "Lecture des entrées", "demoReview": "Vérifier", "skipAnimation": "Passer l’animation"});
  Object.assign(labels.it, {"demoPhoto": "Foto del libretto", "demoRead": "Lettura delle voci", "demoReview": "Verifica", "skipAnimation": "Salta animazione"});
  window.VV_INTAKE_I18N = { en: E, ...labels };
})();
