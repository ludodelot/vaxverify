(() => {
  const slides = [...document.querySelectorAll(".slide")];
  const previous = document.querySelector("#prev");
  const next = document.querySelector("#next");
  const current = document.querySelector("#slide-current");
  const total = document.querySelector("#slide-total");
  const fill = document.querySelector("#progress-fill");
  const stageLabel = document.querySelector("#story-stage");
  const announcer = document.querySelector("#slide-announcer");
  const timerButton = document.querySelector("#timer");
  const timerReadout = document.querySelector("#timer-readout");
  const timerState = document.querySelector(".timer-state");
  const notesButton = document.querySelector("#notes-toggle");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stages = ["The trust gap", "Four checks", "Dosi guides", "Follow evidence", "Show outcomes", "Beyond the case", "A clear next step"];
  let index = 0;
  let secondsLeft = 300;
  let timer = null;
  total.textContent = String(slides.length).padStart(2, "0");

  function showSlide(target) {
    index = (target + slides.length) % slides.length;
    document.querySelector("#deck").dataset.scene = ["impact", "checks", "dosi", "evidence", "outcomes", "scope", "close"][index];
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === index);
      slide.setAttribute("aria-hidden", i === index ? "false" : "true");
      slide.querySelectorAll("video").forEach(video => {
        video.pause();
        video.currentTime = 0;
      });
    });
    current.textContent = String(index + 1).padStart(2, "0");
    fill.style.width = `${((index + 1) / slides.length) * 100}%`;
    stageLabel.textContent = stages[index];
    const heading = slides[index].querySelector("h1, h2");
    announcer.textContent = `Slide ${index + 1} of ${slides.length}: ${heading?.innerText || ""}`;
    slides[index].querySelectorAll("video").forEach(video => {
      const start = Number(video.dataset.start || 0);
      const end = Number(video.dataset.end || 8);
      const stopAtEnd = () => {
        if (video.currentTime >= end) {
          video.pause();
          video.removeEventListener("timeupdate", stopAtEnd);
        }
      };
      const playSegment = () => {
        if (video.currentTime < start) video.currentTime = start;
        video.removeEventListener("timeupdate", stopAtEnd);
        video.addEventListener("timeupdate", stopAtEnd);
        video.play().catch(() => {});
      };
      video.addEventListener("loadedmetadata", playSegment, { once: true });
      if (video.readyState >= 1) playSegment();
    });
  }

  previous.addEventListener("click", () => showSlide(index - 1));
  next.addEventListener("click", () => showSlide(index + 1));
  document.addEventListener("keydown", event => {
    if (["ArrowRight", "PageDown", " "].includes(event.key)) { event.preventDefault(); showSlide(index + 1); }
    if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); showSlide(index - 1); }
    if (event.key.toLowerCase() === "f") document.fullscreenElement ? document.exitFullscreen?.() : document.querySelector("#deck").requestFullscreen?.();
    if (event.key.toLowerCase() === "n") toggleNotes();
  });
  function renderTime() {
    const m = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
    const s = (secondsLeft % 60).toString().padStart(2, "0");
    timerReadout.textContent = `${m}:${s}`;
  }
  timerButton.addEventListener("click", () => {
    if (timer) {
      clearInterval(timer); timer = null;
      timerButton.classList.remove("running"); timerState.textContent = "Resume";
      return;
    }
    if (secondsLeft <= 0) secondsLeft = 300;
    timerButton.classList.add("running"); timerState.textContent = "Pause";
    timer = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1); renderTime();
      if (secondsLeft === 0) {
        clearInterval(timer); timer = null;
        timerButton.classList.remove("running"); timerState.textContent = "Restart";
      }
    }, 1000);
  });
  function toggleNotes() {
    const active = document.body.classList.toggle("show-notes");
    notesButton.setAttribute("aria-expanded", String(active));
  }
  notesButton.addEventListener("click", toggleNotes);
  document.querySelectorAll("video").forEach(video => {
    video.muted = true;
    video.playsInline = true;
    if (!reducedMotion) video.preload = "auto";
  });
  showSlide(0);
})();
