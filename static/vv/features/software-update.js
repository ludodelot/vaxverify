(() => {
  const X = window.VVX;
  let release = { state: "loading" };
  const demoRelease = { state: "available", installed: "1.0 demo", available: "1.1 demo" };
  let demo = demoRelease;
  let checking = false;
  let installing = false;
  let checkedAt = 0;
  let error = "";
  const vv = () => window.VV;
  const inDemo = () => Boolean(vv().S.demoFlow);
  const state = () => inDemo() ? demo : release;

  function render() {
    const { state: mode, installed, available } = state();
    const V = vv();
    const section = document.querySelector("#software-update-settings");
    const notice = document.querySelector("#software-update-notice");
    if (notice) {
      notice.innerHTML = mode === "available" ? `<a class="update-notice" href="#pharmacy">
        ${V.ic("recalculate", "ic ic-s")} <strong>New update available</strong>
        ${inDemo() ? '<small>Demo</small>' : ""}<span aria-hidden="true">→</span></a>` : "";
    }
    if (!section) return;
    const messages = {
      loading: "Checking for updates…",
      unconfigured: "Updates are managed by your system administrator.",
      current: "You’re up to date.",
      available: "New update available",
      installing: "Update requested. Check again after installation.",
      locked: "Unlock the queue to manage software updates.",
      unavailable: "Update status unavailable.",
    };
    section.innerHTML = `<h2>Software update</h2>
      <p role="status">${V.esc(messages[mode])}${inDemo() ? " · Demo" : ""}</p>
      ${installed ? `<p>Installed ${V.esc(installed)}${mode === "available" ? ` · Available ${V.esc(available)}` : ""}</p>` : ""}
      ${error ? `<p role="alert">${V.esc(error)}</p>` : ""}
      <div class="summary-actions">
        ${mode === "available" ? `<button class="btn btn-primary" data-install-update ${installing ? "disabled" : ""}>${inDemo() ? "Try update" : "Install update"}</button>` : ""}
        ${!inDemo() ? `<button class="btn" data-check-update ${checking ? "disabled" : ""}>Check for updates</button>` : ""}
      </div>`;
  }

  async function check(force = false) {
    if (checking || installing || inDemo() || (!force && (document.hidden || Date.now() - checkedAt < 60000))) return;
    checking = true;
    if (force) error = "";
    try {
      release = await X.softwareUpdateRequest();
    } catch (problem) {
      release = { state: [401, 403].includes(problem.status) ? "locked" : "unavailable" };
    } finally {
      checking = false;
      checkedAt = Date.now();
      render();
      if (force) document.querySelector("[data-check-update]")?.focus();
    }
  }

  X.resetUpdateDemo = () => { demo = demoRelease; };

  X.mountUpdates = () => {
    render();
    if (!window.VV_TOUR_FRAME) void check();
  };

  document.addEventListener("click", async (event) => {
    if (event.target.closest("[data-check-update]")) {
      void check(true);
      return;
    }
    const button = event.target.closest("[data-install-update]");
    if (!button || installing || state().state !== "available") return;
    if (inDemo()) {
      demo = { state: "current", installed: demo.available };
      render();
      return;
    }
    const S = vv().S;
    if (S.kioskReference || S.person.birth || S.photo || S.requestedVaccines?.length || S.patientNotes) {
      error = "Finish the current consultation before updating.";
      render();
      return;
    }
    installing = true;
    button.disabled = true;
    error = "";
    try {
      release = await X.softwareUpdateRequest({ method: "POST", body: { version: release.available } });
    } catch (problem) {
      error = problem.message;
    } finally {
      installing = false;
      render();
    }
  });
})();
