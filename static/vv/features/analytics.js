(() => {
  "use strict";
  const X = window.VVX;
  const storageKey = "vaxverify.pharmacy.v1";
  const fields = [
    "name",
    "address",
    "city",
    "postal",
    "email",
    "phone",
    "hours",
  ];
  let saved = {
    profile: { name: "START Pharma", address: "Musterstrasse 1", postal: "8001", city: "Zürich", phone: "044 000 00 00", hours: "Mo–Fr 08:00–18:30, Sa 08:00–16:00" },
    totals: {},
    plans: {},
  };
  try {
    const previous = JSON.parse(localStorage.getItem(storageKey));
    if (previous?.profile && previous.totals && previous.plans)
      saved = previous;
  } catch {
    /* The dashboard remains usable for this visit. */
  }
  const V = () => window.VV;
  const dateNow = new Date();
  const currentMonth =
    dateNow.getFullYear() +
    "-" +
    String(dateNow.getMonth() + 1).padStart(2, "0");
  const currentYear = Number(currentMonth.slice(0, 4));
  const abbr = (month, locale, style = "short") =>
    new Intl.DateTimeFormat(locale, {
      month: style,
      timeZone: "UTC",
    }).format(new Date(month + "-01T00:00:00Z"));
  const view = {
    year: currentYear,
    vaccine: "",
    month: currentMonth,
    planVaccine: "influenza",
    demo: false,
  };
  let live = "";
  let doseMonth = currentMonth;
  let doseVaccine = "influenza";
  const e = (x) => V().esc(x);
  const ic = (x) => V().ic(x, "ic ic-s");
  const label = (v) => V().TT("v", v);
  const vaccineOptions = (vaccine, all = false) =>
    (all ? '<option value="">All vaccines</option>' : "") +
    X.VACCINES.map(
      (v) =>
        `<option value="${v}" ${v === vaccine ? "selected" : ""}>${e(label(v))}</option>`,
    ).join("");
  const monthOf = (year, index) =>
    `${year}-${String(index + 1).padStart(2, "0")}`;
  const yearMonths = (year) =>
    Array.from({ length: 12 }, (_, i) => monthOf(year, i));
  const isMonth = (month) =>
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month >= "1900-01";
  const count = (n) =>
    Number.isInteger(n) && n >= 0 && n <= 100000 ? n : null;

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
      return "Saved on this browser.";
    } catch {
      return "Saved for this visit. Browser storage is unavailable.";
    }
  }

  function monthTotal(totals, month, vaccine) {
    const row = totals[month] || {};
    const numbers = vaccine ? [row[vaccine]] : Object.values(row);
    const known = numbers.filter((n) => count(n) !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  }

  function priorMonth(month, offset) {
    const [year, part] = month.split("-").map(Number);
    const date = new Date(Date.UTC(year, part - 1 - offset, 1));
    return monthOf(date.getUTCFullYear(), date.getUTCMonth());
  }

  function demandPlan(totals, month, vaccine, plan = {}) {
    const seasonal = monthTotal(totals, priorMonth(month, 12), vaccine);
    const recent = [1, 2, 3]
      .map((offset) => monthTotal(totals, priorMonth(month, offset), vaccine))
      .filter((n) => n !== null);
    const average = recent.length
      ? recent.reduce((a, b) => a + b, 0) / recent.length
      : null;
    const baseline =
      seasonal === null
        ? average
        : average === null
          ? seasonal
          : (seasonal + average) / 2;
    const expected = baseline === null ? null : Math.ceil(baseline);
    const planned = count(plan.followUps);
    const stock = count(plan.stock);
    const target =
      expected === null ? planned : Math.max(expected, planned ?? 0);
    return {
      seasonal,
      average,
      recentCount: recent.length,
      expected,
      planned,
      stock,
      target,
      gap:
        target === null || stock === null ? null : Math.max(0, target - stock),
    };
  }

  X.demandPlan = demandPlan;

  function demonstration() {
    const totals = {};
    for (const year of [currentYear - 1, currentYear]) {
      for (const [i, month] of yearMonths(year).entries()) {
        if (month > currentMonth) continue;
        totals[month] = {
          influenza:
            [27, 19, 12, 7, 5, 3, 4, 6, 21, 64, 82, 52][i] +
            (year === currentYear ? 5 : 0),
          covid19: [17, 14, 9, 7, 5, 4, 2, 3, 8, 16, 23, 18][i],
          tbe: [9, 11, 16, 25, 36, 34, 26, 21, 16, 11, 8, 8][i],
          dt: [11, 8, 9, 13, 10, 12, 8, 12, 11, 10, 12, 9][i],
        };
      }
    }
    return {
      totals,
      plans: { [currentMonth]: { influenza: { followUps: 26, stock: 35 } } },
    };
  }

  const show = (n) =>
    n === null
      ? "—"
      : new Intl.NumberFormat(V().S.lang, { maximumFractionDigits: 1 }).format(
          n,
        );
  const metric = (name, value, detail, glyph) => `<div class="analytics-metric">
    <div>${ic(glyph)}<span>${e(name)}</span></div><strong>${e(value)}</strong><small>${e(detail)}</small>
  </div>`;

  function activityChart(series, last, months) {
    const max = Math.max(1, ...series, ...last);
    const bars = series
      .map((value, i) => {
        const short = abbr(months[i], V().S.lang);
        return `<div class="chart-month">
        <strong>${e(show(value))}</strong>
        <div class="bar-pair" aria-hidden="true">
          <span class="chart-bar chart-previous ${last[i] === null ? "is-missing" : ""}" style="--bar-size:${((last[i] ?? 0) / max) * 100}%"></span>
          <span class="chart-bar ${value === null ? "is-missing" : ""}" style="--bar-size:${((value ?? 0) / max) * 100}%"></span>
        </div><small>${e(short)}</small>
      </div>`;
      })
      .join("");
    return `<div class="activity-chart" aria-hidden="true">${bars}</div>
      <details class="chart-data"><summary>View monthly data</summary><table><thead><tr><th>Month</th><th>${view.year}</th><th>${view.year - 1}</th></tr></thead><tbody>${months.map((month, i) => `<tr><th scope="row">${e(abbr(month, V().S.lang, "long"))}</th><td>${show(series[i])}</td><td>${show(last[i])}</td></tr>`).join("")}</tbody></table></details>`;
  }

  X.analytics = (root) => {
    const data = view.demo ? demonstration() : saved;
    const months = yearMonths(view.year);
    const series = months.map((month) =>
      monthTotal(data.totals, month, view.vaccine),
    );
    const last = yearMonths(view.year - 1).map((month) =>
      monthTotal(data.totals, month, view.vaccine),
    );
    const known = series.filter((n) => n !== null);
    const total = known.length ? known.reduce((a, b) => a + b, 0) : null;
    const overlap = series
      .map((n, i) => [n, last[i]])
      .filter(([a, b]) => a !== null && b !== null);
    const matchCurrent = overlap.reduce((value, [n]) => value + n, 0);
    const matchLast = overlap.reduce((value, [, n]) => value + n, 0);
    const change =
      overlap.length && matchLast ? (matchCurrent / matchLast - 1) * 100 : null;
    const maximum = known.length ? Math.max(...known) : null;
    const rank = X.VACCINES.map((v) => ({
      v,
      total: months.reduce(
        (sum, month) => sum + (monthTotal(data.totals, month, v) ?? 0),
        0,
      ),
    }))
      .filter((v) => v.total > 0)
      .sort((a, b) => b.total - a.total);
    const base = rank.reduce((a, b) => a + b.total, 0);
    const config = data.plans[view.month]?.[view.planVaccine] || {};
    const plan = demandPlan(data.totals, view.month, view.planVaccine, config);
    const minYear = Math.min(
      currentYear - 2,
      view.year,
      ...Object.keys(data.totals)
        .filter(isMonth)
        .map((month) => Number(month.slice(0, 4))),
    );
    const years = Array.from(
      { length: currentYear - minYear + 1 },
      (_, index) => currentYear - index,
    );
    root.innerHTML = `<div class="page pharmacy-analytics">
      <header class="analytics-header"><div><h1 id="h-analytics">Analytics</h1><p>${e(X.profileName())}</p></div>
        <label class="analytics-demo"><input type="checkbox" data-dashboard="demo" ${view.demo ? "checked" : ""}> Show sample data</label></header>
      <div class="analytics-filters">
        <label>Year<select class="input" data-dashboard="year">${years.map((year) => `<option ${year === view.year ? "selected" : ""}>${year}</option>`).join("")}</select></label>
        <label>Vaccine<select class="input" data-dashboard="vaccine">${vaccineOptions(view.vaccine, true)}</select></label>
        <button type="button" class="btn btn-primary" data-record-doses ${view.demo ? "disabled" : ""}>${ic("add")} Record doses</button>
        <button type="button" class="btn" data-dashboard-export>${ic("sources")} Export CSV</button>
      </div>
      <div class="analytics-metrics">
        ${metric("Doses administered", show(total), `${known.length} of 12 months recorded`, "clinical")}
        ${metric("Average per recorded month", show(total === null ? null : total / known.length), "Doses", "calculation")}
        ${metric("Change vs. last year", change === null ? "—" : `${change > 0 ? "+" : ""}${show(change)}%`, `${overlap.length} matching months`, "compare")}
        ${metric("Peak month", maximum === null ? "—" : abbr(months[series.indexOf(maximum)], V().S.lang, "long"), maximum === null ? "No records" : `${show(maximum)} doses`, "date")}
      </div>
      <div class="analytics-overview">
        <section class="card analytics-card"><h2>Monthly vaccinations</h2><p>Doses administered · ${view.demo ? "Fictional data" : "Pharmacy records"}</p>
        ${known.length || last.some((n) => n !== null) ? `<div class="chart-legend"><span>${view.year}</span><span>${view.year - 1}</span></div>${activityChart(series, last, months)}` : "<p class='analytics-empty'>Add a monthly total to start tracking activity.</p>"}</section>
        <section class="card analytics-card"><h2>Vaccine mix</h2><p>Share of recorded doses in ${view.year} · all vaccines</p>
          ${rank.length ? `<ul class="vaccine-mix">${rank.map(({ v, total }) => `<li><div><span>${e(label(v))}</span><strong>${show(total)} <small>· ${show((total / base) * 100)}%</small></strong></div><meter min="0" max="${base}" value="${total}" aria-label="${e(label(v))}"></meter></li>`).join("")}</ul>` : "<p class='analytics-empty'>No doses recorded for this year.</p>"}</section>
      </div>
      <section class="card analytics-card demand-card" id="demand-planning"><h2>Demand planning</h2>
        <div class="analytics-filters"><label>Planning month<input class="input" type="month" data-dashboard="month" value="${e(view.month)}"></label>
          <label>Vaccine<select class="input" data-dashboard="planVaccine">${vaccineOptions(view.planVaccine)}</select></label></div>
        <div class="analytics-metrics">
          ${metric("Historical estimate", show(plan.expected), "Doses", "calculation")}
          ${metric("Expected follow-ups", show(plan.planned), "Doses confirmed by staff", "person")}
          ${metric("Planning target", show(plan.target), "Doses", "date")}
          ${metric("Stock gap", show(plan.gap), plan.stock === null ? "Enter available stock" : `${show(plan.stock)} doses in stock`, "booklet")}
        </div>
        <p class="planning-method">Last year, same month: ${show(plan.seasonal)} doses. Recent average: ${show(plan.average)} doses across ${plan.recentCount} recorded months. The estimate averages both signals when available. The target uses the higher of the estimate and follow-ups to avoid counting the same demand twice.</p>
        <form class="dashboard-form" id="demand-form">
          <label>Expected follow-ups<input class="input" name="followUps" type="number" min="0" max="100000" value="${e(config.followUps ?? "")}"></label>
          <label>Available stock<input class="input" name="stock" type="number" min="0" max="100000" value="${e(config.stock ?? "")}"></label>
          <button class="btn btn-primary" type="submit" ${view.demo ? "disabled" : ""}>Save plan</button>
        </form>
      </section>
      <section class="card analytics-card"><h2>Record monthly doses</h2>
        <p>Enter the total doses given for a vaccine and month. Saving replaces the previous total. Enter 0 for a confirmed month with no doses.</p>
        <form class="dashboard-form" id="doses-form">
          <label>Month<input class="input" type="month" name="month" value="${doseMonth}" min="1900-01" max="${currentMonth}" required></label>
          <label>Vaccine<select class="input" name="vaccine">${vaccineOptions(doseVaccine)}</select></label>
          <label>Administered doses<input class="input" name="doses" type="number" min="0" max="100000" value="${e(data.totals[doseMonth]?.[doseVaccine] ?? "")}" required></label>
          <button class="btn btn-primary" type="submit" ${view.demo ? "disabled" : ""}>Save total</button>
        </form>
      </section><p class="analytics-message" role="status">${e(live)}</p>
    </div>`;
  };

  const profileLabels = {
    name: "Pharmacy name",
    address: "Street address",
    city: "City",
    postal: "Postal code",
    email: "Email",
    phone: "Phone",
    hours: "Hours",
  };
  X.profileName = () => saved.profile.name || "START Pharma";
  X.savedCanton = () => saved.profile.canton;
  X.profileInfo = () => ({ ...saved.profile });
  X.saveCanton = (canton) => {
    saved.profile.canton = canton;
    persist();
  };
  X.pharmacy = (root) => {
    root.innerHTML = `<div class="page pharmacy-settings">
      <header class="analytics-header"><div><h1 id="h-pharmacy">Pharmacy profile</h1><p>${e(X.profileName())} · ${e(V().S.pharmacyCanton)}</p></div><a class="btn" href="#analytics">Analytics ${ic("next-action")}</a></header>
      <form class="card analytics-card" id="profile-form"><div class="profile-fields"><label>Canton<select class="input" id="pharmacy-canton" name="canton">${V().CANTONS.map((c) => `<option value="${c}" ${V().S.pharmacyCanton === c ? "selected" : ""}>${c} · ${e(V().CANTON_NAMES[c].split(" / ")[0])}</option>`).join("")}</select></label>${fields
        .map(
          (field) =>
            `<label>${profileLabels[field]}<input class="input" name="${field}" type="${field === "email" ? "email" : field === "phone" ? "tel" : "text"}" maxlength="100" value="${e(saved.profile[field] || "")}" ${field === "name" ? "required" : ""}></label>`,
        )
        .join(
          "",
        )}</div><button type="submit" class="btn btn-primary">Save profile</button><p class="analytics-message" role="status">${e(live)}</p></form>
    </div>`;
  };

  document.addEventListener("change", (event) => {
    const input = event.target;
    if (input.form?.id === "doses-form") {
      if (input.name === "month" && isMonth(input.value))
        doseMonth = input.value;
      if (input.name === "vaccine") doseVaccine = input.value;
      if (input.name === "month" || input.name === "vaccine") {
        input.form.elements.doses.value =
          saved.totals[doseMonth]?.[doseVaccine] ?? "";
      }
    }
    const key = input.dataset.dashboard;
    if (!key) return;
    const value = event.target.value;
    if (key === "month" && !isMonth(value)) return;
    view[key] =
      key === "demo"
        ? event.target.checked
        : key === "year"
          ? Number(value)
          : value;
    live = "";
    V().render();
    document.querySelector(`[data-dashboard="${key}"]`)?.focus();
  });

  document.addEventListener("submit", (event) => {
    const { id } = event.target;
    if (!["profile-form", "doses-form", "demand-form"].includes(id)) return;
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.target));
    if (id === "profile-form") {
      if (!raw.name.trim()) return;
      saved.profile = {
        ...saved.profile,
        ...Object.fromEntries(
          fields.map((field) => [field, raw[field].trim()]),
        ),
      };
    } else {
      if (view.demo) return;
      if (id === "doses-form") {
        if (
          !isMonth(raw.month) ||
          raw.month > currentMonth ||
          !X.VACCINES.includes(raw.vaccine) ||
          raw.doses === "" ||
          count(Number(raw.doses)) === null
        )
          return;
        (saved.totals[raw.month] ||= {})[raw.vaccine] = Number(raw.doses);
        view.year = Number(raw.month.slice(0, 4));
      } else {
        (saved.plans[view.month] ||= {})[view.planVaccine] = {
          followUps: raw.followUps === "" ? null : count(Number(raw.followUps)),
          stock: raw.stock === "" ? null : count(Number(raw.stock)),
        };
      }
    }
    live = persist();
    V().render();
    document.getElementById(id)?.querySelector("button[type=submit]")?.focus();
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-profile-settings]")) live = "";
    if (event.target.closest("[data-record-doses]")) {
      document.querySelector("#doses-form [name=month]")?.focus();
      return;
    }
    const planner = event.target.closest("[data-plan-vaccine]");
    if (planner) {
      view.planVaccine = planner.dataset.planVaccine;
      const dueMonth = planner.dataset.planMonth;
      view.month =
        isMonth(dueMonth) && dueMonth >= currentMonth ? dueMonth : currentMonth;
      view.demo = Boolean(V().S.demoFlow);
      V().setView("analytics");
      requestAnimationFrame(() =>
        document
          .getElementById("demand-planning")
          ?.scrollIntoView({ block: "start" }),
      );
    }
    if (!event.target.closest("[data-dashboard-export]")) return;
    const totals = (view.demo ? demonstration() : saved).totals;
    const rows = [
      "month,vaccine,doses",
      ...Object.entries(totals)
        .sort()
        .flatMap(([month, vaccines]) =>
          Object.entries(vaccines)
            .filter(
              ([v, c]) =>
                isMonth(month) &&
                month.startsWith(String(view.year)) &&
                X.VACCINES.includes(v) &&
                (!view.vaccine || v === view.vaccine) &&
                count(c) !== null,
            )
            .map(([v, c]) => `${month},${v},${c}`),
        ),
    ];
    const url = URL.createObjectURL(
      new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `vaxverify-${view.demo ? "sample-" : ""}${view.year}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
