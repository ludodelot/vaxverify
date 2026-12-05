const { readFileSync } = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const assert = require("node:assert/strict");
const { test } = require("node:test");

const script = readFileSync(path.join(__dirname, "../static/vv/features/booklet-camera.js"), "utf8");

function fixture(getUserMedia) {
  const focused = [];
  const files = [];
  function node(selector) {
    return {
      listeners: {},
      hidden: false,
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
    getContext: () => ({ drawImage: () => {} }),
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
  runInNewContext(script, { document, window, File, URL, setTimeout, clearTimeout, navigator: { mediaDevices: { getUserMedia } } });
  return {
    canvas, dialog, select, files, focused,
    open: () => document.listeners.click({ target: select("[data-booklet-camera]") }),
    click: (selector) => dialog.listeners.click({ target: select(selector) }),
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("capture releases the camera, previews a JPEG and adds it only when accepted", async () => {
  let stopped = 0;
  const track = { stop: () => stopped++, addEventListener() {} };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const f = fixture(async (constraints) => {
    assert.equal(constraints.audio, false);
    assert.equal(constraints.video.facingMode.ideal, "environment");
    return stream;
  });
  f.open();
  await flush();
  assert.equal(f.select("video").srcObject, stream);
  f.click("[data-camera-capture]");
  await flush();
  assert.equal(stopped, 1);
  assert.equal(f.canvas.width, 2400);
  assert.equal(f.files.length, 0);
  assert.equal(f.select("img").hidden, false);
  f.click("[data-camera-use]");
  await flush();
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
