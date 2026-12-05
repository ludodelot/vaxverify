// Connects the UI to POST /api/decision (docs/decision-api.md). Python decides; this file only translates.
// An answer is used only while it matches the current inputs, so nothing stale or demo is shown as a result.
(() => {
const VVX = (window.VVX = window.VVX || {});
const demoLayers = VVX.layers;
// Team decision: NE pneumococcal/meningococcal follow pharmaSuisse. Applied once so map, what-if and quick question agree.
for (const c of window.TEAM?.cantonal_conflicts || []) {
  if (!["CC-01", "CC-02"].includes(c.id)) continue;
  c.engine = "Team decision: follow pharmaSuisse (allowed). The cantonal order of 05.09.2023 does not list it.";
  if (window.TEAM.canton?.NE) window.TEAM.canton.NE[c.id === "CC-01" ? "pneumococcal" : "meningococcal"] = 1;
}
let answer = null, wanted = null; // answer = { key, data } | { key, error }

const L10N = {
  en: { only: "only (no polio combination)", will_bring: "Will bring it later", seen_empty: "Record seen: no dose in it", no_record: "No record exists", loading: "Calculating…", error: "Decision service not available. No result.", stale: "Review all booklet rows and enter the birth date to get a result.", under16: "Under 16: outside pharmacy scope.", ask_title: "Facts still needed", answered_title: "Answers given", yes: "Yes", no: "No", unknown: "Unknown", immune: "Immune-related",
    GO: "Patient is eligible — you can vaccinate here today", OK: "Not needed — patient is already up to date", CONFIRM: "Likely eligible — confirm the open check with the patient", DOCTOR: "Not eligible in the pharmacy — refer patient to a doctor", ASK: "Cannot decide yet — answer the open questions above", NOT_NOW: "Not eligible or not recommended right now",
    pregnant: "Pregnant?", immunodeficiency: "Immunodeficiency or immunosuppressive treatment?", autoimmune: "Autoimmune disease?", fever_today: "Fever today?", severe_vaccine_allergy: "Severe allergy to a vaccine?", case_contact: "Contact with a case of the disease?", wound_today: "Wound today?", tick_exposure: "Lives in or visits a tick risk area?", care_contact: "Contact with at-risk people or babies, or health/care work?", infant_contact_under_6m: "Contact with a baby under 6 months?", travel_or_occupational: "Travel or occupational reason?", active_shingles: "Shingles right now?", covid_infection: "COVID-19 infection in the last 6 months?", risk: "Listed risk condition for", record: "Bring the vaccination record", pneumococcal_type: "Correct the pneumococcal product in the booklet rows", meningococcal_serogroup: "Correct the meningococcal serogroup in the booklet rows" },
  de: { only: "nur (keine Polio-Kombination)", will_bring: "Wird nachgereicht", seen_empty: "Ausweis geprüft: keine Dosis", no_record: "Kein Nachweis vorhanden", loading: "Wird berechnet…", error: "Entscheidungsdienst nicht erreichbar. Kein Ergebnis.", stale: "Alle Zeilen prüfen und Geburtsdatum erfassen.", under16: "Unter 16: nicht in der Apotheke.", ask_title: "Noch benötigte Angaben", answered_title: "Erfasste Antworten", yes: "Ja", no: "Nein", unknown: "Unbekannt", immune: "Immunbedingt",
    GO: "Person ist impfberechtigt — Sie können heute hier impfen", OK: "Nicht nötig — Impfschutz ist bereits aktuell", CONFIRM: "Voraussichtlich impfberechtigt — offenen Punkt mit der Person klären", DOCTOR: "Nicht in der Apotheke impfbar — an Ärztin/Arzt verweisen", ASK: "Noch nicht entscheidbar — offene Fragen oben beantworten", NOT_NOW: "Aktuell nicht empfohlen oder nicht angezeigt",
    pregnant: "Schwanger?", immunodeficiency: "Immunschwäche oder immunsuppressive Therapie?", autoimmune: "Autoimmunerkrankung?", fever_today: "Heute Fieber?", severe_vaccine_allergy: "Schwere Impfallergie?", case_contact: "Kontakt mit einem Krankheitsfall?", wound_today: "Heute eine Wunde?", tick_exposure: "Wohnt in oder besucht ein Zeckenrisikogebiet?", care_contact: "Kontakt mit Risikopersonen oder Säuglingen, oder Gesundheitsberuf?", infant_contact_under_6m: "Kontakt mit einem Säugling unter 6 Monaten?", travel_or_occupational: "Reise oder beruflicher Grund?", active_shingles: "Aktuell Gürtelrose?", covid_infection: "COVID-19-Infektion in den letzten 6 Monaten?", risk: "Aufgeführte Risikoerkrankung für", record: "Impfausweis mitbringen", pneumococcal_type: "Pneumokokken-Produkt in den Zeilen korrigieren", meningococcal_serogroup: "Meningokokken-Serogruppe in den Zeilen korrigieren" },
  fr: { only: "seulement (sans polio)", will_bring: "Sera apporté plus tard", seen_empty: "Carnet vu : aucune dose", no_record: "Aucun carnet", loading: "Calcul en cours…", error: "Service de décision indisponible. Aucun résultat.", stale: "Vérifiez toutes les lignes et saisissez la date de naissance.", under16: "Moins de 16 ans : hors pharmacie.", ask_title: "Informations manquantes", answered_title: "Réponses données", yes: "Oui", no: "Non", unknown: "Inconnu", immune: "Lié à l'immunité",
    GO: "Patient éligible — vous pouvez vacciner ici aujourd'hui", OK: "Pas nécessaire — la vaccination est déjà à jour", CONFIRM: "Probablement éligible — confirmez le point ouvert avec le patient", DOCTOR: "Non éligible en pharmacie — orientez vers un médecin", ASK: "Décision impossible pour l'instant — répondez aux questions ci-dessus", NOT_NOW: "Non recommandé ou pas indiqué pour le moment",
    pregnant: "Enceinte ?", immunodeficiency: "Déficit immunitaire ou traitement immunosuppresseur ?", autoimmune: "Maladie auto-immune ?", fever_today: "Fièvre aujourd'hui ?", severe_vaccine_allergy: "Allergie vaccinale sévère ?", case_contact: "Contact avec un cas de la maladie ?", wound_today: "Plaie aujourd'hui ?", tick_exposure: "Vit ou séjourne en zone à risque de tiques ?", care_contact: "Contact avec des personnes à risque ou des bébés, ou métier de santé ?", infant_contact_under_6m: "Contact avec un bébé de moins de 6 mois ?", travel_or_occupational: "Motif de voyage ou professionnel ?", active_shingles: "Zona en cours ?", covid_infection: "Infection COVID-19 dans les 6 derniers mois ?", risk: "Maladie à risque listée pour", record: "Apporter le carnet", pneumococcal_type: "Corriger le produit pneumocoque dans les lignes", meningococcal_serogroup: "Corriger le sérogroupe méningocoque dans les lignes" },
  it: { only: "soltanto (senza polio)", will_bring: "Sarà portato più tardi", seen_empty: "Libretto visto: nessuna dose", no_record: "Nessun libretto", loading: "Calcolo in corso…", error: "Servizio decisionale non disponibile. Nessun risultato.", stale: "Verificare tutte le righe e inserire la data di nascita.", under16: "Sotto i 16 anni: fuori farmacia.", ask_title: "Informazioni mancanti", answered_title: "Risposte date", yes: "Sì", no: "No", unknown: "Non noto", immune: "Legata all'immunità",
    GO: "Paziente idoneo — può vaccinare qui oggi", OK: "Non necessario — vaccinazione già in regola", CONFIRM: "Probabilmente idoneo — confermare il punto aperto con il paziente", DOCTOR: "Non idoneo in farmacia — inviare dal medico", ASK: "Non ancora decidibile — rispondere alle domande sopra", NOT_NOW: "Non raccomandato o non indicato al momento",
    pregnant: "Gravidanza?", immunodeficiency: "Immunodeficienza o terapia immunosoppressiva?", autoimmune: "Malattia autoimmune?", fever_today: "Febbre oggi?", severe_vaccine_allergy: "Grave allergia a un vaccino?", case_contact: "Contatto con un caso della malattia?", wound_today: "Ferita oggi?", tick_exposure: "Vive o si reca in zone a rischio zecche?", care_contact: "Contatto con persone a rischio o neonati, o lavoro sanitario?", infant_contact_under_6m: "Contatto con un neonato sotto i 6 mesi?", travel_or_occupational: "Motivo di viaggio o professionale?", active_shingles: "Herpes zoster in corso?", covid_infection: "Infezione COVID-19 negli ultimi 6 mesi?", risk: "Patologia a rischio elencata per", record: "Portare il libretto", pneumococcal_type: "Correggere il prodotto pneumococcico nelle righe", meningococcal_serogroup: "Correggere il sierogroupe meningococcico nelle righe" },
};
// reason codes of app/tree.py: [en, de, fr, it]
const REASONS = {
  dose_this_season: ["Dose already given this season", "Dosis in dieser Saison bereits erhalten", "Dose déjà reçue cette saison", "Dose già ricevuta in questa stagione"],
  age_65: ["Recommended from 65", "Ab 65 empfohlen", "Recommandé dès 65 ans", "Raccomandato dai 65 anni"],
  listed_condition: ["Listed risk condition", "Aufgeführte Risikoerkrankung", "Maladie à risque listée", "Patologia a rischio elencata"],
  contact_or_staff: ["Contact with at-risk people or care work", "Kontakt mit Risikopersonen oder Pflegeberuf", "Contact avec des personnes à risque ou métier de soins", "Contatto con persone a rischio o lavoro di cura"],
  no_group_on_request_self_pay: ["No target group; possible on request, self-paid", "Keine Zielgruppe; auf Wunsch möglich, selbst bezahlt", "Hors groupe cible ; possible sur demande, à sa charge", "Nessun gruppo target; possibile su richiesta, a proprie spese"],
  need_facts: ["A fact is missing", "Eine Angabe fehlt", "Une information manque", "Manca un'informazione"],
  under_65_no_risk: ["Under 65 without a listed risk", "Unter 65 ohne aufgeführtes Risiko", "Moins de 65 ans sans risque listé", "Sotto i 65 anni senza rischio elencato"],
  six_months: ["Less than 6 months since last dose or infection", "Weniger als 6 Monate seit Dosis oder Infektion", "Moins de 6 mois depuis la dose ou l'infection", "Meno di 6 mesi dalla dose o dall'infezione"],
  one_dose: ["One dose this season", "Eine Dosis in dieser Saison", "Une dose cette saison", "Una dose in questa stagione"],
  no_exposure: ["No tick exposure", "Keine Zeckenexposition", "Pas d'exposition aux tiques", "Nessuna esposizione alle zecche"],
  start_series: ["Start the primary series", "Grundimmunisierung beginnen", "Commencer la primovaccination", "Iniziare il ciclo di base"],
  dose_1: ["First dose", "Erste Dosis", "Première dose", "Prima dose"],
  dose_2: ["Second dose", "Zweite Dosis", "Deuxième dose", "Seconda dose"],
  dose_3: ["Third dose", "Dritte Dosis", "Troisième dose", "Terza dose"],
  booster_10y: ["Booster every 10 years", "Auffrischung alle 10 Jahre", "Rappel tous les 10 ans", "Richiamo ogni 10 anni"],
  active_shingles: ["Active shingles: wait until healed", "Aktive Gürtelrose: Abheilung abwarten", "Zona actif : attendre la guérison", "Herpes zoster attivo: attendere la guarigione"],
  immunodeficiency: ["Immunodeficiency", "Immunschwäche", "Déficit immunitaire", "Immunodeficienza"],
  under_65: ["Not indicated under 65", "Unter 65 nicht angezeigt", "Non indiqué avant 65 ans", "Non indicato sotto i 65 anni"],
  complete: ["Series complete", "Serie vollständig", "Schéma complet", "Ciclo completo"],
  after_live_vaccine: ["Interval after the older live vaccine", "Abstand nach früherem Lebendimpfstoff", "Délai après l'ancien vaccin vivant", "Intervallo dopo il precedente vaccino vivo"],
  basic_series_not_documented: ["Basic immunisation not documented", "Grundimmunisierung nicht dokumentiert", "Primovaccination non documentée", "Immunizzazione di base non documentata"],
  booster_from_last_dose: ["Booster interval from the last dose", "Auffrischintervall ab letzter Dosis", "Intervalle de rappel depuis la dernière dose", "Intervallo di richiamo dall'ultima dose"],
  dt_booster_date_imprecise: ["The imprecise last dose date gives a range of possible booster dates; confirm the exact date", "Das ungenaue Datum der letzten Dosis ergibt mögliche Auffrischdaten; genaues Datum bestätigen", "La date imprécise de la dernière dose donne plusieurs dates de rappel possibles ; confirmer la date exacte", "La data imprecisa dell'ultima dose dà più date di richiamo possibili; confermare la data esatta"],
  pertussis_infant_contact: ["Pertussis dose because of contact with a baby", "Pertussis-Dosis wegen Säuglingskontakt", "Dose coqueluche : contact avec un nourrisson", "Dose pertosse per contatto con un neonato"],
  immune_risk: ["Immune-related risk", "Immunbedingtes Risiko", "Risque lié à l'immunité", "Rischio legato all'immunità"],
  age_16_17_with_risk: ["Age 16–17 with a risk", "16–17 Jahre mit Risiko", "16–17 ans avec un risque", "16–17 anni con un rischio"],
  pcv20_21_before_65: ["PCV20/21 given before 65", "PCV20/21 vor 65 erhalten", "PCV20/21 reçu avant 65 ans", "PCV20/21 ricevuto prima dei 65 anni"],
  pcv20_21_done: ["PCV20/21 already given", "PCV20/21 bereits erhalten", "PCV20/21 déjà reçu", "PCV20/21 già ricevuto"],
  no_previous_dose: ["No previous dose", "Keine frühere Dosis", "Aucune dose antérieure", "Nessuna dose precedente"],
  after_pcv15: ["After an earlier PCV15", "Nach früherem PCV15", "Après un PCV15", "Dopo un PCV15"],
  after_pcv13: ["After an earlier PCV13", "Nach früherem PCV13", "Après un PCV13", "Dopo un PCV13"],
  after_ppv23: ["After PPV23 only", "Nach alleinigem PPV23", "Après PPV23 seul", "Dopo solo PPV23"],
  mixed_pneumococcal_history: ["Mixed PCV and PPV23 history: confirm the interval with the pharmacist", "Gemischte PCV- und PPV23-Impfgeschichte: Intervall in der Apotheke bestätigen", "Historique mixte PCV et PPV23 : confirmer l'intervalle avec le pharmacien", "Storico misto PCV e PPV23: confermare l'intervallo con il farmacista"],
  medical_risk: ["Medical risk", "Medizinisches Risiko", "Risque médical", "Rischio medico"],
  travel_or_occupational: ["Travel or occupational reason", "Reise oder Beruf", "Voyage ou profession", "Viaggio o lavoro"],
  age_20_plus: ["Not routine from 20", "Ab 20 keine Routine", "Pas de routine dès 20 ans", "Non di routine dai 20 anni"],
  adolescent_catch_up: ["Adolescent catch-up", "Nachholimpfung Jugendliche", "Rattrapage adolescent", "Recupero adolescenti"],
  menb_dose_2: ["Second MenB dose", "Zweite MenB-Dosis", "Deuxième dose MenB", "Seconda dose MenB"],
  single_dose_done: ["Single dose already given", "Einmaldosis bereits erhalten", "Dose unique déjà reçue", "Dose unica già ricevuta"],
  age_75: ["Recommended from 75", "Ab 75 empfohlen", "Recommandé dès 75 ans", "Raccomandato dai 75 anni"],
  under_18: ["Not indicated under 18", "Unter 18 nicht angezeigt", "Non indiqué avant 18 ans", "Non indicato sotto i 18 anni"],
  table_3_risk: ["Risk condition from Table 3", "Risiko gemäss Tabelle 3", "Risque selon le tableau 3", "Rischio secondo la tabella 3"],
  no_risk: ["No listed risk", "Kein aufgeführtes Risiko", "Aucun risque listé", "Nessun rischio elencato"],
  pregnancy_32_36: ["Recommended in pregnancy, weeks 32+0–36+0 (birth Oct–Mar)", "In der Schwangerschaft empfohlen, SSW 32+0–36+0 (Geburt Okt.–März)", "Recommandé pendant la grossesse, semaines 32+0–36+0 (naissance oct.–mars)", "Raccomandato in gravidanza, settimane 32+0–36+0 (parto ott.–mar.)"],
  not_listed: ["Not on the cantonal list", "Nicht auf der Kantonsliste", "Absent de la liste cantonale", "Non nella lista cantonale"],
  below_cantonal_age: ["Below the cantonal minimum age", "Unter dem kantonalen Mindestalter", "Sous l'âge minimal cantonal", "Sotto l'età minima cantonale"],
  follow_up_only: ["Canton allows follow-up doses only", "Kanton erlaubt nur Folgedosen", "Le canton n'autorise que les doses de suite", "Il cantone consente solo dosi successive"],
  sources_disagree: ["Sources disagree for this canton", "Quellen widersprechen sich", "Les sources divergent", "Le fonti discordano"],
  pharmasuisse_only: ["Only pharmaSuisse confirms this canton", "Nur pharmaSuisse als Quelle", "Confirmé par pharmaSuisse seulement", "Confermato solo da pharmaSuisse"],
  G2: ["Pregnancy", "Schwangerschaft", "Grossesse", "Gravidanza"],
  G3: ["Immunodeficiency", "Immunschwäche", "Déficit immunitaire", "Immunodeficienza"],
  G4: ["Autoimmune disease", "Autoimmunerkrankung", "Maladie auto-immune", "Malattia autoimmune"],
  G5a: ["Fever today", "Heute Fieber", "Fièvre aujourd'hui", "Febbre oggi"],
  G5b: ["Severe vaccine allergy", "Schwere Impfallergie", "Allergie vaccinale sévère", "Grave allergia vaccinale"],
  G6a: ["Contact with a case", "Kontakt mit einem Fall", "Contact avec un cas", "Contatto con un caso"],
  G6b: ["Wound today: pharmacist judges it. Serious wound: doctor or emergency. Minor wound and basic series complete: a dose is possible without a doctor's order",
    "Wunde heute: Apotheke beurteilt sie. Schwere Wunde: Arzt oder Notfall. Kleine Wunde und Grundimmunisierung vollständig: Dosis ohne ärztliche Verordnung möglich",
    "Plaie : le pharmacien l'évalue. Plaie grave : médecin ou urgences. Petite plaie et primovaccination complète : dose possible sans ordonnance",
    "Ferita: la valuta il farmacista. Ferita grave: medico o pronto soccorso. Ferita lieve e ciclo di base completo: dose possibile senza prescrizione"],
  Q11_kidney_stage_3: ["Kidney disease stage 3: covered, pharmacist confirms the indication", "Nierenerkrankung Stadium 3: gedeckt, Apotheke bestätigt die Indikation", "Maladie rénale stade 3 : remboursé, le pharmacien confirme l'indication", "Malattia renale stadio 3: coperto, il farmacista conferma l'indicazione"],
  G7: ["No vaccination record", "Kein Impfnachweis", "Aucun carnet", "Nessun libretto"],
  tbe_product_unclear: ["TBE product unclear: use the conservative 9-month interval and confirm", "FSME-Impfstoff unklar: vorsorglich 9 Monate und bestätigen", "Produit FSME non identifié : délai prudent de 9 mois, à confirmer", "Prodotto FSME non identificato: intervallo prudenziale di 9 mesi, da confermare"],
  tbe_booster_date_imprecise: ["The recorded year may put this booster within the 10-year interval; confirm the exact dose date", "Das eingetragene Jahr kann die 10-Jahres-Frist verändern; genaues Impfdosisdatum bestätigen", "L'année indiquée peut modifier le délai de 10 ans ; confirmer la date exacte de la dose", "L'anno indicato può modificare l'intervallo di 10 anni; confermare la data esatta della dose"],
  Q16_copied_or_patient_reported: ["Some doses are copied or patient-reported", "Teils übertragene oder gemeldete Dosen", "Doses recopiées ou déclarées", "Dosi ricopiate o riferite"],
  Q12_rsv_table_3: ["Pharmacist judges the risk table", "Risikotabelle durch Apotheke beurteilen", "Tableau de risque à évaluer", "Tabella di rischio da valutare"],
  pcv20_21_given_before_65: ["PCV20/21 given before 65: check", "PCV20/21 vor 65: prüfen", "PCV20/21 avant 65 ans : vérifier", "PCV20/21 prima dei 65: verificare"],
  Q13_G2: ["Prescription with pregnancy: check the canton", "Rezept bei Schwangerschaft: Kanton prüfen", "Ordonnance et grossesse : vérifier", "Ricetta in gravidanza: verificare"],
  Q13_G3: ["Prescription with immunodeficiency: check", "Rezept bei Immunschwäche: prüfen", "Ordonnance et déficit immunitaire : vérifier", "Ricetta e immunodeficienza: verificare"],
  Q13_G4: ["Prescription with autoimmune disease: check", "Rezept bei Autoimmunerkrankung: prüfen", "Ordonnance et auto-immunité : vérifier", "Ricetta e autoimmunità: verificare"],
  Q4_NE_zoster_age_65: ["Neuchâtel: shingles at exactly age 65 needs pharmacist confirmation", "Neuenburg: Gürtelrose-Impfung genau mit 65 Jahren durch Apotheke bestätigen lassen", "Neuchâtel : confirmer avec le pharmacien la vaccination contre le zona à 65 ans exactement", "Neuchâtel: confermare con il farmacista la vaccinazione contro l'herpes zoster esattamente a 65 anni"],
  Q7_NE_health_scope: ["Neuchâtel: a health risk may fall outside pharmacy vaccination authorization; confirm before proceeding", "Neuenburg: ein Gesundheitsrisiko kann ausserhalb der Impfberechtigung der Apotheke liegen; vorab bestätigen", "Neuchâtel : un risque de santé peut être hors du champ de vaccination en pharmacie ; confirmer avant de procéder", "Neuchâtel: un rischio per la salute può esulare dall'autorizzazione alla vaccinazione in farmacia; confermare prima di procedere"],
  minimum_interval: ["Minimum interval not reached", "Mindestabstand nicht erreicht", "Intervalle minimal non atteint", "Intervallo minimo non raggiunto"],
  prescription: ["Doctor's prescription", "Ärztliches Rezept", "Ordonnance médicale", "Ricetta medica"],
};
const LANG = { en: 0, de: 1, fr: 2, it: 3 };
// a reason can also be the fact key still being asked
const why = (code) => REASONS[code]?.[LANG[window.VV.S.lang] ?? 0] ?? t(code);
const t = (k) => (L10N[window.VV.S.lang] || L10N.en)[k] ?? L10N.en[k] ?? k;

function request() {
  const { S } = window.VV;
  if (!S.person.birth || S.entries.some((e) => e.review === "open")) return null;
  const person = { birth_date: S.person.birth, canton: S.person.canton || S.pharmacyCanton };
  const put = (key, value) => { if (typeof value === "boolean") person[key] = value; };
  put("immunodeficiency", S.safety.immuno);
  put("pregnant", S.safety.pregnant);
  put("basic_dt_needed", S.safety.basic_dt);
  put("case_contact", S.safety.postexp);
  put("wound_today", S.safety.wound);
  put("severe_vaccine_allergy", S.extraSafety?.allergy);
  put("fever_today", S.extraSafety?.acute);
  put("tick_exposure", S.facts.tick_exposure);
  put("care_contact", S.facts.close_contact_risk);
  put("covid_infection", S.facts.covid_infection_6m === false ? false : null);
  const risk = {};
  // "no chronic condition at all" answers every list; "yes" does not say which list.
  if (S.facts.chronic_condition === false) VVX.VACCINES.forEach((v) => (risk[v] = false));
  for (const [key, value] of Object.entries(S.treeFacts || {})) {
    if (key.startsWith("risk.")) risk[key.slice(5)] = value; else person[key] = value;
  }
  person.risk = risk;
  // no rows is not an empty history: until someone says so, the record is still to come
  if (!S.treeFacts?.record && !S.entries.some((e) => e.review !== "excluded")) person.record = "will_bring";
  // intake has one prescription answer: only unambiguous with a single requested vaccine
  if (S.prescription === true && S.requestedVaccines?.length === 1) person.prescription_for = S.requestedVaccines[0];
  const entries = S.entries.filter((e) => e.review !== "excluded").map((e) => ({
    date: e.date || null, antigens: e.antigens || [], product_name: e.product_name || null, raw_text: e.raw_text || null,
    date_precision: e.date_precision || "day", documented: !(e.flags || []).includes("undocumented"),
  }));
  return { ref_date: S.person.ref, entries, person };
}

const current = () => { const body = request(); return body && answer?.key === JSON.stringify(body) ? answer : null; };

async function assess() {
  const body = request(); if (!body) return;
  const key = JSON.stringify(body);
  if (wanted === key) return;
  if (answer?.key === key && !answer.error) { recordIfPending(answer.data); return apply(); }
  wanted = key;
  try {
    const response = await fetch("/api/decision", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, cache: "no-store" });
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    if (wanted !== key) return;
    answer = { key, data };
    recordIfPending(data);
  } catch {
    if (wanted !== key) return;
    answer = { key, error: true };
  }
  wanted = null;
  apply();
  window.VV.render();
}

function recordIfPending(data) {
  const S = window.VV.S;
  if (!S.analyticsPending || S.demoFlow || !data?.results?.length) return;
  S.analyticsPending = false;
  fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ canton: data.canton, mode: "counter", results: data.results.map((r) => ({
      vaccine: r.vaccine, outcome: r.outcome, reason: (r.reason || "").toLowerCase(),
    })) }), cache: "no-store" }).catch(() => {});
}

const STATUS = { due_now: "booster_due", catch_up: "catch_up", due_soon: "up_to_date", up_to_date: "up_to_date", not_indicated: "not_indicated", not_now: "not_indicated", info_missing: "info_missing", refer: "info_missing" };
const result = (v) => current()?.data?.results.find((r) => r.vaccine === v) || null;

function apply() {
  for (const item of window.VV.S.results?.items || []) {
    const r = result(item.vaccine);
    item.status = r ? STATUS[r.layers.medical.status] : "info_missing";
    item.next_due = r?.layers.medical.next_due || null;
    item.follow = []; item.follow_up = []; item.follow_up_text = null;
  }
}

// CONFIRM = every answer is in, one pharmacist check is left (its reason is shown next to the verdict):
// grouped like GO, never as "Needs information". Only ASK (and no answer) is missing data.
const verdictOf = (r) => r.outcome === "DOCTOR" ? "refer" : ["GO", "CONFIRM"].includes(r.outcome) ? (r.action_due ? (r.layers.medical.status === "catch_up" ? "catch" : "due") : "ok") : r.outcome === "NOT_NOW" ? "none" : "missing";
// what-if: the same request with one detail changed, answered by the same engine
let hypo = null; // { key, results } — results null while loading or after an error
function hypothetical(change) {
  const body = request(); if (!body) return null;
  if (change.canton) body.person.canton = change.canton;
  if (change.immuno != null) body.person.immunodeficiency = change.immuno;
  if (change.ageDelta) {
    const [y, rest] = [Number(body.person.birth_date.slice(0, 4)), body.person.birth_date.slice(4)];
    body.person.birth_date = `${y - change.ageDelta}${rest === "-02-29" ? "-02-28" : rest}`;
  }
  const key = JSON.stringify(body);
  if (hypo?.key !== key) {
    const mine = (hypo = { key, results: null, error: false });
    const timeout = typeof AbortSignal !== "undefined" && AbortSignal.timeout
      ? { signal: AbortSignal.timeout(12000) }
      : {};
    fetch("/api/decision", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, cache: "no-store", ...timeout })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.status))))
      .then((data) => { if (hypo === mine) { mine.results = data.results; window.VV.render(); } })
      .catch(() => { if (hypo === mine) { mine.error = true; window.VV.render(); } });
  }
  if (hypo.error) return { error: true };
  return hypo.results && hypo.results.map((r) => ({ v: r.vaccine, verdict: verdictOf(r) }));
}
function retryHypothetical(change) { if (hypo?.error) hypo = null; return hypothetical(change); }
VVX.demoLayers = demoLayers; // quick question only: canton permission from the team's table
VVX.layers = (v, ctx) => {
  const base = demoLayers(v, ctx);
  const r = result(v);
  if (!r) return { ...base, safety: { k: "ask", rules: [] }, med: "info_missing", canton: { ...base.canton, k: "unknown" }, okp: { ...base.okp, k: "unknown" }, verdict: current()?.data?.out_of_scope ? "refer" : "missing", tree: null };
  const { gates, medical, canton, insurance } = r.layers;
  const safety = gates.some((g) => g.outcome === "DOCTOR") ? "refer" : gates.some((g) => g.outcome !== "CONFIRM") ? "ask" : "ok";
  const cantonK = ["not_listed", "below_cantonal_age"].includes(canton.reason) ? "not_allowed" : canton.status === "follow_up_only" ? "follow_up" : canton.reason === "sources_disagree" ? "conflict_refer" : "allowed";
  const verdict = verdictOf(r);
  return { ...base, safety: { k: safety, rules: [] }, med: STATUS[medical.status],
    canton: { ...base.canton, k: cantonK, note: [canton.products ? `${canton.products.join(", ")} ${t("only")}` : null, canton.note].filter(Boolean).join(", ") || null },
    okp: { ...base.okp, k: { okp: "covered", self_pay: "self", doctor_order: "cond" }[insurance.cover] || "unknown" },
    verdict, tree: r };
};

// all eight, for patient view, handoff texts and assistant: same source as the results table
const all = () => {
  const { S, ageOn } = window.VV;
  const ctx = { canton: S.person.canton || S.pharmacyCanton, age: ageOn(S.person.birth, S.person.ref), safety: { ...S.safety } };
  return VVX.VACCINES.map((v) => VVX.layers(v, ctx));
};
const ruleOf = (id) => window.TEAM.rules.find((r) => r.id === id);
const WORDS = {
  en: { labels: ["Show calculation", "Dose in booklet", "No dose in booklet", "Reference date", "Age", "Rule", "Next dose", "Reason", "Result", "Time since last dose", "Insurance layer", "No interval can be calculated without a confirmed dose", "Not calculated", "Canton"], cover: { okp: "OKP covered (no deductible, 10% co-payment)", self_pay: "Self-paid", doctor_order: "Doctor's order required", none: "No chargeable dose", unknown: "Unknown" }, canton: { allowed: "Allowed", follow_up: "Follow-up only", not_allowed: "Not allowed", conflict_refer: "Refer: sources conflict", unknown: "Unknown" } },
  de: { labels: ["Berechnung zeigen", "Dosis im Ausweis", "Keine Dosis im Ausweis", "Stichtag", "Alter", "Regel", "Nächste Dosis", "Grund", "Ergebnis", "Zeit seit letzter Dosis", "Versicherungsebene", "Ohne bestätigte Dosis kein Intervall berechenbar", "Nicht berechnet", "Kanton"], cover: { okp: "Von der OKP gedeckt (ohne Franchise, 10 % Selbstbehalt)", self_pay: "Selbst zu bezahlen", doctor_order: "Ärztliche Anordnung erforderlich", none: "Keine verrechenbare Dosis", unknown: "Unbekannt" }, canton: { allowed: "Erlaubt", follow_up: "Nur Folgedosen", not_allowed: "Nicht erlaubt", conflict_refer: "Verweisen: Quellenkonflikt", unknown: "Unbekannt" } },
  fr: { labels: ["Afficher le calcul", "Dose dans le carnet", "Aucune dose dans le carnet", "Date de référence", "Âge", "Règle", "Prochaine dose", "Motif", "Résultat", "Temps depuis la dernière dose", "Couverture d'assurance", "Aucun intervalle calculable sans dose confirmée", "Non calculé", "Canton"], cover: { okp: "Pris en charge par l’AOS (sans franchise, quote-part de 10 %)", self_pay: "À la charge du patient", doctor_order: "Prescription médicale requise", none: "Aucune dose facturable", unknown: "Inconnu" }, canton: { allowed: "Autorisé", follow_up: "Doses de suivi uniquement", not_allowed: "Non autorisé", conflict_refer: "Orientation requise : sources divergentes", unknown: "Inconnu" } },
  it: { labels: ["Mostra il calcolo", "Dose nel libretto", "Nessuna dose nel libretto", "Data di riferimento", "Età", "Regola", "Prossima dose", "Motivo", "Risultato", "Tempo dall'ultima dose", "Copertura assicurativa", "Nessun intervallo calcolabile senza una dose confermata", "Non calcolato", "Cantone"], cover: { okp: "Coperto dall’AOMS (senza franchigia, aliquota del 10 %)", self_pay: "A carico del paziente", doctor_order: "Richiesta prescrizione medica", none: "Nessuna dose fatturabile", unknown: "Sconosciuto" }, canton: { allowed: "Consentito", follow_up: "Solo dosi successive", not_allowed: "Non consentito", conflict_refer: "Invio: fonti in conflitto", unknown: "Sconosciuto" } },
};
const DATE_RANGE = {
  en: "range based on an imprecise date",
  de: "Spanne aufgrund eines ungenauen Datums",
  fr: "fourchette fondée sur une date imprécise",
  it: "intervallo basato su una data imprecisa",
};
function possibleDoseDates(dose) {
  const [year, month] = dose.date.split("-").map(Number);
  if (dose.precision === "year") return [`${year}-01-01`, `${year}-12-31`];
  if (dose.precision === "month") {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return [`${prefix}-01`, `${prefix}-${lastDay}`];
  }
  return [dose.date, dose.date];
}
function elapsedMonthsRange(dose, ref) {
  const [earliest, latest] = possibleDoseDates(dose);
  const fromLatest = window.VVX.calcMonthsBetween?.(latest, ref);
  const fromEarliest = window.VVX.calcMonthsBetween?.(earliest, ref);
  return fromLatest == null || fromEarliest == null ? null : [Math.min(fromLatest, fromEarliest), Math.max(fromLatest, fromEarliest)];
}
const PATIENT = {
  CONFIRM: { de: "Die Apotheke prüft das", fr: "La pharmacie va vérifier", it: "La farmacia verificherà", en: "The pharmacist will check" },
  ASK: { de: "Noch einige Fragen", fr: "Encore quelques questions", it: "Ancora alcune domande", en: "A few questions first" },
};

VVX.tree = {
  assess, result, all, why, hypothetical, retryHypothetical,
  loadTrainingCase(fixture) {
    if (!window.VV_TOUR_FRAME) return;
    const key = JSON.stringify(request());
    if (key !== JSON.stringify(fixture.request)) throw new Error("B1 fixture does not match the consultation");
    answer = { key, data: fixture.response };
  },
  rules: (v) => (result(v)?.rules || []).map(ruleOf).filter(Boolean),
  patientStatus: (L, lang) => PATIENT[L.tree?.outcome]?.[lang] || null,
  // outcome and reason in words
  calc(L) {
    const r = L.tree; if (!r) return "";
    const { S, esc, fmtDate, ageOn, ic } = window.VV;
    const w = WORDS[S.lang] || WORDS.en, labels = w.labels;
    const row = (k, v, trustedHtml = false) => `<li><span class="cx-k">${esc(k)}</span><span class="cx-v">${trustedHtml ? v : esc(v)}</span></li>`;
    const next = r.layers.medical.next_due;
    const doses = r.doses_found || [];
    const last = doses[doses.length - 1];
    const elapsedRange = last?.date ? elapsedMonthsRange(last, S.person.ref) : null;
    const ruleRows = VVX.tree.rules(L.v).map((x) => {
      const link = window.VVX.srcLink?.(x.doc, x.page) || "";
      return row(labels[5], `<span class="data">${esc(x.id)}</span>${link}`, true);
    }).join("");
    const cover = r.layers.insurance?.cover;
    const coverText = w.cover[cover] || w.cover.unknown;
    const cantonCode = S.person.canton || S.pharmacyCanton || "–";
    const cantonText = w.canton[L.canton?.k] || w.canton.unknown;
    const monthUnit = S.lang === "en" ? "months" : S.lang === "de" ? "Monate" : S.lang === "fr" ? "mois" : "mesi";
    const elapsedText = !elapsedRange ? labels[11] : elapsedRange[0] === elapsedRange[1]
      ? `${elapsedRange[0]} ${monthUnit}`
      : `${elapsedRange[0]}–${elapsedRange[1]} ${monthUnit} (${DATE_RANGE[S.lang] || DATE_RANGE.en})`;
    return `<details class="cx"><summary class="btn">${ic("calculation", "ic ic-s")}${esc(labels[0])}</summary><ol class="cx-steps">
      ${doses.length ? doses.map((d) => row(labels[1], `${fmtDate(d.date, d.precision)}, ${d.name || ""}`)).join("") : row(labels[1], labels[2])}
      ${row(labels[3], fmtDate(S.person.ref, "day"))}
      ${row(labels[4], String(ageOn(S.person.birth, S.person.ref)))}
      ${ruleRows || row(labels[5], labels[12])}
      ${row(labels[9], elapsedText)}
      ${next ? row(labels[6], fmtDate(next, "day")) : ""}
      ${row(labels[13], `${cantonCode}, ${cantonText}`)}
      ${row(labels[10], coverText)}
      ${row(labels[7], why(r.reason))}
      ${row(labels[8], t(r.outcome === "GO" && !r.action_due ? "OK" : r.outcome))}
    </ol></details>`;
  },
  // assistant: "why" and "patient" answers
  chat(kind, vaccine) {
    if (!["why", "patient"].includes(kind)) return null;
    const { esc, TT } = window.VV;
    const list = all();
    if (kind === "patient") return `<ul>${list.map((L) => `<li>${esc(TT("v", L.v))} – ${esc(VVX.tree.next(L))}</li>`).join("")}</ul>`;
    const L = list.find((x) => x.v === vaccine);
    if (!L) return null;
    return `<p><strong>${esc(TT("v", L.v))}</strong></p><p>${esc(VVX.tree.next(L))}</p><p class="muted">${esc(VVX.tree.rules(L.v).map((x) => x.id).join(", "))}</p>`;
  },
  reset() { answer = null; wanted = null; hypo = null; },
  // insurance layer in words (null until the engine answered for this vaccine)
  coverText(L) {
    const cover = L?.tree?.layers?.insurance?.cover;
    if (!cover) return null;
    const w = WORDS[window.VV.S.lang] || WORDS.en;
    return w.cover[cover] || w.cover.unknown;
  },
  // next-step line for a vaccine
  next(L) {
    if (!L.tree) return t(current()?.error ? "error" : current()?.data?.out_of_scope ? "under16" : wanted ? "loading" : "stale");
    const r = L.tree;
    const text = t(r.outcome === "GO" && !r.action_due ? "OK" : r.outcome);
    return r.outcome === "ASK" ? `${text} (${r.ask.length})` : `${text}, ${why(r.reason)}`;
  },
  // questions the API still needs, shown above the results
  questions(vaccines) {
    const { S, esc, TT } = window.VV;
    const data = current()?.data;
    const results = (data?.results || []).filter((r) => !vaccines || vaccines.includes(r.vaccine));
    // "still needed" = what the engine still asks; facts already answered are listed apart (still editable
    // for a what-if), never under "still needed"
    const asked = [...new Set(results.flatMap((r) => r.ask))];
    const answered = Object.keys(S.treeFacts || {}).filter((k) => !asked.includes(k));
    if (!asked.length && !answered.length) return "";
    const TQ = window.VV_TREE_Q;
    const label = (k) => (TQ?.byFact(k) ? TQ.label(TQ.byFact(k).id, S.lang) : k.startsWith("risk.") ? `${t("risk")} ${TT("v", k.slice(5))}?` : t(k));
    const row = (k) => {
      if (k === "record") return `<li><label>${esc(t("record"))} <select class="input" data-tree-fact="record">${[["", "will_bring"], ["booklet", "seen_empty"], ["none", "no_record"]].map(([val, l]) => `<option value="${val}" ${(S.treeFacts?.record ?? "") === val ? "selected" : ""}>${esc(t(l))}</option>`).join("")}</select></label></li>`;
      if (["pneumococcal_type", "meningococcal_serogroup"].includes(k)) return `<li>${esc(label(k))}</li>`;
      if (k === "kidney_stage") return `<li><label>${esc(label(k))} <select class="input" data-tree-fact="kidney_stage">${[["", t("unknown")], ["none", TQ.label("kidney_none", S.lang)], ["3", TQ.label("kidney_3", S.lang)], ["4", TQ.label("kidney_4", S.lang)]].map(([val, l]) => `<option value="${val}" ${String(S.treeFacts?.kidney_stage ?? "") === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></li>`;
      const value = S.treeFacts?.[k];
      const options = [["", "unknown"], ["true", "yes"], ["false", "no"], ...(/^risk\.(zoster|pneumococcal|rsv)$/.test(k) ? [["immune", "immune"]] : [])];
      return `<li><label>${esc(label(k))} <select class="input" data-tree-fact="${k}">${options.map(([val, l]) => `<option value="${val}" ${String(value ?? "") === val ? "selected" : ""}>${esc(t(l))}</option>`).join("")}</select></label></li>`;
    };
    const given = answered.length ? `<details class="tree-answered"><summary>${esc(t("answered_title"))} (${answered.length})</summary><ul class="q-list">${answered.map(row).join("")}</ul></details>` : "";
    if (!asked.length) return `<section class="card tree-questions is-answered" aria-label="${esc(t("answered_title"))}">${given}</section>`;
    return `<section class="card tree-questions" aria-labelledby="tree-q"><h2 id="tree-q">${esc(t("ask_title"))}</h2><ul class="q-list">${asked.map(row).join("")}</ul>${given}</section>`;
  },
};

document.addEventListener("change", (ev) => {
  const key = ev.target.dataset?.treeFact; if (!key) return;
  const { S } = window.VV;
  S.treeFacts ||= {};
  if (ev.target.value === "") delete S.treeFacts[key];
  else S.treeFacts[key] = ["immune", "booklet", "none", "3", "4"].includes(ev.target.value) ? ev.target.value : ev.target.value === "true";
  const focus = ev.target.closest("#intake-form") ? `#intake-form [data-tree-fact="${key}"]` : null;
  if (focus) window.VVX.invalidateAssessment?.();
  assess().then(() => { window.VV.render(); if (focus) document.querySelector(focus)?.focus(); });
});
})();
