// Questions per vaccine, taken from the decision tree (docs/decision-tree.md, data/decision_tree/rules.json,
// app/tree.py). Only the questions the selected vaccines' branches can use are shown, at the counter and on the kiosk.
// Each answer goes to the engine under the fact name app/tree.py reads. The engine decides; this file only asks.
(() => {
  "use strict";
  // fact: engine fact (risk.x goes to person.risk.x). kiosk: answer key sent by the kiosk (app/kiosk.py Question).
  // when(ctx): shown only if the branch can use it. ctx = { age (null = unknown), doses(v) = booklet rows for v, facts = answers so far }.
  // options: default yes/no; "kidney" = none / stage 3 / stage 4+.
  const adultUnder = (max) => ({ age }) => age == null || age < max;
  const QUESTIONS = [
    // Gate 0: once per patient, whatever the vaccine
    { id: "autoimmune", fact: "autoimmune", kiosk: "autoimmune", vaccines: "all", gate: "G4" },
    // dT
    { id: "infant_contact", fact: "infant_contact_under_6m", kiosk: "infant_contact", vaccines: ["dt"], rule: "DT-07" },
    // Influenza: from 65 age is enough
    { id: "risk_influenza", fact: "risk.influenza", kiosk: "risk_influenza", vaccines: ["influenza"], when: adultUnder(65), rule: "FLU-04" },
    { id: "care_contact", fact: "care_contact", kiosk: "care_contact", vaccines: ["influenza"], when: (c) => adultUnder(65)(c) && c.facts["risk.influenza"] !== true, rule: "FLU-06" },
    // COVID-19
    { id: "risk_covid19", fact: "risk.covid19", kiosk: "risk_covid19", vaccines: ["covid19"], when: adultUnder(65), rule: "COV-03" },
    { id: "covid_infection", fact: "covid_infection", kiosk: "covid_infection", vaccines: ["covid19"], rule: "COV-02" },
    // TBE: exposure only matters before the first dose
    { id: "tick_exposure", fact: "tick_exposure", kiosk: "tick_exposure", vaccines: ["tbe"], when: ({ doses }) => !doses("tbe"), rule: "TBE-01" },
    // Shingles
    { id: "active_shingles", fact: "active_shingles", kiosk: "active_shingles", vaccines: ["zoster"], when: ({ age }) => age == null || age >= 65, rule: "HZ-03" },
    // Pneumococcal: 18-64 need a risk; kidney stage per team ruling Q11
    { id: "risk_pneumococcal", fact: "risk.pneumococcal", kiosk: "risk_pneumococcal", vaccines: ["pneumococcal"], when: adultUnder(65), rule: "PN-04" },
    { id: "kidney_stage", fact: "kidney_stage", vaccines: ["pneumococcal"], options: "kidney", when: ({ age, facts }) => (age == null || (age >= 18 && age < 65)) && facts["risk.pneumococcal"] !== true, rule: "Q11" },
    // Meningococcal
    { id: "risk_meningococcal", fact: "risk.meningococcal", kiosk: "risk_meningococcal", vaccines: ["meningococcal"], rule: "MEN-03" },
    { id: "travel", fact: "travel_or_occupational", kiosk: "travel", vaccines: ["meningococcal"], when: ({ age }) => age == null || age >= 20, rule: "MEN-03" },
    // RSV: from 75 age is enough
    { id: "risk_rsv", fact: "risk.rsv", kiosk: "risk_rsv", vaccines: ["rsv"], when: ({ age }) => age == null || (age >= 18 && age < 75), rule: "RSV-01" },
  ];

  const L = {
    en: {
      autoimmune: "Autoimmune disease (e.g. rheumatoid arthritis, Crohn’s, MS)?",
      infant_contact: "Regular contact with a baby under 6 months?",
      risk_influenza: "Chronic illness, living in a care home, or gave birth in the last 4 weeks?",
      care_contact: "Close contact with at-risk people or babies, or works in health or care?",
      risk_covid19: "Chronic illness on the federal risk list, or trisomy 21?",
      covid_infection: "Confirmed COVID-19 infection in the last 6 months?",
      tick_exposure: "Lives in or visits a tick risk area (all of Switzerland except Ticino)?",
      active_shingles: "Shingles right now?",
      risk_pneumococcal: "Risk condition for pneumococcal disease (e.g. chronic heart, lung or liver disease, diabetes)?",
      kidney_stage: "Chronic kidney disease?",
      risk_meningococcal: "Medical risk for meningococcal disease (e.g. no spleen, complement deficiency)?",
      travel: "Travel or work reason (e.g. lab work)?",
      risk_rsv: "High-risk condition on the RSV list (e.g. severe heart or lung disease)?",
      kidney_none: "No", kidney_3: "Stage 3 (GFR under 60)", kidney_4: "Stage 4 or 5 (GFR under 30)",
    },
    de: {
      autoimmune: "Autoimmunerkrankung (z. B. rheumatoide Arthritis, Morbus Crohn, MS)?",
      infant_contact: "Regelmässiger Kontakt mit einem Säugling unter 6 Monaten?",
      risk_influenza: "Chronische Krankheit, wohnt im Pflegeheim oder Geburt in den letzten 4 Wochen?",
      care_contact: "Enger Kontakt mit Risikopersonen oder Säuglingen, oder Arbeit im Gesundheits-/Pflegebereich?",
      risk_covid19: "Chronische Krankheit auf der Risikoliste des Bundes oder Trisomie 21?",
      covid_infection: "Bestätigte COVID-19-Infektion in den letzten 6 Monaten?",
      tick_exposure: "Wohnt in oder besucht ein Zeckenrisikogebiet (ganze Schweiz ausser Tessin)?",
      active_shingles: "Aktuell Gürtelrose?",
      risk_pneumococcal: "Risikoerkrankung für Pneumokokken (z. B. chronische Herz-, Lungen- oder Lebererkrankung, Diabetes)?",
      kidney_stage: "Chronische Nierenerkrankung?",
      risk_meningococcal: "Medizinisches Risiko für Meningokokken (z. B. keine Milz, Komplementdefekt)?",
      travel: "Reise- oder Berufsgrund (z. B. Laborarbeit)?",
      risk_rsv: "Hochrisiko-Erkrankung auf der RSV-Liste (z. B. schwere Herz- oder Lungenerkrankung)?",
      kidney_none: "Nein", kidney_3: "Stadium 3 (GFR unter 60)", kidney_4: "Stadium 4 oder 5 (GFR unter 30)",
    },
    fr: {
      autoimmune: "Maladie auto-immune (p. ex. polyarthrite rhumatoïde, Crohn, SEP) ?",
      infant_contact: "Contact régulier avec un bébé de moins de 6 mois ?",
      risk_influenza: "Maladie chronique, vit en EMS ou a accouché il y a moins de 4 semaines ?",
      care_contact: "Contact étroit avec des personnes à risque ou des bébés, ou travail dans la santé ou les soins ?",
      risk_covid19: "Maladie chronique de la liste fédérale des risques, ou trisomie 21 ?",
      covid_infection: "Infection COVID-19 confirmée au cours des 6 derniers mois ?",
      tick_exposure: "Vit ou séjourne en zone à risque de tiques (toute la Suisse sauf le Tessin) ?",
      active_shingles: "Zona en ce moment ?",
      risk_pneumococcal: "Maladie à risque pour les pneumocoques (p. ex. maladie chronique du cœur, des poumons ou du foie, diabète) ?",
      kidney_stage: "Maladie rénale chronique ?",
      risk_meningococcal: "Risque médical pour les méningocoques (p. ex. pas de rate, déficit en complément) ?",
      travel: "Motif de voyage ou professionnel (p. ex. laboratoire) ?",
      risk_rsv: "Maladie à haut risque de la liste VRS (p. ex. maladie grave du cœur ou des poumons) ?",
      kidney_none: "Non", kidney_3: "Stade 3 (DFG inférieur à 60)", kidney_4: "Stade 4 ou 5 (DFG inférieur à 30)",
    },
    it: {
      autoimmune: "Malattia autoimmune (ad es. artrite reumatoide, Crohn, SM)?",
      infant_contact: "Contatto regolare con un neonato sotto i 6 mesi?",
      risk_influenza: "Malattia cronica, vive in casa di cura o ha partorito nelle ultime 4 settimane?",
      care_contact: "Contatto stretto con persone a rischio o neonati, o lavora in ambito sanitario o di cura?",
      risk_covid19: "Malattia cronica nella lista federale dei rischi, o trisomia 21?",
      covid_infection: "Infezione COVID-19 confermata negli ultimi 6 mesi?",
      tick_exposure: "Vive o si reca in una zona a rischio zecche (tutta la Svizzera tranne il Ticino)?",
      active_shingles: "Herpes zoster in corso?",
      risk_pneumococcal: "Malattia a rischio per gli pneumococchi (ad es. malattia cronica di cuore, polmoni o fegato, diabete)?",
      kidney_stage: "Malattia renale cronica?",
      risk_meningococcal: "Rischio medico per i meningococchi (ad es. senza milza, deficit del complemento)?",
      travel: "Motivo di viaggio o di lavoro (ad es. laboratorio)?",
      risk_rsv: "Malattia ad alto rischio nella lista RSV (ad es. grave malattia cardiaca o polmonare)?",
      kidney_none: "No", kidney_3: "Stadio 3 (VFG sotto 60)", kidney_4: "Stadio 4 o 5 (VFG sotto 30)",
    },
  };
  const label = (id, lang) => (L[lang] || L.en)[id] ?? L.en[id] ?? id;

  // The questions for these vaccines, in tree order. ctx: { age, doses(v) }.
  function forVaccines(vaccines, ctx = {}) {
    const c = { age: ctx.age ?? null, doses: ctx.doses || (() => false), facts: ctx.facts || {} };
    return QUESTIONS.filter((q) => (q.vaccines === "all" ? vaccines.length > 0 : q.vaccines.some((v) => vaccines.includes(v)))
      && (!q.when || q.when(c)));
  }
  // engine fact name for a key the engine may still ask ("risk.rsv", "kidney_stage", ...)
  const byFact = (fact) => QUESTIONS.find((q) => q.fact === fact);
  const byKiosk = (key) => QUESTIONS.find((q) => q.kiosk === key);

  window.VV_TREE_Q = { QUESTIONS, forVaccines, label, byFact, byKiosk };
})();
