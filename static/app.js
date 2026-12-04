// Everything lives in this page's memory only. "Clear everything" (or closing the tab) wipes it.
const $ = (s) => document.querySelector(s);
let lang = "de", entries = [], sources = null, lastResult = null, imageUrl = null, timer = null;
const facts = { pregnant: null, chronic_condition: null, close_contact_risk: null, tick_exposure: null, covid_infection_6m: null };
const CANTONS = ["AG","AI","AR","BE","BL","BS","FR","GE","GL","GR","JU","LU","NE","NW","OW","SG","SH","SO","SZ","TG","TI","UR","VD","VS","ZG","ZH"];
const T = (k) => I18N[lang][k] ?? I18N.en[k] ?? k;
const fmt = (tpl, p) => (tpl || "").replace(/\{(\w+)\}/g, (_, k) => fmtVal(p[k]));
const fmtVal = (v) => {
  if (v === null || v === undefined) return "–";
  if (Array.isArray(v)) return v.join(", ");
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split("-"); return `${d}.${m}.${y}`; }
  return v;
};
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = T(el.dataset.t)));
  renderFacts(); renderEntries(); if (lastResult) renderResults(lastResult); health();
}

async function health() {
  const h = await fetch("/api/health").then((r) => r.json()).catch(() => null);
  const el = $("#health");
  if (!h) { el.textContent = "?"; return; }
  if (h.mock) { el.textContent = T("demo_on"); el.className = "chip warn"; $("#demo").checked = true; }
  else if (!h.ollama) { el.textContent = T("ollama_off"); el.className = "chip bad"; }
  else if (!h.model_installed) { el.textContent = `${T("model_missing")}: ${h.model}`; el.className = "chip bad"; }
  else { el.textContent = `${T("model_ok")}: ${h.model}`; el.className = "chip ok"; }
}

// ---------- step 1 ----------
$("#file").addEventListener("change", () => {
  const f = $("#file").files[0];
  $("#read").disabled = !f;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = f ? URL.createObjectURL(f) : null;
  $("#preview").src = imageUrl || "";
});

$("#read").addEventListener("click", async () => {
  const f = $("#file").files[0]; if (!f) return;
  const fd = new FormData(); fd.append("file", f);
  $("#error").classList.add("hidden"); $("#progress").classList.remove("hidden");
  const t0 = Date.now(); timer = setInterval(() => ($("#elapsed").textContent = Math.round((Date.now() - t0) / 1000)), 250);
  try {
    const r = await fetch(`/api/extract${$("#demo").checked ? "?mock=true" : ""}`, { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) throw new Error(j.detail || r.statusText);
    entries = j.entries.map((e) => ({ ...e, confirmed: !needsReview(e) }));
    $("#modelmeta").textContent = `${j.model} · ${j.seconds}s${j.unreadable_notes ? " · " + j.unreadable_notes : ""}`;
    showReview();
  } catch (e) {
    $("#error").textContent = e.message; $("#error").classList.remove("hidden");
  } finally { clearInterval(timer); $("#progress").classList.add("hidden"); }
});

$("#manual").addEventListener("click", () => { if (!entries.length) addRow(); showReview(); });
$("#addrow").addEventListener("click", () => addRow());

function addRow() {
  entries.push({ row: entries.length + 1, raw_text: "", product_name: null, antigens: [], date: null, date_text: "",
    date_precision: "day", dose: "", batch: "", confidence: 1, field_confidence: {}, flags: ["vaccine_not_recognised", "date_unreadable"], confirmed: false });
  renderEntries();
}
function showReview() { ["#s2", "#s3"].forEach((s) => $(s).classList.remove("hidden")); renderEntries(); }
const needsReview = (e) => e.flags.length > 0 || e.confidence < 0.75;

// ---------- step 2: review ----------
function confBadge(v) {
  if (v === undefined) return "";
  const c = v >= 0.85 ? "ok" : v >= 0.6 ? "warn" : "bad";
  return `<span class="chip ${c}">${Math.round(v * 100)}%</span>`;
}
function renderEntries() {
  const tb = $("#entries tbody"); if (!tb) return;
  tb.innerHTML = entries.map((e, i) => `
    <tr class="${needsReview(e) && !e.confirmed ? "review-row" : ""}">
      <td><input data-i="${i}" data-k="raw_text" value="${esc(e.raw_text)}"></td>
      <td>${e.antigens.length ? `<b>${esc(e.product_name)}</b><div class="small">${esc(e.antigens.join(", "))}</div>` : `<span class="bad-text">${T("not_recognised")}</span>`}
          <div class="small">${e.flags.map((f) => esc(T("f")[f] || f)).join(" · ")}</div></td>
      <td class="small">${esc(e.date_text)}</td>
      <td><input type="date" data-i="${i}" data-k="date" value="${esc(e.date || "")}"></td>
      <td><input class="short" data-i="${i}" data-k="dose" value="${esc(e.dose)}"></td>
      <td><input class="short" data-i="${i}" data-k="batch" value="${esc(e.batch)}"></td>
      <td>${confBadge(e.field_confidence.vaccine)} ${confBadge(e.field_confidence.date)}</td>
      <td><input type="checkbox" data-i="${i}" data-k="confirmed" ${e.confirmed ? "checked" : ""}></td>
      <td><button class="ghost del" data-del="${i}">✕</button></td>
    </tr>`).join("");
}
$("#entries").addEventListener("change", async (ev) => {
  const el = ev.target, i = +el.dataset.i, k = el.dataset.k; if (k === undefined) return;
  const e = entries[i];
  if (k === "confirmed") e.confirmed = el.checked;
  else if (k === "date") { e.date = el.value || null; e.date_precision = "day"; e.flags = e.flags.filter((f) => !f.startsWith("date_")); if (!e.date) e.flags.push("date_unreadable"); }
  else if (k === "raw_text") {
    e.raw_text = el.value;
    const m = await fetch(`/api/match?q=${encodeURIComponent(el.value)}`).then((r) => r.json());
    e.product_name = m.canonical; e.antigens = m.antigens;
    e.flags = e.flags.filter((f) => !f.startsWith("vaccine_")); if (!m.antigens.length) e.flags.push("vaccine_not_recognised");
  } else e[k] = el.value;
  renderEntries();
});
$("#entries").addEventListener("click", (ev) => {
  const d = ev.target.dataset.del; if (d === undefined) return;
  entries.splice(+d, 1); renderEntries();
});

// ---------- step 3: person ----------
function renderFacts() {
  $("#canton").innerHTML = `<option value="">–</option>` + CANTONS.map((c) => `<option ${$("#canton").value === c ? "selected" : ""}>${c}</option>`).join("");
  $("#facts").innerHTML = Object.keys(facts).map((k) => `
    <div class="fact" id="fact-${k}"><span>${T("q_" + k)}</span>
      ${[["yes", true], ["no", false], ["unknown", null]].map(([lbl, val]) =>
        `<button class="tri ${facts[k] === val ? "on" : ""}" data-f="${k}" data-v="${val}">${T(lbl)}</button>`).join("")}
    </div>`).join("");
}
$("#facts").addEventListener("click", (ev) => {
  const k = ev.target.dataset.f; if (!k) return;
  facts[k] = JSON.parse(ev.target.dataset.v); renderFacts();
});

$("#check").addEventListener("click", async () => {
  const err = $("#checkerr"); err.classList.add("hidden");
  if (entries.some((e) => needsReview(e) && !e.confirmed)) { err.textContent = T("confirm_all_first"); err.classList.remove("hidden"); return; }
  if (!$("#birth").value) { err.textContent = T("birth") + "?"; err.classList.remove("hidden"); return; }
  const body = { entries, person: { birth_date: $("#birth").value, canton: $("#canton").value || null, ...facts }, ref_date: $("#refdate").value || null };
  const r = await fetch("/api/evaluate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) { err.textContent = JSON.stringify(j.detail); err.classList.remove("hidden"); return; }
  lastResult = j; renderResults(j); $("#s4").classList.remove("hidden"); $("#s4").scrollIntoView({ behavior: "smooth" });
});

// ---------- step 4: results ----------
function citationHtml(id) {
  const c = sources.citations[id]; if (!c) return "";
  const d = sources[c.doc];
  const one = (L) => `
    <div class="cite">
      <div class="q">«${esc(c["quote_" + L])}»</div>
      ${c[L + "_is_summary"] ? `<div class="flag">${T("summary_flag")}</div>` : ""}
      <div class="small">${esc(d["title_" + L])} · ${esc(d.publisher)} · ${esc(d["version_" + L])}${c.page ? ` · ${T("page")} ${esc(c.page)}` : ""} ·
        <a href="${esc(d["url_" + L])}" target="_blank" rel="noopener">${L.toUpperCase()} link</a> · ${T("accessed")} ${fmtVal(d.accessed)}</div>
    </div>`;
  // DE and FR originals are always shown together, in the UI language's order.
  const order = lang === "fr" ? ["fr", "de"] : ["de", "fr"];
  return order.map(one).join("") + (c.verified_by_human ? "" : `<div class="flag">${T("unverified")}</div>`);
}
function renderResults(j) {
  const box = $("#results");
  if (j.out_of_scope) { box.innerHTML = `<div class="card info_missing"><b>${T("under16")}</b>${citationHtml("scope_adults")}</div>`; $("#extra").innerHTML = ""; return; }
  box.innerHTML = j.results.map((r, i) => `
    <div class="card ${r.status}">
      <div class="head"><b>${T("v")[r.vaccine]}</b><span class="status ${r.status}">${T("s")[r.status]}</span></div>
      ${r.next_due ? `<div>${T(r.next_due < j.ref_date ? "due_since" : "next_due")}: <b>${fmtVal(r.next_due)}</b></div>` : ""}
      ${r.doses_found.length ? `<div class="small">${r.doses_found.map((d) => `${esc(d.name)} ${fmtVal(d.date)}`).join(" · ")}</div>` : ""}
      ${r.follow_up.length ? `<div class="followup">${T("follow_up")} ${r.follow_up.map((f) => T("q_" + f)).join(" ")}</div>` : ""}
      ${r.notes.map((n) => `<div class="note">${esc((T("notes") || {})[n] || n)}</div>`).join("")}
      <details><summary>${T("show_calc")}</summary><ol>${r.steps.map((s) => `<li>${esc(fmt((T("steps") || {})[s.code] || s.code, s.groups ? { ...s, groups: s.groups.map((g) => T("g")[g] || g) } : s))}</li>`).join("")}</ol></details>
      <details><summary>${T("sources")} (${r.citations.length})</summary>${r.citations.map(citationHtml).join("")}</details>
    </div>`).join("");
  const core = new Set(["influenza", "covid19", "tbe", "zoster_rzv", "zoster_live", "diphtheria", "tetanus", "pertussis", "pcv13", "pcv15", "pcv20", "pcv21", "ppsv23"]);
  const others = entries.filter((e) => e.antigens.length && !e.antigens.some((a) => core.has(a)));
  $("#extra").innerHTML =
    (j.skipped_entries.length ? `<p class="small">${T("skipped")} ${j.skipped_entries.map(esc).join(", ")}</p>` : "") +
    (others.length ? `<p class="small">${T("others")} ${others.map((e) => `${esc(e.product_name)} (${fmtVal(e.date)})`).join(", ")}</p>` : "");
  // highlight unanswered questions in step 3
  document.querySelectorAll(".fact").forEach((f) => f.classList.remove("ask"));
  j.results.flatMap((r) => r.follow_up).forEach((k) => $(`#fact-${k}`)?.classList.add("ask"));
}

$("#clear").addEventListener("click", () => {
  entries = []; lastResult = null; Object.keys(facts).forEach((k) => (facts[k] = null));
  if (imageUrl) URL.revokeObjectURL(imageUrl); imageUrl = null;
  $("#file").value = ""; $("#preview").src = ""; $("#birth").value = ""; $("#canton").value = "";
  ["#s2", "#s3", "#s4"].forEach((s) => $(s).classList.add("hidden")); $("#read").disabled = true; renderFacts();
});
$("#lang").addEventListener("change", (e) => { lang = e.target.value; applyLang(); });

(async () => {
  sources = await fetch("/api/sources").then((r) => r.json());
  $("#refdate").value = new Date().toISOString().slice(0, 10);
  applyLang();
})();
