(() => {
  "use strict";
  const { call, labels, esc, status, receipt } = window.VV_KIOSK;
  const content = document.querySelector("#kiosk-content");
  const dialog = document.querySelector("#collection-receipt");
  const kiosk = new URLSearchParams(location.search).get("station") === "B" ? "B" : "A";
  document.querySelector("#kiosk-brand-label").textContent = `Pharmacy check-in · Kiosk ${kiosk}`;
  let ticket;
  let poll;
  let idle;
  let requestKey;

  function registration(focus = false) {
    clearInterval(poll);
    clearTimeout(idle);
    ticket = null;
    requestKey = null;
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">What are you here for?</h1>
      <form id="kiosk-form"><fieldset><legend>Choose the vaccines you want to discuss</legend>
      <div class="kiosk-vaccines">${Object.entries(labels).map(([key, value]) =>
        `<label><input type="checkbox" name="vaccine" value="${key}"><span>${esc(value)}</span></label>`,
      ).join("")}</div></fieldset>
      <p id="kiosk-error" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit">Join the queue</button></form>`;
    if (focus) document.querySelector("#kiosk-heading").focus();
  }

  function showTicket(focus = false) {
    content.innerHTML = `<h1 id="kiosk-heading" tabindex="-1">Your queue number</h1>
      <output class="kiosk-number">${esc(ticket.number)}</output>
      <p role="status" class="collection-status" data-status="${esc(ticket.status)}">${esc(status[ticket.status])}</p>
      <p>Keep this number for the counter. You can clear this screen while you wait.</p>
      <div class="kiosk-actions">${ticket.approved_at ? '<button type="button" class="btn" data-kiosk-receipt>View receipt</button>' : ""}
      <button type="button" class="btn btn-primary" data-kiosk-done>Done</button></div>`;
    if (focus) document.querySelector("#kiosk-heading").focus();
  }

  function armIdle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (dialog.open) dialog.close();
      registration(true);
    }, 45000);
  }

  async function refresh() {
    const token = ticket?.ticket;
    if (!token || document.hidden || dialog.open) return;
    try {
      const updated = await call("ticket", { method: "POST", body: { ticket: token }, signal: AbortSignal.timeout(4000) });
      if (ticket?.ticket === token && updated.status !== ticket.status) {
        ticket = updated;
        showTicket(content.contains(document.activeElement));
      }
    } catch (error) {
      if (error.status === 404 && ticket?.ticket === token) registration(true);
    }
  }

  content.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const vaccines = new FormData(form).getAll("vaccine");
    const message = document.querySelector("#kiosk-error");
    if (!vaccines.length) {
      message.hidden = false;
      message.textContent = "Choose at least one vaccine.";
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      // Use random bytes via Web Crypto so private-LAN HTTP kiosk screens can also check in.
      requestKey ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      ticket = await call("register", { method: "POST", body: { vaccines, registration_key: requestKey, kiosk }, signal: AbortSignal.timeout(8000) });
      showTicket(true);
      armIdle();
      poll = setInterval(() => void refresh(), 4000);
    } catch (error) {
      message.hidden = false;
      message.textContent = error.message || "Unable to check in. Please speak to pharmacy staff.";
      button.disabled = false;
    }
  });

  for (const event of ["pointerdown", "keydown"]) {
    document.addEventListener(event, () => { if (ticket) armIdle(); });
  }
  content.addEventListener("click", (event) => {
    if (event.target.closest("[data-kiosk-done]")) registration(true);
    if (event.target.closest("[data-kiosk-receipt]")) receipt(dialog, ticket);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
  registration();
})();
