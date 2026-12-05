(() => {
  "use strict";
  const labels = {
    influenza: "Influenza", covid19: "COVID-19", tbe: "Tick-borne encephalitis",
    zoster: "Shingles", dt: "Diphtheria and tetanus", pneumococcal: "Pneumococcal",
    meningococcal: "Meningococcal", rsv: "RSV",
  };
  const status = {
    waiting: "Waiting for staff review", approved: "Approved for collection",
    collected: "Collected", declined: "Speak to pharmacy staff",
  };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
  const stamp = (value) => new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Zurich",
  }).format(new Date(value));
  const call = async (path, options = {}) => {
    const { body, key, ...rest } = options;
    const response = await fetch("/api/kiosk/" + path, {
      ...rest,
      cache: "no-store",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(key ? { "X-VV-Operator-Key": key } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const error = new Error(typeof data.detail === "string" ? data.detail : "Unable to reach the pharmacy queue.");
      error.status = response.status;
      throw error;
    }
    return response.json();
  };

  function receipt(dialog, ticket, pharmacy = "START Pharmacy", copy) {
    const labelsForReceipt = copy?.vaccines || labels;
    const text = (key, fallback) => esc(copy?.receipt[key] || fallback);
    const lines = [
      [text("registered", "Registered"), ticket.joined_at],
      [text("approved", "Approved by pharmacy staff"), ticket.approved_at],
      [text("collected", "Collected"), ticket.collected_at],
    ].filter(([, value]) => value);
    const qr = window.qrcode(0, "M");
    qr.addData(`START Pharmacy ${ticket.demo ? "sample " : ""}queue number ${ticket.number}`);
    qr.make();
    dialog.innerHTML = `<div class="ticket-paper">
      <header class="ticket-head"><div class="ticket-brand">${esc(pharmacy)}<span class="ticket-date">${esc(ticket.number)}</span></div>
      <h2 id="collection-receipt-heading">${text("title", "Collection receipt")}</h2></header>
      <div class="ticket-body"><p class="collection-status" data-status="${esc(ticket.status)}">${esc((copy?.status || status)[ticket.status])}</p>
      <p class="receipt-kiosk">${esc(copy?.kiosk || "Kiosk")} ${esc(ticket.kiosk)}${ticket.demo ? `, ${esc(copy?.sampleRequest || "Sample request")}` : ""}</p><h3>${text("requested", "Requested items")}</h3><ul class="queue-items">${ticket.vaccines.map((vaccine) => `<li>${esc(labelsForReceipt[vaccine])}</li>`).join("")}</ul>
      <dl class="receipt-times">${lines.map(([label, value]) => `<div><dt>${label}</dt><dd><time datetime="${esc(value)}">${esc(stamp(value))}</time></dd></div>`).join("")}</dl>
      <div class="collection-qr"><div aria-hidden="true">${qr.createSvgTag(3, 9)}</div><span>${text("number", "Queue number")} ${esc(ticket.number)}</span></div>
      <p class="collection-note">${text("note", "Collection record only. Payment and administration are handled at the counter.")}</p></div>
      </div><div class="summary-actions"><button type="button" class="btn" data-print-collection>${text("print", "Print receipt")}</button>
      <form method="dialog"><button class="btn btn-primary">${text("close", "Close")}</button></form></div>`;
    dialog.showModal();
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-print-collection]")) return;
    document.body.classList.add("print-collection");
    try { window.print(); } finally { document.body.classList.remove("print-collection"); }
  });

  window.VV_KIOSK = { labels, status, esc, stamp, call, receipt };
})();
