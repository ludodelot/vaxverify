(() => {
  "use strict";
  const X = window.VVX;
  const { call, esc, receipt } = window.VV_KIOSK;
  const queueCopy = () => window.VV_INTAKE_I18N?.[window.VV?.S?.lang]?.queue || window.VV_INTAKE_I18N?.en?.queue || {};
  const t = (key, values = {}) => String(queueCopy()[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const vaccineName = (key) => queueCopy().vaccines?.[key] || key;
  const statusName = (key) => queueCopy().status?.[key] || key;
  const receiptCopy = () => ({ status: queueCopy().status, vaccines: queueCopy().vaccines, kiosk: t("kiosk"), sampleRequest: t("sampleRequest"), receipt: queueCopy().receipt });
  let operatorKey = "";
  let tickets = [];
  let connection = "loading";
  let updateInFlight = false;
  let request = 0;
  let busy = false;
  let accessError = "";
  let snapshot = "";
  let started = false;
  let relativeTimeOffset = 0;
  let demoTickets = null;
  let demoTimers = [];
  let seen = new Map();
  let seenDemo = null;
  const demoArrivals = [
    { kiosk: "A", number: "A-021", vaccines: ["influenza"], status: "waiting" },
    { kiosk: "B", number: "B-014", vaccines: ["tbe", "dt"], status: "approved" },
  ];
  const shownTickets = () => demoTickets ?? tickets;
  const isDemo = () => demoTickets !== null;

  function cancelArrivals() {
    demoTimers.forEach(clearTimeout);
    demoTimers = [];
  }

  function addArrival(arrival) {
    if (!demoTickets || demoTickets.some((ticket) => ticket.number === arrival.number)) return;
    const joined_at = new Date(Date.now() + relativeTimeOffset).toISOString();
    demoTickets.push({
      ...arrival, demo: true, ticket: arrival.number, joined_at,
      approved_at: arrival.status === "approved" ? joined_at : null,
    });
  }

  X.stopQueueDemo = () => {
    cancelArrivals();
    demoTickets = null;
  };
  X.finishQueueArrivals = () => {
    cancelArrivals();
    demoArrivals.forEach(addArrival);
  };
  X.startQueueDemo = () => {
    X.stopQueueDemo();
    demoTickets = [];
    if (window.VV_MOTION?.reduced()) {
      X.finishQueueArrivals();
      return;
    }
    demoTimers = demoArrivals.map((arrival, index) => setTimeout(() => {
      addArrival(arrival);
      render();
    }, 950 + index * 1250));
  };

  const slot = () => document.querySelector("#pharmacy-queue");
  const homeVisible = () => window.VV?.S.view === "photo" && Boolean(slot());
  const delta = (value) => {
    const minutes = Math.max(0, Math.floor((Date.now() + relativeTimeOffset - Date.parse(value)) / 60000));
    if (!minutes) return t("justNow");
    if (minutes < 60) return t("minutesAgo", { n: minutes });
    return t("hoursAgo", { h: Math.floor(minutes / 60), m: minutes % 60 });
  };
  function timeLabels() {
    slot()?.querySelectorAll("[data-queue-time]").forEach((el) => {
      el.textContent = delta(el.dateTime);
    });
  }

  function timeline(ticket) {
    const time = ([label, value]) => `<span>${esc(label)} <time data-queue-time datetime="${esc(value)}">${esc(delta(value))}</time></span>`;
    return [
      [t("registered"), ticket.joined_at],
      ...(ticket.approved_at ? [[t("approved"), ticket.approved_at]] : []),
      ...(ticket.collected_at ? [[t("collected"), ticket.collected_at]] : []),
    ].map(time).join("");
  }

  function row(ticket) {
    const key = esc(ticket.ticket);
    return `<li class="queue-row" data-queue-item="${key}">
      <div class="queue-identity"><span class="queue-person" aria-hidden="true">${window.VV.ic("person", "ic ic-s")}</span><div><span class="queue-code">${esc(ticket.number)} <small>${esc(t("kiosk"))} ${esc(ticket.kiosk)}</small></span><span class="collection-status" data-status="${esc(ticket.status)}">${esc(statusName(ticket.status))}</span></div></div>
      <div class="queue-request"><strong>${ticket.vaccines.map((vaccine) => esc(vaccineName(vaccine))).join(", ")}</strong>
        <div class="queue-times">${timeline(ticket)}
        ${ticket.has_details ? `<span>${esc(t("detailsReady"))}</span>` : ""}</div></div>
      <div class="queue-actions">
        ${ticket.status === "waiting" ? `<button type="button" class="btn" data-queue-review="${key}">${esc(t("review"))}</button>` : ""}
        ${ticket.status === "approved" ? `<button type="button" class="btn btn-primary" data-queue-collect="${key}">${esc(t("markCollected"))}</button>` : ""}
        ${ticket.status === "approved" || ticket.status === "collected" ? `<button type="button" class="btn" data-queue-receipt="${key}">${esc(t("viewReceipt"))}</button>` : ""}
      </div></li>`;
  }

  // Floating queue bubble (top right): count badge, click opens the queue as a popover.
  let bubbleCount = null;
  function bubble(count, ready) {
    const btn = document.querySelector("#queue-bubble");
    if (!btn) return;
    const badge = btn.querySelector("[data-queue-bubble-count]");
    badge.textContent = count == null ? "—" : String(count);
    btn.dataset.count = count == null ? "" : String(count);
    const label = count == null ? t("bubble") : `${t("bubbleCount", { n: count })}${ready ? `, ${t("ready", { n: ready })}` : ""}`;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    if (count != null && bubbleCount != null && count > bubbleCount) {
      btn.classList.remove("is-new"); void btn.offsetWidth; btn.classList.add("is-new");
    }
    bubbleCount = count;
  }
  function setQueueOpen(open) {
    const btn = document.querySelector("#queue-bubble"), panel = slot();
    if (!btn || !panel) return;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) { btn.classList.remove("is-new"); panel.querySelector("#queue-title")?.focus({ preventScroll: true }); }
  }
  X.setQueueOpen = setQueueOpen;
  document.addEventListener("click", (event) => {
    const btn = event.target.closest?.("#queue-bubble");
    if (btn) { setQueueOpen(slot()?.hidden ?? false); return; }
    const panel = slot();
    if (panel && !panel.hidden && !event.target.closest?.(".queue-float") && !event.target.closest?.("dialog")) setQueueOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && slot() && !slot().hidden && !document.querySelector("dialog[open]")) { setQueueOpen(false); document.querySelector("#queue-bubble")?.focus(); }
  });

  function render(force = false) {
    const root = slot();
    if (!root) return;
    const source = shownTickets();
    const mode = isDemo() ? "online" : connection;
    const key = JSON.stringify([mode, isDemo(), accessError, source]);
    if (!force && key === snapshot && root.childElementCount) return;
    if (!force && root.querySelector("#queue-key:focus")) return;
    const expanded = root.querySelector(".queue-history")?.open;
    const active = document.activeElement;
    const focusAttribute = root.contains(active) && [...active.attributes].find(({ name }) => name.startsWith("data-queue-"));
    const focusSelector = focusAttribute ? `[${focusAttribute.name}="${CSS.escape(focusAttribute.value)}"]` : null;
    snapshot = key;
    const waiting = source.filter((ticket) => ticket.status === "waiting");
    const ready = source.filter((ticket) => ticket.status === "approved");
    const closed = source.filter((ticket) => ["collected", "declined"].includes(ticket.status)).slice(-6).reverse();
    const open = [...waiting, ...ready];
    root.innerHTML = `<header class="queue-heading"><div>
        <h2 id="queue-title" tabindex="-1">${esc(t("heading"))} <span class="queue-count">${mode === "online" ? waiting.length : "—"}</span></h2>
        ${ready.length ? `<p>${esc(t("ready", { n: ready.length }))}</p>` : ""}
      </div>${isDemo() ? `<span class="queue-sample">${esc(t("sample"))}</span>` : ""}</header>
      ${mode === "auth" ? `<form id="queue-access"><label for="queue-key">${esc(t("staffKey"))}</label><div>
        <input id="queue-key" class="input" type="password" required autocomplete="off"><button class="btn btn-primary">${esc(t("unlock"))}</button>
      </div>${accessError ? `<p role="alert">${esc(accessError)}</p>` : ""}</form>` : ""}
      ${mode === "denied" ? `<p>${esc(t("denied"))}</p>` : ""}
      ${mode === "offline" ? `<p role="status">${esc(t("offline"))}</p>` : ""}
      ${mode === "loading" ? `<p role="status">${esc(t("connecting"))}</p>` : ""}
      ${mode === "online" ? (open.length ? `<ul class="queue-list">${open.map(row).join("")}</ul>` : `<p>${esc(t("empty"))}</p>`) : ""}
      ${mode === "online" && closed.length ? `<details class="queue-history" ${expanded ? "open" : ""}><summary>${esc(t("history"))}</summary><ul class="queue-list">${closed.map(row).join("")}</ul></details>` : ""}`;
    bubble(mode === "online" ? waiting.length : null, ready.length);
    if (mode === "online") {
      if (seenDemo === isDemo() || isDemo()) {
        let arrivals = 0;
        for (const item of root.querySelectorAll("[data-queue-item]")) {
          const badge = item.querySelector("[data-status]");
          const oldStatus = seen.get(item.dataset.queueItem);
          if (!oldStatus && arrivals < 6) {
            window.VV_MOTION?.enter(item, "queue", arrivals++ * 35);
          } else if (oldStatus && oldStatus !== badge.dataset.status) {
            window.VV_MOTION?.enter(badge, "status");
          }
        }
      }
      seen = new Map(source.map((ticket) => [ticket.ticket, ticket.status]));
      seenDemo = isDemo();
    }
    if (focusSelector) (root.querySelector(focusSelector) || root.querySelector("#queue-title"))?.focus({ preventScroll: true });
    else if (active?.id === "queue-key") (root.querySelector("#queue-key") || root.querySelector("#queue-title"))?.focus({ preventScroll: true });
  }

  async function refresh(force = false) {
    if ((!force && (busy || document.hidden || connection === "auth")) || updateInFlight || !homeVisible()) return;
    const id = ++request;
    busy = true;
    try {
      const data = await call("queue", { key: operatorKey, signal: AbortSignal.timeout(5000) });
      if (id !== request) return;
      accessError = "";
      relativeTimeOffset = Date.parse(data.now) - Date.now();
      tickets = data.tickets;
      connection = "online";
    } catch (error) {
      if (id !== request) return;
      accessError = force && error.status === 401 ? t("rejected") : "";
      connection = error.status === 401 ? "auth" : error.status === 403 ? "denied" : "offline";
    } finally {
      if (id === request) busy = false;
      if (id === request && homeVisible()) {
        render(force);
        timeLabels();
      }
    }
  }

  X.softwareUpdateRequest = (options = {}) => call("software-update", {
    ...options, key: operatorKey, signal: AbortSignal.timeout(12000),
  });

  X.kioskInsights = () => call("insights", { key: operatorKey, signal: AbortSignal.timeout(5000) });

  X.mountQueue = () => {
    render(true);
    if (started || window.VV_TOUR_FRAME) return;
    started = true;
    void refresh();
    setInterval(() => void refresh(), 5000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && connection !== "auth") void refresh();
    });
  };

  function staffDialog(ticket, trigger) {
    const dialog = document.querySelector("#queue-review-dialog");
    const S = window.VV.S;
    const active = S.kioskReference || S.requestedVaccines?.length || S.person.birth || S.photo || S.patientNotes;
    dialog.innerHTML = `<form method="dialog" class="sheet-in">
      <button class="sheet-x" value="cancel" aria-label="${esc(t("close"))}" title="${esc(t("close"))}"><span aria-hidden="true">×</span></button>
      <h2 id="queue-review-heading">${esc(t("request", { n: ticket.number }))}</h2>
      <ul class="queue-items">${ticket.vaccines.map((vaccine) => `<li>${esc(vaccineName(vaccine))}</li>`).join("")}</ul>
      ${ticket.has_details ? `<p>${esc(t("detailsToLoad"))}</p>` : ""}
      ${active ? `<p class="muted">${esc(t("replaceWarning"))}</p>` : ""}
      <p id="queue-review-error" role="alert" hidden></p>
      <div class="sheet-actions">
        <button class="btn btn-primary" type="button" data-queue-load="${esc(ticket.ticket)}" autofocus>${esc(t("openConsultation"))}</button>
      </div></form>`;
    dialog.returnValue = "";
    dialog.showModal();
    dialog.addEventListener("close", () => {
      if (dialog.returnValue === "loaded") return;
      if (trigger.isConnected) trigger.focus();
      else document.querySelector("#queue-title")?.focus({ preventScroll: true });
    }, { once: true });
  }

  // Opening the consultation is the staff review: the ticket leaves "waiting"
  // and shows as ready, so the queue row offers "Mark collected" afterwards.
  async function markTaken(ticket) {
    if (ticket.status !== "waiting" || updateInFlight) return;
    if (ticket.demo) {
      ticket.status = "approved";
      ticket.approved_at = new Date(Date.now() + relativeTimeOffset).toISOString();
      render(true);
      return;
    }
    updateInFlight = true;
    request++;
    busy = false;
    try {
      const changed = await call("queue", {
        method: "PATCH", key: operatorKey, signal: AbortSignal.timeout(5000),
        body: { ticket: ticket.ticket, action: "approve" },
      });
      tickets = tickets.map((item) => item.ticket === changed.ticket ? changed : item);
      render(true);
    } catch (error) {
      X.toast?.(error.message || t("updateError"));
    } finally {
      updateInFlight = false;
      void refresh();
    }
  }

  async function openConsultation(ticket, trigger) {
    const dialog = trigger.closest("dialog");
    const message = dialog.querySelector("#queue-review-error");
    const V = window.VV;
    trigger.disabled = true;
    message.hidden = true;
    try {
      const details = ticket.has_details
        ? await call("intake", { method: "POST", key: operatorKey, signal: AbortSignal.timeout(7000), body: { ticket: ticket.ticket } })
        : null;
      if (!dialog.open || !trigger.isConnected) return;
      dialog.close("loaded");
      void markTaken(ticket);
      V.resetAll();
      const S = V.S;
      S.requestedVaccines = [...ticket.vaccines];
      S.kioskReference = { number: ticket.number, kiosk: ticket.kiosk };
      S.person.birth = details?.birth || "";
      S.kioskBirthYear = details?.birth_year ?? null;
      S.prescription = details?.answers?.prescription ?? null;
      for (const [key, value] of Object.entries(details?.answers || {})) {
        for (const group of [S.safety, S.extraSafety, S.facts]) {
          if (Object.hasOwn(group, key)) group[key] = value;
        }
        // per-vaccine tree questions go to the engine under their fact name
        const q = window.VV_TREE_Q?.byKiosk(key);
        if (q && typeof value === "boolean") (S.treeFacts ||= {})[q.fact] = value;
      }
      V.setView("photo");
      V.announce(t("loaded"));
      document.querySelector("#h-photo")?.focus();
    } catch (error) {
      if (!dialog.open) return;
      if (error.status === 404) {
        ticket.has_details = false;
        message.textContent = t("expired");
      } else {
        message.textContent = error.message || t("loadError");
      }
      message.hidden = false;
    } finally {
      trigger.disabled = false;
    }
  }

  document.addEventListener("submit", async (event) => {
    if (event.target.id !== "queue-access") return;
    event.preventDefault();
    operatorKey = event.target.querySelector("input").value;
    await refresh(true);
  });

  document.addEventListener("click", async (event) => {
    const trigger = event.target.closest("[data-queue-review],[data-queue-load],[data-queue-collect],[data-queue-receipt],[data-queue-change]");
    if (!trigger) return;
    const { queueReview, queueLoad, queueCollect, queueReceipt, queueChange, token } = trigger.dataset;
    const ticket = shownTickets().find((item) => item.ticket === (queueReview || queueLoad || queueCollect || queueReceipt || token));
    if (!ticket) return;
    if (queueReview) return staffDialog(ticket, trigger);
    if (queueLoad) return openConsultation(ticket, trigger);
    if (queueReceipt) return receipt(document.querySelector("#collection-receipt"), ticket, X.profileName(), receiptCopy());
    if (ticket.demo) {
      const at = new Date(Date.now() + relativeTimeOffset).toISOString();
      ticket.status = { approve: "approved", decline: "declined" }[queueChange] || "collected";
      if (ticket.status === "approved") ticket.approved_at = at;
      if (ticket.status === "collected") ticket.collected_at = at;
      trigger.closest("dialog")?.close();
      render(true);
      window.VV.announce(statusName(ticket.status));
      return;
    }
    if (updateInFlight) return;
    updateInFlight = true;
    request++;
    busy = false;
    trigger.disabled = true;
    const dialog = trigger.closest("dialog");
    try {
      const changed = await call("queue", {
        method: "PATCH", key: operatorKey, signal: AbortSignal.timeout(5000),
        body: { ticket: ticket.ticket, action: queueChange || "collect" },
      });
      tickets = tickets.map((item) => item.ticket === changed.ticket ? changed : item);
      dialog?.close();
      render(true);
      window.VV.announce(statusName(changed.status));
    } catch (error) {
      const message = dialog?.querySelector("#queue-review-error");
      if (message) { message.hidden = false; message.textContent = error.message; }
      else X.toast?.(error.message);

    } finally {
      updateInFlight = false;
      trigger.disabled = false;
      void refresh();
    }
  });
})();
