(() => {
  "use strict";
  function mount({ dialog, text, esc, canOpen, filename, accept, closeLabel, focusAfter }) {
    let session;
    const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());

    function clear(session) {
      clearTimeout(session.permissionTimer);
      stop(session.stream);
      session.stream = null;
      session.video.srcObject = null;
      if (session.previewUrl) URL.revokeObjectURL(session.previewUrl);
      session.previewUrl = null;
      session.photo = null;
    }

    const close = () => {
      if (!session) return;
      const current = session;
      session = null;
      clear(current);
      dialog.close();
      if (current.trigger.isConnected) current.trigger.focus({ preventScroll: true });
    };

    function unavailable(current) {
      clear(current);
      current.video.hidden = true;
      current.capture.hidden = true;
      current.message.textContent = text("cameraUnavailable");
    }

    async function start(current) {
      const { video, capture, message, image, retake, use } = current;
      clear(current);
      video.hidden = false;
      image.hidden = true;
      image.removeAttribute("src");
      capture.disabled = true;
      capture.hidden = false;
      retake.hidden = true;
      use.hidden = true;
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
        capture.disabled = !video.videoWidth;
        message.textContent = text("cameraFrame");
        if (capture.disabled) video.addEventListener("loadeddata", () => {
          if (session === current && current.stream === stream && video.videoWidth) capture.disabled = false;
        }, { once: true });
      } catch {
        if (session === current && current.attempt === attempt) unavailable(current);
      } finally {
        if (current.attempt === attempt) clearTimeout(current.permissionTimer);
      }
    }

    async function captureFrame(current) {
      const { video, image, capture, retake, use, message } = current;
      if (!current.stream || !video.videoWidth || !video.videoHeight) return;
      capture.disabled = true;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 2400 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);

      let blob;
      try {
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      } catch {
        blob = null;
      }
      if (session !== current) return;
      if (!blob) {
        unavailable(current);
        return;
      }

      clear(current);
      current.photo = new File([blob], filename(), { type: "image/jpeg" });
      current.previewUrl = URL.createObjectURL(current.photo);
      image.src = current.previewUrl;
      image.hidden = false;
      video.hidden = true;
      capture.hidden = true;
      retake.hidden = false;
      use.hidden = false;
      message.textContent = "";
      use.focus();
    }

    async function useFiles(files) {
      if (!files.length) return;
      close();
      await accept(files);
      focusAfter?.();
    }

    function open(trigger) {
      if (session || !canOpen()) return;
      dialog.innerHTML = `<div class="sheet-in camera-sheet">
        <h2 id="booklet-camera-heading">${esc(text("camera"))}</h2>
        <p class="camera-message" role="status"></p>
        <video class="camera-view" autoplay playsinline muted aria-label="${esc(text("cameraPage"))}"></video>
        <img class="camera-view" alt="${esc(text("cameraPage"))}" hidden>
        <div class="sheet-actions">
          <button class="btn" type="button" data-camera-close autofocus>${esc(closeLabel())}</button>
          <label class="btn camera-file">${esc(text("cameraFile"))}<input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"></label>
          <button class="btn" type="button" data-camera-retake hidden>${esc(text("cameraRetake"))}</button>
          <button class="btn btn-primary" type="button" data-camera-capture disabled>${esc(text("cameraCapture"))}</button>
          <button class="btn btn-primary" type="button" data-camera-use hidden>${esc(text("cameraUse"))}</button>
        </div>
      </div>`;
      session = {
        trigger, video: dialog.querySelector("video"), image: dialog.querySelector("img"),
        message: dialog.querySelector(".camera-message"), capture: dialog.querySelector("[data-camera-capture]"),
        retake: dialog.querySelector("[data-camera-retake]"), use: dialog.querySelector("[data-camera-use]"),
      };
      dialog.showModal();
      void start(session);
    }

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-booklet-camera]");
      if (trigger) open(trigger);
    });
    dialog.addEventListener("click", (event) => {
      if (!session) return;
      if (event.target.closest("[data-camera-close]")) close();
      if (event.target.closest("[data-camera-capture]")) void captureFrame(session);
      if (event.target.closest("[data-camera-retake]")) void start(session);
      if (event.target.closest("[data-camera-use]") && session.photo) void useFiles([session.photo]);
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

  window.mountBookletCamera = mount;
  const X = window.VVX;
  if (X) X.closeBookletCamera = mount({
    dialog: document.querySelector("#booklet-camera"),
    text: (key) => X.bookletText(key),
    esc: (value) => window.VV.esc(value),
    canOpen: () => window.VV.S.view === "photo" && window.VV.S.phase !== "reading",
    filename: () => `booklet-${window.VV.S.pages.length + 1}.jpg`,
    accept: (files) => X.addBookletPhotos(files),
    closeLabel: () => window.VV.T("close"),
    focusAfter: () => document.querySelector("[data-scan-booklet], [data-booklet-camera]")?.focus({ preventScroll: true }),
  });
})();
