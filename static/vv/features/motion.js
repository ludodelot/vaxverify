(() => {
  "use strict";
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const active = new Map();
  const easing = "cubic-bezier(.2,.72,.24,1)";
  const effects = {
    view: [{ opacity: .68, transform: "translateY(6px)" }, 235],
    review: [{ opacity: .78 }, 180],
    kiosk: [{ opacity: .62, transform: "translateY(7px)" }, 260],
    queue: [{ opacity: .35, transform: "translateX(-9px)" }, 300],
    status: [{ opacity: .62, transform: "scale(.91)" }, 220],
    message: [{ opacity: .55, transform: "translateY(4px)" }, 180],
    bars: [{ opacity: .6, transform: "scaleY(.24)" }, 330],
  };

  function enter(element, effect, delay = 0) {
    if (!element?.animate || preference.matches || document.hidden) return;
    const [start, duration] = effects[effect];
    active.get(element)?.cancel();
    const animation = element.animate([start, { opacity: 1, transform: "none" }], {
      duration, easing, delay, fill: "backwards",
    });
    active.set(element, animation);
    const clear = () => { if (active.get(element) === animation) active.delete(element); };
    animation.addEventListener("finish", clear, { once: true });
    animation.addEventListener("cancel", clear, { once: true });
  }

  function settle() {
    for (const animation of active.values()) animation.cancel();
    active.clear();
  }

  preference.addEventListener?.("change", () => { if (preference.matches) settle(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) settle(); });
  window.VV_MOTION = { enter, reduced: () => preference.matches };
})();
