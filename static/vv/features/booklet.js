// All photo inputs share the same page list and object URL lifecycle.
(() => {
  const X = window.VVX;
  const MAX_BOOKLET_PAGES = 4;
  let pendingScan;
  let pendingUpload = 0;
  let scannerProbe;
  const loopback = () => ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  function showScannerConnection(state) {
    app().S.scannerConnection = state;
    const status = document.querySelector("#booklet-scanner-status");
    if (!status) return;
    status.dataset.state = state;
    status.textContent = X.bookletText(state);
  }

  async function checkScanner() {
    if (scannerProbe) return;
    const probe = new AbortController();
    scannerProbe = probe;
    showScannerConnection("scannerConnecting");
    const timeout = setTimeout(() => probe.abort(), 3500);
    let ready = false;
    try {
      if (loopback()) {
        const response = await fetch("/api/health", { signal: probe.signal, cache: "no-store" });
        if (response.ok) {
          const health = await response.json();
          ready = Boolean(health.java?.up);
        }
      }
    } catch {
      // The browser can still attach a file if the scanner is offline.
    } finally {
      clearTimeout(timeout);
      if (scannerProbe === probe) {
        scannerProbe = null;
        showScannerConnection(ready ? "scannerReady" : "scannerOffline");
      }
    }
  }

  const app = () => window.VV;
  const dispose = (page) => {
    if (page?.file) URL.revokeObjectURL(page.url);
  };

  X.requiresPhotoReview = (entry) =>
    !entry.date ||
    entry.date_precision !== "day" ||
    !entry.antigens?.length ||
    (entry.confidence ?? 0) < 0.85 ||
    Boolean(entry.flags?.length || entry._traps?.length);

  X.selectBookletPage = (index) => {
    const { S } = app();
    const page = S.pages[index];
    if (!page) return;
    S.page = index;
    S.photo = page.url;
    S.photoName = page.name;
    S.ownPhoto = Boolean(page.file);
  };

  function invalidatePages() {
    const { S } = app();
    X.cancelBookletScan();
    S.entries = S.entries.filter((entry) => entry._manual && entry.bookletPage == null);
    S.original = Object.fromEntries(S.entries.map((entry) => [entry.row, S.original[entry.row]]));
    S.sel = -1;
    S.filter = "all";
    S.results = null;
    S.layersNow = null;
    S.demoFlow = false;
    S.notes = null;
    S.model = null;
    S.scanSummary = null;
  }

  X.cancelBookletScan = () => {
    pendingScan?.abort();
    pendingScan = null;
  };
  X.cancelBookletWork = () => {
    pendingUpload++;
    scannerProbe?.abort();
    scannerProbe = null;
    X.cancelBookletScan();
    X.closeBookletCamera?.();
  };

  const isHeic = (file) => /^image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

  // iPhone photos (HEIC/HEIF) -> JPEG before preview and upload: only Safari can draw HEIC, and the
  // Java reader cannot read it at all. Safari converts in the browser; every other browser asks the
  // local server (pillow-heif). Returns null when the photo cannot be decoded.
  async function heicToJpeg(file) {
    const name = file.name.replace(/\.hei[cf]$/i, "") + ".jpg";
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d").drawImage(image, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (blob) return new File([blob], name, { type: "image/jpeg" });
    } catch {
      // not decodable here: let the local server convert it
    } finally {
      URL.revokeObjectURL(url);
    }
    try {
      const body = new FormData();
      body.append("image", file);
      const response = await fetch("/api/image/jpeg", { method: "POST", body });
      if (!response.ok) return null;
      return new File([await response.blob()], name, { type: "image/jpeg" });
    } catch {
      return null;
    }
  }

  async function addPhotos(files, replace = false) {
    const { S, render } = app();
    if (!files.length || S.phase === "reading") return;
    const existingPages = S.pages.filter((page) => !page.demo).length;
    const replacesExisting = replace && S.pages[S.page] && !S.pages[S.page].demo;
    const capacity = Math.max(0, MAX_BOOKLET_PAGES - existingPages + Number(Boolean(replacesExisting)));
    const selected = Array.from(files).slice(0, capacity);
    const truncated = selected.length < files.length;
    if (!selected.length) {
      S.photoMessage = "maxBookletPages";
      render();
      return;
    }
    const upload = ++pendingUpload;
    const supported = /\.(jpe?g|png|webp)$/i;
    const pages = [];
    let rejected = false;
    for (let file of selected) {
      if (isHeic(file) && file.size > 0 && file.size <= 25 * 1024 * 1024) {
        file = (await heicToJpeg(file)) || file;
        if (upload !== pendingUpload) {
          pages.forEach(dispose);
          return;
        }
      }
      if (
        (!/^image\/(jpeg|png|webp)$/.test(file.type) &&
          (file.type || !supported.test(file.name))) ||
        file.size === 0 ||
        file.size > 12 * 1024 * 1024
      ) {
        rejected = true;
        continue;
      }
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
        pages.push({ file, name: file.name, url });
      } catch {
        URL.revokeObjectURL(url);
        rejected = true;
      }
    }
    if (upload !== pendingUpload) {
      pages.forEach(dispose);
      return;
    }
    S.photoMessage = truncated ? "maxBookletPages" : rejected ? "invalidPhoto" : "";
    S.photoDetail = "";
    if (pages.length) {
      const first = S.pages[0]?.demo ? 0 : replace ? S.page : S.pages.length;
      invalidatePages();
      if (S.pages[0]?.demo) S.pages = [];
      if (replace) dispose(S.pages.splice(first, 1)[0]);
      S.pages.splice(first, 0, ...pages);
      X.selectBookletPage(first);
      S.phase = "loaded";
    }
    render();
  }

  X.addBookletPhotos = addPhotos;

  X.removeBookletPage = () => {
    const { S, render } = app();
    X.cancelBookletWork();
    invalidatePages();
    dispose(S.pages.splice(S.page, 1)[0]);
    S.photoMessage = "";
    S.photoDetail = "";
    if (S.pages.length) {
      X.selectBookletPage(Math.min(S.page, S.pages.length - 1));
      S.phase = "loaded";
    } else {
      Object.assign(S, {
        photo: null,
        photoName: "",
        ownPhoto: false,
        phase: "empty",
        page: 0,
      });
    }
    render();
  };

  X.scanBooklet = async () => {
    const { S, render, clone, setView } = app();
    if (pendingScan || !S.pages.length || !S.pages.every((p) => p.file)) return;
    const controller = new AbortController();
    pendingScan = controller;
    const { signal } = controller;
    // the server reads each page (a spread = 2 halves) in its own model call, up to 180 s each:
    // a fixed 200 s for the whole booklet aborted multi-page scans the server was still finishing
    const timeout = setTimeout(() => controller.abort("timeout"), 30000 + S.pages.length * 2 * 180000);
    S.phase = "reading";
    S.photoMessage = "";
    S.photoDetail = "";
    S.scanSummary = null;
    let done = false;
    render();
    try {
      if (!loopback()) {
        throw new Error("scannerUnavailable");
      }
      const health = await fetch("/api/health", { signal }).then((response) =>
        response.json(),
      );
      if (!health.java?.up)
        throw new Error("scannerUnavailable");
      const entries = S.entries.filter((entry) => entry._manual && entry.bookletPage == null);
      const originals = S.original;
      const manualCount = entries.length;
      let nextRow = Math.max(0, ...entries.map((entry) => entry.row)) + 1;
      const notes = [];
      const body = new FormData();
      for (const item of S.pages) body.append("image", item.file);
      const response = await fetch("/api/booklet", {
        method: "POST",
        body,
        signal,
      });
      if (!response.ok) {
        // keep the server's own reason (Java / model / proxy) instead of a bare "could not read"
        const problem = await response.json().catch(() => ({}));
        const error = new Error(
          { 413: "scanTooLarge", 504: "scanTimeout", 503: "scannerUnavailable" }[
            response.status
          ] || "scanFailed",
        );
        error.detail = `HTTP ${response.status}${problem.detail ? `: ${problem.detail}` : ""}`;
        throw error;
      }
      const result = await response.json();
      if (
        !Array.isArray(result.entries) ||
        typeof result.model !== "string" ||
        result.model.startsWith("demo")
      )
        throw Object.assign(new Error("scanFailed"), {
          detail: result.model?.startsWith?.("demo") ? "server runs in demo mode (BOOKLET_MOCK=1)" : "unexpected answer from /api/booklet",
        });
      for (const entry of result.entries) {
        const known = Number.isInteger(entry.page) && entry.page >= 1;
        const flags = Array.isArray(entry.flags) ? entry.flags : [];
        entries.push({
          ...entry,
          flags: known || flags.includes("page_unknown") ? flags : [...flags, "page_unknown"],
          row: nextRow++,
          bookletPage: known ? Math.min(entry.page, S.pages.length) - 1 : 0,
          review: "open",
        });
      }
      if (result.unreadable_notes) notes.push(result.unreadable_notes);
      if (signal.aborted) return;
      if (entries.length === manualCount) throw new Error("scanEmpty");
      S.entries = entries;
      S.original = Object.fromEntries(
        entries.map((entry) => [entry.row, entry._manual ? originals[entry.row] : clone(entry)]),
      );
      S.notes = notes.join(" ");
      S.model = result.model;
      S.seconds = result.seconds;
      const scanned = entries.slice(manualCount);
      S.scanSummary = {
        rows: scanned.length,
        check: scanned.filter(X.requiresPhotoReview).length,
        seconds: result.seconds,
      };
      S.sel = 0;
      S.results = null;
      S.layersNow = null;
      S.phase = "done";
      done = true;
      try {
        app().announce?.(X.scanSummaryText?.() || "");
      } catch (problem) {
        console.warn("scan summary announcement failed:", problem);
      }
    } catch (caught) {
      let error = caught;
      if (signal.aborted && signal.reason !== "timeout") return;
      if (signal.aborted) error = new Error("scanTimeout");
      S.photoMessage = ["scannerUnavailable", "scanEmpty", "scanTooLarge", "scanTimeout"].includes(
        error.message,
      )
        ? error.message
        : "scanFailed";
      S.photoDetail = error.detail || (S.photoMessage === "scanFailed" ? String(error.message || error) : "");
      console.error("booklet scan failed:", S.photoMessage, S.photoDetail, error);
      S.phase = "loaded";
    } finally {
      clearTimeout(timeout);
      if (pendingScan === controller) {
        pendingScan = null;
        // never leave the screen on "Reading booklet...": whatever happened above, this scan
        // ends in "done" (rows read) or "loaded" (with the reason shown)
        if (S.phase === "reading") {
          S.phase = "loaded";
          S.photoMessage ||= "scanFailed";
          S.photoDetail ||= "scan ended without a result";
        }
        try {
          render();
          if (done && S.view === "photo") setView("review");
        } catch (problem) {
          console.error("booklet scan: screen update failed", problem);
          S.view = "photo";
          if (!done) {
            S.photoMessage = "scanFailed";
            S.photoDetail = String(problem?.message || problem);
          }
          try {
            render();
          } catch (again) {
            console.error("booklet scan: render failed again", again);
          }
        }
      }
    }
  };

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-booklet-upload]")) void checkScanner();
  });
  document.addEventListener("change", (event) => {
    const input = event.target;
    if (!input.matches("[data-booklet-file]")) return;
    const files = Array.from(input.files);
    if (files.length && !app().S.scannerConnection) void checkScanner();
    input.value = "";
    void addPhotos(files, input.dataset.bookletFile === "replace");
  });
  document.addEventListener("dragover", (event) => {
    const drop = event.target.closest("#view-photo #drop");
    if (!drop || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    drop.classList.add("is-over");
  });
  document.addEventListener("dragleave", (event) => {
    const drop = event.target.closest("#view-photo #drop");
    if (drop && !drop.contains(event.relatedTarget))
      drop.classList.remove("is-over");
  });
  document.addEventListener("drop", (event) => {
    const drop = event.target.closest("#view-photo #drop");
    if (app().S.view !== "photo" || !event.dataTransfer.files.length) return;
    event.preventDefault();
    if (!drop) return;
    drop.classList.remove("is-over");
    void addPhotos(Array.from(event.dataTransfer.files));
  });
})();
