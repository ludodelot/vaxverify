(() => {
  "use strict";
  const ANALYSIS_W = 320;
  const SCAN_MS = 125;

  function dataUrlToBlob(url) {
    const [head, body] = url.split(",");
    const mime = (head.match(/:(.*?);/) || [])[1] || "image/jpeg";
    const raw = atob(body);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function mount({ dialog, text, esc, canOpen, filename, accept, closeLabel, focusAfter, maxPages = () => 4 }) {
    let session;
    const scan = () => window.VVScan;
    const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());

    function stopScan(current) {
      clearInterval(current.scanTimer);
      current.scanTimer = null;
      current.prevGray = null;
    }

    function clear(current) {
      clearTimeout(current.permissionTimer);
      clearTimeout(current.flashTimer);
      stopScan(current);
      stop(current.stream);
      current.stream = null;
      current.video.srcObject = null;
    }

    function disposePages(current) {
      for (const p of current.pages || []) URL.revokeObjectURL(p.url);
      current.pages = [];
    }

    const close = () => {
      if (!session) return;
      const current = session;
      session = null;
      clear(current);
      disposePages(current);
      dialog.close();
      if (current.trigger.isConnected) current.trigger.focus({ preventScroll: true });
    };

    function unavailable(current) {
      clear(current);
      current.stage.hidden = true;
      current.capture.hidden = true;
      current.message.textContent = text("cameraUnavailable");
    }

    function positionGuide(current) {
      const { video, stage, guide } = current;
      if (!guide || !video.videoWidth || !video.videoHeight) return;
      const g = scan() ? scan().guideRect(video.videoWidth, video.videoHeight) : { x: 0.07, y: 0.1, w: 0.86, h: 0.8 };
      current.guideRect = g;
      if (!stage.clientWidth || !stage.clientHeight) return;
      const scale = Math.min(stage.clientWidth / video.videoWidth, stage.clientHeight / video.videoHeight);
      const dw = video.videoWidth * scale;
      const dh = video.videoHeight * scale;
      const ox = (stage.clientWidth - dw) / 2;
      const oy = (stage.clientHeight - dh) / 2;
      Object.assign(guide.style, {
        left: `${Math.round(ox + g.x * dw)}px`,
        top: `${Math.round(oy + g.y * dh)}px`,
        width: `${Math.round(g.w * dw)}px`,
        height: `${Math.round(g.h * dh)}px`,
      });
    }

    function renderStrip(current) {
      const { strip, done, capture } = current;
      const count = current.pages.length;
      if (strip) {
        strip.hidden = !count;
        strip.innerHTML = current.pages
          .map((p, i) => `<img class="camera-thumb" src="${esc(p.url)}" alt="${esc(text("cameraPage"))} ${i + 1}">`)
          .join("");
      }
      done.hidden = !count;
      done.textContent = count ? `${text("cameraDone")} (${count})` : text("cameraDone");
      const full = count >= current.limit;
      capture.disabled = full || !current.stream || !current.video.videoWidth;
    }

    function flash(current) {
      if (!current.flash) return;
      current.flash.classList.add("is-on");
      clearTimeout(current.flashTimer);
      current.flashTimer = setTimeout(() => current.flash?.classList.remove("is-on"), 60);
    }

    function startScan(current) {
      if (!scan() || current.scanTimer || current.pages.length >= current.limit) return;
      current.detector = scan().createDetector();
      current.scanTimer = setInterval(() => {
        if (session !== current || current.busy || !current.stream) return;
        const { video } = current;
        if (!video.videoWidth || !video.videoHeight) return;
        positionGuide(current);
        const g = current.guideRect || scan().guideRect(video.videoWidth, video.videoHeight);
        const w = ANALYSIS_W;
        const h = Math.max(1, Math.round((ANALYSIS_W * video.videoHeight) / video.videoWidth));
        if (!current.analysisCanvas) current.analysisCanvas = document.createElement("canvas");
        const canvas = current.analysisCanvas;
        canvas.width = w;
        canvas.height = h;
        let gray;
        let detail = null;
        try {
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, w, h);
          gray = scan().toGray(ctx.getImageData(0, 0, w, h).data, w * h);
          const dw = Math.min(240, Math.round(g.w * video.videoWidth));
          const dh = Math.min(180, Math.round(g.h * video.videoHeight));
          if (dw > 16 && dh > 16) {
            if (!current.detailCanvas) current.detailCanvas = document.createElement("canvas");
            current.detailCanvas.width = dw;
            current.detailCanvas.height = dh;
            const dctx = current.detailCanvas.getContext("2d", { willReadFrequently: true });
            const sx = Math.round((g.x + g.w / 2) * video.videoWidth - dw / 2);
            const sy = Math.round((g.y + g.h / 2) * video.videoHeight - dh / 2);
            dctx.drawImage(video, sx, sy, dw, dh, 0, 0, dw, dh);
            detail = { gray: scan().toGray(dctx.getImageData(0, 0, dw, dh).data, dw * dh), width: dw, height: dh };
          }
        } catch {
          return;
        }
        const metrics = scan().analyze({ gray, width: w, height: h, guide: g, prev: current.prevGray, detail });
        current.prevGray = gray;
        const decision = current.detector.step(metrics, Date.now());
        if (current.guide) current.guide.dataset.state = decision.state;
        current.message.textContent = text(decision.hint);
        if (decision.capture) void captureFrame(current, { auto: true });
      }, SCAN_MS);
    }

    async function cleanOnServer(blob) {
      if (typeof fetch !== "function" || typeof FormData !== "function") return { ok: true, blob };
      const body = new FormData();
      body.append("image", blob, "frame.jpg");
      try {
        const resp = await fetch("/api/booklet/scan", { method: "POST", body });
        if (!resp.ok) return { ok: true, blob };
        const data = await resp.json();
        if (!data.ok) return { ok: false, reason: data.reason };
        return { ok: true, blob: dataUrlToBlob(data.image) };
      } catch {
        return { ok: true, blob };
      }
    }

    async function captureFrame(current, { auto = false } = {}) {
      const { video, capture, message } = current;
      if (current.busy || !current.stream || !video.videoWidth || !video.videoHeight) return;
      if (current.pages.length >= current.limit) return;
      current.busy = true;
      capture.disabled = true;
      if (auto && current.guide) current.guide.dataset.state = "capture";
      message.textContent = text("scanCapturing");

      const g = current.guideRect || (scan() ? scan().guideRect(video.videoWidth, video.videoHeight) : { x: 0, y: 0, w: 1, h: 1 });
      const sx = Math.round(g.x * video.videoWidth);
      const sy = Math.round(g.y * video.videoHeight);
      const sw = Math.max(1, Math.round(g.w * video.videoWidth));
      const sh = Math.max(1, Math.round(g.h * video.videoHeight));
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 2400 / Math.max(sw, sh));
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);

      let blob;
      try {
        canvas.getContext("2d").drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      } catch {
        blob = null;
      }
      if (session !== current) return;
      if (!blob) {
        current.busy = false;
        unavailable(current);
        return;
      }

      const cleaned = await cleanOnServer(blob);
      if (session !== current) return;
      current.busy = false;

      if (!cleaned.ok) {
        const key = { dark: "scanDark", glare: "scanGlare", blurry: "scanBlurry" }[cleaned.reason] || "scanBlurry";
        if (current.guide) current.guide.dataset.state = "search";
        message.textContent = text(key);
        current.detector?.rejected(Date.now(), key);
        capture.disabled = false;
        return;
      }

      const finalBlob = cleaned.blob || blob;
      const index = current.pages.length;
      const file = new File([finalBlob], filename(index), { type: "image/jpeg" });
      const url = URL.createObjectURL(file);
      current.pages.push({ file, url });
      flash(current);
      renderStrip(current);
      current.detector?.captured(Date.now());
      if (current.pages.length >= current.limit) {
        stopScan(current);
        if (current.guide) current.guide.dataset.state = "wait";
        message.textContent = text("scanMaxPages");
        current.done.focus();
      } else {
        if (current.guide) current.guide.dataset.state = "wait";
        message.textContent = text("scanAdded");
      }
    }

    async function start(current) {
      const { video, stage, capture, message } = current;
      clear(current);
      stage.hidden = false;
      capture.disabled = true;
      capture.hidden = false;
      renderStrip(current);
      message.textContent = text("cameraStarting");
      const attempt = Symbol();
      current.attempt = attempt;
      current.permissionTimer = setTimeout(() => {
        if (session !== current || current.attempt !== attempt) return;
        current.attempt = null;
        unavailable(current);
      }, 10000);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        if (session !== current || current.attempt !== attempt) {
          stop(stream);
          return;
        }
        current.stream = stream;
        stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => {
          if (session === current && current.stream === stream) unavailable(current);
        }, { once: true }));
        video.srcObject = stream;
        await video.play();
        if (session !== current || current.stream !== stream) return;
        const ready = () => {
          if (session !== current || current.stream !== stream || !video.videoWidth) return;
          capture.disabled = current.pages.length >= current.limit;
          positionGuide(current);
          message.textContent = text("cameraFrame");
          startScan(current);
        };
        if (video.videoWidth) ready();
        else video.addEventListener("loadeddata", ready, { once: true });
      } catch {
        if (session === current && current.attempt === attempt) unavailable(current);
      } finally {
        if (current.attempt === attempt) clearTimeout(current.permissionTimer);
      }
    }

    async function useFiles(files) {
      if (!files.length) return;
      const current = session;
      if (!current) return;
      const selected = Array.from(files).slice(0, current.limit);
      if (!selected.length) {
        current.message.textContent = text("scanMaxPages");
        return;
      }
      close();
      await accept(selected);
      focusAfter?.();
    }

    function open(trigger) {
      if (session || !canOpen()) return;
      const limit = Math.max(0, Math.min(4, Number(maxPages()) || 0));
      dialog.innerHTML = `<div class="sheet-in camera-sheet">
        <h2 id="booklet-camera-heading">${esc(text("camera"))}</h2>
        <p class="camera-message" role="status"></p>
        <div class="camera-stage">
          <video class="camera-view" autoplay playsinline muted aria-label="${esc(text("cameraPage"))}"></video>
          <div class="camera-guide" data-state="search" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="camera-flash" aria-hidden="true"></div>
        </div>
        <div class="camera-strip" hidden></div>
        <div class="sheet-actions">
          <button class="btn" type="button" data-camera-close autofocus>${esc(closeLabel())}</button>
          <label class="btn camera-file">${esc(text("cameraFile"))}<input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" capture="environment"></label>
          <button class="btn" type="button" data-camera-capture disabled>${esc(text("cameraCapture"))}</button>
          <button class="btn btn-primary" type="button" data-camera-done hidden>${esc(text("cameraDone"))}</button>
        </div>
      </div>`;
      session = {
        trigger,
        limit,
        pages: [],
        stage: dialog.querySelector(".camera-stage"),
        video: dialog.querySelector("video"),
        guide: dialog.querySelector(".camera-guide"),
        flash: dialog.querySelector(".camera-flash"),
        strip: dialog.querySelector(".camera-strip"),
        message: dialog.querySelector(".camera-message"),
        capture: dialog.querySelector("[data-camera-capture]"),
        done: dialog.querySelector("[data-camera-done]"),
        fileChoice: dialog.querySelector(".camera-file"),
      };
      dialog.showModal();
      if (!limit) {
        session.stage.hidden = true;
        session.capture.hidden = true;
        session.fileChoice.hidden = true;
        session.message.textContent = text("scanMaxPages");
      } else {
        void start(session);
      }
    }

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-booklet-camera]");
      if (trigger) open(trigger);
    });
    dialog.addEventListener("click", (event) => {
      if (!session) return;
      if (event.target.closest("[data-camera-close]")) close();
      if (event.target.closest("[data-camera-capture]")) void captureFrame(session, { auto: false });
      if (event.target.closest("[data-camera-done]") && session.pages.length) {
        void useFiles(session.pages.map((p) => p.file));
      }
    });
    dialog.addEventListener("change", (event) => {
      if (event.target.type === "file") void useFiles(Array.from(event.target.files));
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener("close", () => { if (!dialog.open) close(); });
    window.addEventListener("pagehide", close);
    return close;
  }

  const X = window.VVX;
  if (X) X.closeBookletCamera = mount({
    dialog: document.querySelector("#booklet-camera"),
    text: (key) => X.bookletText(key),
    esc: (value) => window.VV.esc(value),
    canOpen: () => window.VV.S.view === "photo" && window.VV.S.phase !== "reading",
    maxPages: () => 4 - window.VV.S.pages.filter((p) => !p.demo).length,
    filename: (offset = 0) => `booklet-${window.VV.S.pages.filter((p) => !p.demo).length + offset + 1}.jpg`,
    accept: (files) => X.addBookletPhotos(files),
    closeLabel: () => window.VV.T("close"),
    focusAfter: () => document.querySelector("[data-scan-booklet], [data-booklet-camera]")?.focus({ preventScroll: true }),
  });
})();
