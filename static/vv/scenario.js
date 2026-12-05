// DEMO SCENARIO – fictional data only. Nothing here is a clinical calculation.
//
// `extract` mirrors the real response of POST /api/extract (app/extract.py → postprocess):
//   {model, seconds, unreadable_notes, entries:[{row, page_ref, raw_text, product_name, antigens[],
//    date, date_text, date_precision, dose, batch, confidence, field_confidence{}, flags[]}]}
// The only prototype-only field is `_sim_region` (row id into BOOKLET_SIM.regions): the current
// backend returns NO image coordinates, so the highlight on the photo is simulated.
//
// `results` is a pre-written demo table shaped like POST /api/evaluate → results[] items
// ({vaccine, status, next_due, steps, citations, follow_up, notes, doses_found}). Statuses and dates
// are illustrative values chosen for the demo, not outputs of app/rules.py.
window.SCENARIO = {
  extract: {
    model: "gemma4:12b",
    seconds: 38.4,
    unreadable_notes: "Row 4 under 'Grippe' illegible (stain).",
    entries: [
      { row: 1, page_ref: "Tetanus · Diphtherie · Pertussis", raw_text: "Boostrix", product_name: "Boostrix", antigens: ["diphtheria", "tetanus", "pertussis"],
        date: "2011-05-12", date_text: "12.05.11", date_precision: "day", dose: null, batch: "AC37B204AA",
        confidence: 0.9, field_confidence: { vaccine: 0.95, date: 0.9, dose: 0.5, batch: 0.8 }, flags: [], _sim_region: 1, _traps: [{ kind: "two_digit_year", y: "2011", other: "1911" }] },
      { row: 2, page_ref: "Grippe / Influenza", raw_text: "Vaxigrip Tetra", product_name: "Vaxigrip Tetra", antigens: ["influenza"],
        date: "2022-10-19", date_text: "19.10.22", date_precision: "day", dose: null, batch: "V4K19-2",
        confidence: 0.92, field_confidence: { vaccine: 0.95, date: 0.92, dose: 0.5, batch: 0.85 }, flags: [], _sim_region: 2, _traps: [{ kind: "exp", d: "06.23" }] },
      { row: 3, page_ref: "Grippe / Influenza", raw_text: "Grippe", product_name: "Grippe", antigens: ["influenza"],
        date: "2023-11-08", date_text: "8.11.23", date_precision: "day", dose: null, batch: null,
        confidence: 0.7, field_confidence: { vaccine: 0.85, date: 0.7, dose: 0.5, batch: 0.3 }, flags: ["low_confidence"], _sim_region: 3 },
      { row: 4, page_ref: "Grippe / Influenza", raw_text: null, product_name: "Grippe", antigens: ["influenza"],
        date: null, date_text: null, date_precision: null, dose: null, batch: null,
        confidence: 0.1, field_confidence: { vaccine: 0.1, date: 0.1, dose: 0.5, batch: 0.3 },
        flags: ["vaccine_from_page_heading", "date_unreadable", "low_confidence"], _sim_region: 4, _traps: [{ kind: "faded" }] },
      { row: 5, page_ref: "FSME", raw_text: "Encepur", product_name: "Encepur", antigens: ["tbe"],
        date: "2019-03-01", date_text: "3/2019", date_precision: "month", dose: null, batch: null,
        confidence: 0.6, field_confidence: { vaccine: 0.88, date: 0.6, dose: 0.5, batch: 0.3 },
        flags: ["date_precision_month", "low_confidence"], _sim_region: 5 },
      { row: 6, page_ref: "FSME", raw_text: "FSME-Immun", product_name: "FSME-Immun", antigens: ["tbe"],
        date: "2019-04-14", date_text: "14.04.19", date_precision: "day", dose: null, batch: "NT8E77B",
        confidence: 0.88, field_confidence: { vaccine: 0.93, date: 0.88, dose: 0.5, batch: 0.8 }, flags: [], _sim_region: 6 },
      { row: 7, page_ref: "Pneumokokken", raw_text: "Pneumokokken", product_name: "Pneumokokken", antigens: ["pcv13"],
        date: "2017-01-01", date_text: "2017", date_precision: "year", dose: null, batch: null,
        confidence: 0.6, field_confidence: { vaccine: 0.8, date: 0.6, dose: 0.5, batch: 0.3 },
        flags: ["date_precision_year", "low_confidence", "undocumented"], _sim_region: 7, _traps: [{ kind: "undocumented" }] },
      { row: 8, page_ref: "Herpes zoster", raw_text: "Shingrix", product_name: "Shingrix", antigens: ["zoster_rzv"],
        date: "2025-02-02", date_text: "02.02.25", date_precision: "day", dose: "1/2", batch: "A9ZX2210",
        confidence: 0.58, field_confidence: { vaccine: 0.94, date: 0.58, dose: 0.7, batch: 0.7 }, flags: ["low_confidence"], _sim_region: 8, _traps: [{ kind: "dose", w: "1/2", a: 1, b: 2 }, { kind: "exp", d: "11.27" }], _written_date: "02.07.25" },
      { row: 9, page_ref: "Covid-19", raw_text: "Comirnaty", product_name: "Comirnaty", antigens: ["covid19"],
        date: "2024-10-21", date_text: "21.10.24", date_precision: "day", dose: null, batch: "HK0291",
        confidence: 0.93, field_confidence: { vaccine: 0.95, date: 0.93, dose: 0.5, batch: 0.8 }, flags: [], _sim_region: 9 },
    ],
  },

  // Tiny local stand-in for GET /api/match (app/vaccines.py). Prototype only.
  dictionary: {
    "boostrix": ["Boostrix", ["diphtheria", "tetanus", "pertussis"]], "vaxigrip tetra": ["Vaxigrip Tetra", ["influenza"]],
    "influvac tetra": ["Influvac Tetra", ["influenza"]], "grippe": ["Grippe", ["influenza"]], "influenza": ["Influenza", ["influenza"]],
    "encepur": ["Encepur", ["tbe"]], "fsme-immun": ["FSME-Immun", ["tbe"]], "fsme": ["FSME", ["tbe"]],
    "pneumokokken": ["Pneumokokken", ["pcv13"]], "prevenar 20": ["Prevenar 20", ["pcv20"]], "pcv20": ["PCV20", ["pcv20"]],
    "shingrix": ["Shingrix", ["zoster_rzv"]], "comirnaty": ["Comirnaty", ["covid19"]], "spikevax": ["Spikevax", ["covid19"]],
    "td-pur": ["Td-pur", ["diphtheria", "tetanus"]], "tetanus": ["Tetanus", ["tetanus"]],
    // Swiss booklet shorthand, so the review picker works even before GET /api/vaccines answers
    "diteper + polio": ["DiTePer + Polio", ["diphtheria", "tetanus", "pertussis", "polio"]],
    "diteper": ["DiTePer", ["diphtheria", "tetanus", "pertussis"]], "dite": ["DiTe", ["diphtheria", "tetanus"]],
    "dt": ["dT", ["diphtheria", "tetanus"]], "dtpa": ["dTpa", ["diphtheria", "tetanus", "pertussis"]],
    "dtpa-ipv": ["dTpa-IPV", ["diphtheria", "tetanus", "pertussis", "polio"]], "polio": ["Polio", ["polio"]], "ipv": ["IPV", ["polio"]],
  },

  // Facts the current backend asks for (PersonIn in app/main.py) and which result each one affects.
  facts: [
    { key: "chronic_condition", affects: ["influenza", "covid19", "zoster", "pneumococcal"] },
    { key: "close_contact_risk", affects: ["influenza"] },
    { key: "tick_exposure", affects: ["tbe"] },
    { key: "covid_infection_6m", affects: ["covid19"] },
  ],

  // Demo result table. `antigens` decides which confirmed entries feed the card (same grouping as rules.py).
  results: [
    { vaccine: "influenza", antigens: ["influenza"], status: "booster_due", next_due: "2026-12-04",
      needs: [], citations: ["flu_groups", "flu_timing"] },
    { vaccine: "covid19", antigens: ["covid19"], status: "booster_due", next_due: "2026-12-04",
      needs: [], follow_up: ["covid_infection_6m"], citations: ["covid_65"] },
    { vaccine: "zoster", antigens: ["zoster_rzv", "zoster_live"], status: "catch_up", next_due: "2026-12-04",
      needs: [], citations: ["zoster_65"] },
    { vaccine: "tbe", antigens: ["tbe"], status: "up_to_date", next_due: "2029-04-14",
      needs: ["tick_exposure"], whenFalse: "not_indicated", citations: ["tbe"] },
    { vaccine: "pneumococcal", antigens: ["pcv13", "pcv15", "pcv20", "pcv21", "ppsv23"], status: "info_missing", next_due: null,
      needs: [], follow_up_text: "pneumo_type", citations: ["pneumo_65", "pneumo_prior"] },
    { vaccine: "dt", antigens: ["diphtheria", "tetanus"], status: "up_to_date", next_due: "2031-05-12",
      needs: [], citations: ["dt_booster"] },
    { vaccine: "meningococcal", antigens: ["meningococcal"], status: "not_indicated", next_due: null, needs: [], citations: [] },
    { vaccine: "rsv", antigens: ["rsv"], status: "info_missing", next_due: null, needs: ["chronic_condition"], citations: [] },
  ],

  // Shaped like app/sources.json citations, with placeholder text only.
  citation: { doc_title: "doc_title", page: null, verified_by_human: false },

  sample: { birth_date: "1957-03-14", canton: "ZH" },
};
