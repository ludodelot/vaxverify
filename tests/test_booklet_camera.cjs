const { readFileSync } = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");

const scanScript = readFileSync(path.join(__dirname, "../static/vv/features/booklet-scan.js"), "utf8");
const camScript = readFileSync(path.join(__dirname, "../static/vv/features/booklet-camera.js"), "utf8");

function fixture(getUserMedia, fetchImpl) {
  const focused = [];
  const files = [];
  function node(selector) {
    return {
      listeners: {},
      hidden: false,
      style: {},
      dataset: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, handler) { this.listeners[name] = handler; },
      querySelector: select,
      removeAttribute(name) { delete this[name]; },
      closest(target) { return target === selector ? this : null; },
      focus() { focused.push(selector); },
      isConnected: true,
    };
  }
  const nodes = new Map();
  function select(selector) {
    if (!nodes.has(selector)) nodes.set(selector, node(selector));
    return nodes.get(selector);
  }
  const dialog = select("#booklet-camera");
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.listeners.close(); };
  const video = select("video");
  Object.assign(video, { videoWidth: 3200, videoHeight: 2400, play: async () => {} });
  const canvas = {
    getContext: () => ({ drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(320 * 240 * 4) }) }),
    toBlob: (callback) => callback(new Blob(["fixture"], { type: "image/jpeg" })),
  };
  const document = {
    ...node("document"),
    createElement: (name) => { assert.equal(name, "canvas"); return canvas; },
  };
  const X = {
    bookletText: (key) => key,
    addBookletPhotos: async (chosen) => { files.push(...chosen); },
  };
  const window = {
    ...node("window"), VVX: X, VV: { T: (x) => x, esc: (x) => x, S: { view: "photo", pages: [] } },
  };
  const ctx = {
    document,
    window,
    File,
    Blob,
    FormData,
    URL: { createObjectURL: () => "blob:page", revokeObjectURL: () => {} },
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    fetch: fetchImpl,
    navigator: { mediaDevices: { getUserMedia } },
  };
  runInNewContext(scanScript, ctx);
  runInNewContext(camScript, ctx);
  return {
    canvas, dialog, select, files, focused,
    open: () => document.listeners.click({ target: select("[data-booklet-camera]") }),
    click: (selector) => dialog.listeners.click({ target: select(selector) }),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 10));

test("manual capture adds a page while keeping stream open until Done", async () => {
  let stopped = 0;
  const track = { stop: () => stopped++, addEventListener() {} };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const f = fixture(async (constraints) => {
    assert.equal(constraints.audio, false);
    assert.equal(constraints.video.facingMode.ideal, "environment");
    return stream;
  }, async () => ({ ok: false }));
  f.open();
  await flush();
  assert.equal(f.select("video").srcObject, stream);
  f.click("[data-camera-capture]");
  await flush();
  assert.equal(stopped, 0);
  assert.equal(f.files.length, 0);
  assert.equal(f.select("[data-camera-done]").hidden, false);
  f.click("[data-camera-done]");
  await flush();
  assert.equal(stopped, 1);
  assert.equal(f.files[0].type, "image/jpeg");
  assert.equal(f.dialog.open, false);
});

test("camera rejection leaves a clear fallback and late permission does not reopen a closed camera", async () => {
  const denied = fixture(async () => { throw new Error("NotAllowedError"); });
  denied.open();
  await flush();
  assert.equal(denied.select(".camera-message").textContent, "cameraUnavailable");
  assert.equal(denied.select("[data-camera-capture]").hidden, true);

  let permission;
  let stopped = 0;
  const pending = fixture(() => new Promise((resolve) => { permission = resolve; }));
  pending.open();
  pending.click("[data-camera-close]");
  permission({ getTracks: () => [{ stop: () => stopped++ }] });
  await flush();
  assert.equal(stopped, 1);
  assert.equal(pending.dialog.open, false);
  assert.equal(pending.files.length, 0);
});
