// Connects the UI to POST /api/decision (docs/decision-api.md). Python decides; this file only translates.
// An answer is used only while it matches the current inputs, so nothing stale or demo is shown as a result.
(() => {
const VVX = (window.VVX = window.VVX || {});
const demoLayers = VVX.layers;
let answer = null, wanted = null; // answer = { key, data } | { key, error }

const L10N = {
  en: { loading: "Calculating…", error: "Decision service not available. No result.", stale: "Review all booklet rows and enter the birth date to get a result.", under16: "Under 16: outside pharmacy scope.", ask_title: "Facts still needed", yes: "Yes", no: "No", unknown: "Unknown", immune: "Immune-related",
    GO: "Due: can be given here", OK: "Nothing to give now", CONFIRM: "Pharmacist to confirm", DOCTOR: "Refer to a doctor", ASK: "Answer the open questions", NOT_NOW: "Not now",
    pregnant: "Pregnant?", immunodeficiency: "Immunodeficiency or immunosuppressive treatment?", autoimmune: "Autoimmune disease?", fever_today: "Fever today?", severe_vaccine_allergy: "Severe allergy to a vaccine?", case_contact: "Contact with a case of the disease?", wound_today: "Wound today?", tick_exposure: "Lives in or visits a tick risk area?", care_contact: "Contact with at-risk people or babies, or health/care work?", infant_contact_under_6m: "Contact with a baby under 6 months?", travel_or_occupational: "Travel or occupational reason?", active_shingles: "Shingles right now?", covid_infection: "COVID-19 infection in the last 6 months?", risk: "Listed risk condition for", record: "Bring the vaccination record", pneumococcal_type: "Correct the pneumococcal product in the booklet rows", meningococcal_serogroup: "Correct the meningococcal serogroup in the booklet rows" },
  de: { loading: "Wird berechnet…", error: "Entscheidungsdienst nicht erreichbar. Kein Ergebnis.", stale: "Alle Zeilen prüfen und Geburtsdatum erfassen.", under16: "Unter 16: nicht in der Apotheke.", ask_title: "Noch benötigte Angaben", yes: "Ja", no: "Nein", unknown: "Unbekannt", immune: "Immunbedingt",
    GO: "Fällig: hier möglich", OK: "Jetzt nichts zu impfen", CONFIRM: "Durch Apotheker:in bestätigen", DOCTOR: "An Ärztin/Arzt verweisen", ASK: "Offene Fragen beantworten", NOT_NOW: "Jetzt nicht",
    pregnant: "Schwanger?", immunodeficiency: "Immunschwäche oder immunsuppressive Therapie?", autoimmune: "Autoimmunerkrankung?", fever_today: "Heute Fieber?", severe_vaccine_allergy: "Schwere Impfallergie?", case_contact: "Kontakt mit einem Krankheitsfall?", wound_today: "Heute eine Wunde?", tick_exposure: "Wohnt in oder besucht ein Zeckenrisikogebiet?", care_contact: "Kontakt mit Risikopersonen oder Säuglingen, oder Gesundheitsberuf?", infant_contact_under_6m: "Kontakt mit einem Säugling unter 6 Monaten?", travel_or_occupational: "Reise oder beruflicher Grund?", active_shingles: "Aktuell Gürtelrose?", covid_infection: "COVID-19-Infektion in den letzten 6 Monaten?", risk: "Aufgeführte Risikoerkrankung für", record: "Impfausweis mitbringen", pneumococcal_type: "Pneumokokken-Produkt in den Zeilen korrigieren", meningococcal_serogroup: "Meningokokken-Serogruppe in den Zeilen korrigieren" },
  fr: { loading: "Calcul en cours…", error: "Service de décision indisponible. Aucun résultat.", stale: "Vérifiez toutes les lignes et saisissez la date de naissance.", under16: "Moins de 16 ans : hors pharmacie.", ask_title: "Informations manquantes", yes: "Oui", no: "Non", unknown: "Inconnu", immune: "Lié à l'immunité",
    GO: "Dû : possible ici", OK: "Rien à administrer", CONFIRM: "À confirmer par le pharmacien", DOCTOR: "Orienter vers un médecin", ASK: "Répondre aux questions ouvertes", NOT_NOW: "Pas maintenant",
    pregnant: "Enceinte ?", immunodeficiency: "Déficit immunitaire ou traitement immunosuppresseur ?", autoimmune: "Maladie auto-immune ?", fever_today: "Fièvre aujourd'hui ?", severe_vaccine_allergy: "Allergie vaccinale sévère ?", case_contact: "Contact avec un cas de la maladie ?", wound_today: "Plaie aujourd'hui ?", tick_exposure: "Vit ou séjourne en zone à risque de tiques ?", care_contact: "Contact avec des personnes à risque ou des bébés, ou métier de santé ?", infant_contact_under_6m: "Contact avec un bébé de moins de 6 mois ?", travel_or_occupational: "Motif de voyage ou professionnel ?", active_shingles: "Zona en cours ?", covid_infection: "Infection COVID-19 dans les 6 derniers mois ?", risk: "Maladie à risque listée pour", record: "Apporter le carnet", pneumococcal_type: "Corriger le produit pneumocoque dans les lignes", meningococcal_serogroup: "Corriger le sérogroupe méningocoque dans les lignes" },
  it: { loading: "Calcolo in corso…", error: "Servizio decisionale non disponibile. Nessun risultato.", stale: "Verificare tutte le righe e inserire la data di nascita.", under16: "Sotto i 16 anni: fuori farmacia.", ask_title: "Informazioni mancanti", yes: "Sì", no: "No", unknown: "Non noto", immune: "Legata all'immunità",
    GO: "Dovuto: possibile qui", OK: "Niente da somministrare", CONFIRM: "Da confermare dal farmacista", DOCTOR: "Inviare dal medico", ASK: "Rispondere alle domande aperte", NOT_NOW: "Non ora",
    pregnant: "Gravidanza?", immunodeficiency: "Immunodeficienza o terapia immunosoppressiva?", autoimmune: "Malattia autoimmune?", fever_today: "Febbre oggi?", severe_vaccine_allergy: "Grave allergia a un vaccino?", case_contact: "Contatto con un caso della malattia?", wound_today: "Ferita oggi?", tick_exposure: "Vive o si reca in zone a rischio zecche?", care_contact: "Contatto con persone a rischio o neonati, o lavoro sanitario?", infant_contact_under_6m: "Contatto con un neonato sotto i 6 mesi?", travel_or_occupational: "Motivo di viaggio o professionale?", active_shingles: "Herpes zoster in corso?", covid_infection: "Infezione COVID-19 negli ultimi 6 mesi?", risk: "Patologia a rischio elencata per", record: "Portare il libretto", pneumococcal_type: "Correggere il prodotto pneumococcico nelle righe", meningococcal_serogroup: "Correggere il sierogruppo meningococcico nelle righe" },
};
const t = (k) => (L10N[window.VV.S.lang] || L10N.en)[k] ?? L10N.en[k] ?? k;

function request() {
  const { S } = window.VV;
  if (!S.person.birth || S.entries.some((e) => e.review === "open")) return null;
  const person = { birth_date: S.person.birth, canton: S.person.canton || S.pharmacyCanton };
  const put = (key, value) => { if (typeof value === "boolean") person[key] = value; };
  put("immunodeficiency", S.safety.immuno);
  put("pregnant", S.safety.pregnant);
  put("case_contact", S.safety.postexp);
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
  if (wanted === key || (answer?.key === key && !answer.error)) return apply();
  wanted = key;
  try {
    const response = await fetch("/api/decision", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, cache: "no-store" });
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    if (wanted !== key) return;
    answer = { key, data };
  } catch {
    if (wanted !== key) return;
    answer = { key, error: true };
  }
  wanted = null;
  apply();
  window.VV.render();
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

VVX.layers = (v, ctx) => {
  const base = demoLayers(v, ctx);
  if (window.VV.S.whatIf) return base; // what-if stays a labelled simulation
  const r = result(v);
  if (!r) return { ...base, safety: { k: "ask", rules: [] }, med: "info_missing", canton: { ...base.canton, k: "unknown" }, okp: { ...base.okp, k: "unknown" }, verdict: current()?.data?.out_of_scope ? "refer" : "missing", tree: null };
  const { gates, medical, canton, insurance } = r.layers;
  const safety = gates.some((g) => g.outcome === "DOCTOR") ? "refer" : gates.some((g) => g.outcome !== "CONFIRM") ? "ask" : "ok";
  const cantonK = ["not_listed", "below_cantonal_age"].includes(canton.reason) ? "not_allowed" : canton.status === "follow_up_only" ? "follow_up" : canton.status === "conflict" ? "conflict_refer" : "allowed";
  const verdict = r.outcome === "DOCTOR" ? "refer" : r.outcome === "GO" ? (r.action_due ? (medical.status === "catch_up" ? "catch" : "due") : "ok") : r.outcome === "NOT_NOW" ? "none" : "missing";
  return { ...base, safety: { k: safety, rules: [] }, med: STATUS[medical.status],
    canton: { ...base.canton, k: cantonK, note: canton.note },
    okp: { ...base.okp, k: { okp: "covered", self_pay: "self", doctor_order: "cond" }[insurance.cover] || "unknown" },
    verdict, tree: r };
};

VVX.tree = {
  assess, result,
  reset() { answer = null; wanted = null; },
  // next-step line for a vaccine
  next(L) {
    if (!L.tree) return t(current()?.error ? "error" : current()?.data?.out_of_scope ? "under16" : wanted ? "loading" : "stale");
    const r = L.tree;
    const text = t(r.outcome === "GO" && !r.action_due ? "OK" : r.outcome);
    return r.outcome === "ASK" ? `${text} (${r.ask.length})` : `${text} · ${r.reason}`;
  },
  // questions the API still needs, shown above the results
  questions() {
    const { S, esc, TT } = window.VV;
    const data = current()?.data;
    const asked = [...new Set([...(data?.results || []).flatMap((r) => r.ask), ...Object.keys(S.treeFacts || {})])];
    if (!asked.length) return "";
    const label = (k) => (k.startsWith("risk.") ? `${t("risk")} ${TT("v", k.slice(5))}?` : t(k));
    const row = (k) => {
      if (["record", "pneumococcal_type", "meningococcal_serogroup"].includes(k)) return `<li>${esc(label(k))}</li>`;
      const value = S.treeFacts?.[k];
      const options = [["", "unknown"], ["true", "yes"], ["false", "no"], ...(/^risk\.(zoster|pneumococcal|rsv)$/.test(k) ? [["immune", "immune"]] : [])];
      return `<li><label>${esc(label(k))} <select class="input" data-tree-fact="${k}">${options.map(([val, l]) => `<option value="${val}" ${String(value ?? "") === val ? "selected" : ""}>${esc(t(l))}</option>`).join("")}</select></label></li>`;
    };
    return `<section class="card" aria-labelledby="tree-q"><h2 id="tree-q">${esc(t("ask_title"))}</h2><ul class="q-list">${asked.map(row).join("")}</ul></section>`;
  },
};

document.addEventListener("change", (ev) => {
  const key = ev.target.dataset?.treeFact; if (!key) return;
  const { S } = window.VV;
  S.treeFacts ||= {};
  if (ev.target.value === "") delete S.treeFacts[key];
  else S.treeFacts[key] = ev.target.value === "immune" ? "immune" : ev.target.value === "true";
  assess().then(() => window.VV.render());
});
})();
