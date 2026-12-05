const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const { test } = require("node:test");

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function fixture() {
  const listeners = {};
  const requests = [];
  const intervals = [];
  const badge = { textContent: "" };
  const bubble = {
    dataset: {}, classList: { add() {}, remove() {} },
    querySelector: () => badge, setAttribute() {},
  };
  const root = {
    hidden: false, childElementCount: 1, innerHTML: "",
    querySelector: () => null, querySelectorAll: () => [], contains: () => false,
  };
  const dialog = {
    open: false, returnValue: "", listeners: {},
    showModal() { this.open = true; },
    close(value = "") {
      this.open = false;
      this.returnValue = value;
      this.listeners.close?.();
    },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    querySelector: () => ({ hidden: true, textContent: "" }),
  };
  const document = {
    hidden: false,
    activeElement: { attributes: [] },
    addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
    querySelector(selector) {
      return selector === "#pharmacy-queue" ? root
        : selector === "#queue-bubble" ? bubble
          : selector === "#queue-review-dialog" ? dialog : null;
    },
  };
  const window = {
    VV_INTAKE_I18N: { en: { queue: { status: { waiting: "Waiting", approved: "Approved" } } } },
    VV_KIOSK: {
      esc: (value) => String(value ?? ""),
      receipt() {},
      call(path, options = {}) {
        const pending = deferred();
        requests.push({ path, options, ...pending });
        return pending.promise;
      },
    },
    VVX: { toast() {} },
    VV: {
      S: { lang: "en", view: "photo", requestedVaccines: [], entries: [], person: {},
        pharmacyCanton: "ZH", safety: {}, extraSafety: {}, facts: {} },
      ic: () => "", resetAll() {}, setView(view) { this.S.view = view; }, announce() {},
    },
  };
  const context = {
    window, document, console, CSS: { escape: (value) => value },
    AbortSignal, Date, Map, JSON,
    setInterval(callback) { intervals.push(callback); return intervals.length; },
    clearInterval() {}, setTimeout, clearTimeout,
  };
  runInNewContext(
    fs.readFileSync(path.join(__dirname, "../static/vv/features/queue.js"), "utf8"),
    context,
  );
  return { window, listeners, requests, intervals, root, dialog };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const ticket = (status) => ({
  ticket: "ticket-1", number: "A-001", kiosk: "A", vaccines: ["influenza"],
  status, has_details: false, joined_at: "2026-12-05T10:00:00Z",
  approved_at: status === "approved" ? "2026-12-05T10:01:00Z" : null,
});

test("a slow queue refresh cannot overwrite the result of approving a ticket", async () => {
  const f = fixture();
  f.window.VVX.mountQueue();
  assert.equal(f.requests[0].options.method, undefined);
  f.requests[0].resolve({ now: new Date().toISOString(), tickets: [ticket("waiting")] });
  await flush();

  f.intervals[0](); // Poll starts and remains pending with its stale waiting snapshot.
  const review = { dataset: { queueReview: "ticket-1" }, isConnected: true,
    closest: (selector) => selector.includes("data-queue-review") ? review : null,
    focus() {} };
  const reviewEvent = { target: { closest: (selector) => selector.includes("data-queue-review") ? review : null } };
  f.listeners.click.forEach((listener) => listener(reviewEvent));
  assert.equal(f.dialog.open, true);
  const load = { dataset: { queueLoad: "ticket-1" }, isConnected: true,
    closest: (selector) => selector === "dialog" ? f.dialog
      : selector.includes("data-queue-review") ? load : null };
  const loadEvent = { target: { closest: (selector) => selector.includes("data-queue-load") ? load : null } };
  f.listeners.click.forEach((listener) => listener(loadEvent));
  await flush();
  const patch = f.requests.find(({ options }) => options.method === "PATCH");
  assert.ok(patch, "approving the ticket should start a PATCH request");
  patch.resolve(ticket("approved"));
  await flush();
  assert.equal(f.requests[2].path, "queue", "the queue should refresh after the approval completes");
  assert.match(f.root.innerHTML, /data-queue-collect="ticket-1"/);

  f.requests[1].resolve({ now: new Date().toISOString(), tickets: [ticket("waiting")] });
  await flush();
  assert.match(f.root.innerHTML, /data-queue-collect="ticket-1"/);
  assert.doesNotMatch(f.root.innerHTML, /data-queue-review="ticket-1"/);
  f.requests[2].resolve({ now: new Date().toISOString(), tickets: [ticket("approved")] });
  await flush();
  assert.match(f.root.innerHTML, /data-queue-collect="ticket-1"/);
});
