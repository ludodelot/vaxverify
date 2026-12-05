/* Live booklet detection for the camera: pure functions, no DOM, everything stays in memory.
 *
 * Every ~120 ms the camera draws a small grey copy of the video frame and asks:
 *   - are the booklet edges lined up with the guide frame?  (straight, continuous edge per side)
 *   - is it steady?                                          (difference to the previous frame)
 *   - is it sharp and bright enough?                         (Laplacian variance, mean grey)
 * The detector turns these into one hint at a time and says when to capture. */
(() => {
  "use strict";

  const SPREAD_ASPECT = 1.42; // open Swiss booklet: two A6 pages side by side
  const EDGE_STEP = 20; // grey-level jump that counts as an edge (0-255)
  const EDGE_COVERAGE = 0.6; // share of the side that must show the edge
  const EDGE_STRAIGHTNESS = 2.5; // px, median distance of edge points from their fitted line
  const STEADY = 4; // mean grey change per pixel between two frames
  const REARM_MOTION = 10; // a page turn moves at least this much
  const MIN_BRIGHTNESS = 45;
  const MIN_SHARPNESS = 15;
  const SHARP_OF_PEAK = 0.65; // autofocus: capture near the sharpest frame seen recently
  const HOLD_MS = 600;
  const REARM_MS = 1000;

  /** Guide rectangle as fractions of the video frame, shaped like an open booklet. */
  function guideRect(videoWidth, videoHeight, aspect = SPREAD_ASPECT, fill = 0.86) {
    const frame = videoWidth / videoHeight;
    let w = fill;
    let h = (w * frame) / aspect;
    if (h > fill) {
      h = fill;
      w = (h * aspect) / frame;
    }
    return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
  }

  function toGray(rgba, length) {
    const out = new Uint8ClampedArray(length);
    for (let i = 0, j = 0; i < length; i++, j += 4) {
      out[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    }
    return out;
  }

  function median(values) {
    if (!values.length) return Infinity;
    const sorted = Float64Array.from(values).sort();
    return sorted[sorted.length >> 1];
  }

  /** Is there a straight, continuous edge along one side of the guide?
   * For each column (or row) across the side, take the strongest grey jump inside a band
   * around the guide line. A booklet edge gives strong jumps on (almost) every column, lying on
   * one straight line even when the booklet is slightly tilted; printed text does not. */
  function sideHasEdge(gray, width, height, guide, side) {
    const horizontal = side === "top" || side === "bottom";
    const along0 = horizontal ? guide.x + guide.w * 0.1 : guide.y + guide.h * 0.1;
    const along1 = horizontal ? guide.x + guide.w * 0.9 : guide.y + guide.h * 0.9;
    const line = { top: guide.y, bottom: guide.y + guide.h, left: guide.x, right: guide.x + guide.w }[side];
    const span = horizontal ? height : width;
    const band = Math.max(3, Math.round((horizontal ? guide.h : guide.w) * span * 0.14));
    const centre = Math.round(line * span);
    const lo = Math.max(1, centre - band);
    const hi = Math.min(span - 2, centre + band);
    const a0 = Math.round(along0 * (horizontal ? width : height));
    const a1 = Math.round(along1 * (horizontal ? width : height));
    const at = horizontal ? (a, c) => gray[c * width + a] : (a, c) => gray[a * width + c];
    const outwardIn = side === "top" || side === "left";
    const step = outwardIn ? 1 : -1;
    const start = outwardIn ? lo : hi;
    const end = outwardIn ? hi : lo;
    const xs = [];
    const ys = [];
    let columns = 0;
    for (let a = a0; a <= a1; a += 1) {
      columns++;
      let best = 0;
      let bestC = -1;
      for (let c = start; outwardIn ? c <= end : c >= end; c += step) {
        const jump = Math.abs(at(a, c + 1) - at(a, c - 1));
        if (jump >= EDGE_STEP) {
          if (jump >= best) {
            best = jump;
            bestC = c;
          } else {
            break; // passed the outer edge peak
          }
        } else if (best > 0) {
          break;
        }
      }
      if (bestC >= 0) {
        xs.push(a);
        ys.push(bestC);
      }
    }
    if (!columns || xs.length / columns < EDGE_COVERAGE) return false;
    // Least-squares line through the edge points, then check how well they sit on it.
    const n = xs.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) {
      sx += xs[i];
      sy += ys[i];
      sxx += xs[i] * xs[i];
      sxy += xs[i] * ys[i];
    }
    const denom = n * sxx - sx * sx || 1;
    const slope = (n * sxy - sx * sy) / denom;
    const icpt = (sy - slope * sx) / n;
    const residuals = xs.map((x, i) => Math.abs(ys[i] - (slope * x + icpt)));
    return median(residuals) <= EDGE_STRAIGHTNESS;
  }

  function region(width, height, guide, inset = 0) {
    const x0 = Math.max(1, Math.round((guide.x + guide.w * inset) * width));
    const x1 = Math.min(width - 2, Math.round((guide.x + guide.w * (1 - inset)) * width));
    const y0 = Math.max(1, Math.round((guide.y + guide.h * inset) * height));
    const y1 = Math.min(height - 2, Math.round((guide.y + guide.h * (1 - inset)) * height));
    return { x0, x1, y0, y1 };
  }

  /** Variance of the 4-neighbour Laplacian: low when blurred. */
  function sharpness(gray, width, height) {
    let sum = 0, sum2 = 0, n = 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const v = gray[i - 1] + gray[i + 1] + gray[i - width] + gray[i + width] - 4 * gray[i];
        sum += v;
        sum2 += v * v;
        n++;
      }
    }
    if (!n) return 0;
    const mean = sum / n;
    return sum2 / n - mean * mean;
  }

  /** Metrics for one frame. `gray` is the whole frame at analysis size, `prev` the frame before,
   * `detail` an optional full-resolution crop of the guide centre used for sharpness. */
  function analyze({ gray, width, height, guide, prev, detail }) {
    const r = region(width, height, guide);
    let sum = 0, moved = 0, n = 0;
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        const i = y * width + x;
        sum += gray[i];
        if (prev) moved += Math.abs(gray[i] - prev[i]);
        n++;
      }
    }
    const sides = ["top", "right", "bottom", "left"].filter((side) => sideHasEdge(gray, width, height, guide, side));
    return {
      sides: sides.length,
      sideNames: sides,
      brightness: n ? sum / n : 0,
      motion: prev && n ? moved / n : Infinity,
      sharpness: detail ? sharpness(detail.gray, detail.width, detail.height) : sharpness(gray, width, height),
    };
  }

  /** Turns metrics into a hint and a capture decision. `now` is passed in so tests can drive time. */
  function createDetector() {
    let readySince = null;
    let armed = true;
    let lastCapture = -Infinity;
    let peak = 0;
    let waitHint = "scanAdded";

    return {
      step(m, now) {
        peak = Math.max(peak * 0.97, m.sharpness || 0);
        if (!armed) {
          const changed = m.motion > REARM_MOTION || m.sides < 2;
          if (changed && now - lastCapture >= REARM_MS) armed = true;
          else return { state: "wait", hint: waitHint, capture: false };
        }
        const sharp = m.sharpness >= MIN_SHARPNESS && m.sharpness >= SHARP_OF_PEAK * peak;
        let state = "search";
        let hint = "cameraFrame";
        if (m.brightness < MIN_BRIGHTNESS) {
          hint = "scanDark";
        } else if (m.sides < 3) {
          hint = m.sides >= 1 ? "scanCloser" : "cameraFrame";
        } else if (!(m.motion <= STEADY)) {
          state = "hold";
          hint = "scanHold";
        } else if (!sharp) {
          state = "hold";
          hint = "scanFocus";
        } else {
          readySince ??= now;
          if (now - readySince >= HOLD_MS) {
            readySince = null;
            return { state: "capture", hint: "scanCapturing", capture: true };
          }
          return { state: "hold", hint: "scanHold", capture: false };
        }
        readySince = null;
        return { state, hint, capture: false };
      },
      /** A page was accepted: wait for the page to be turned before scanning again. */
      captured(now) {
        armed = false;
        lastCapture = now;
        readySince = null;
        waitHint = "scanAdded";
      },
      /** The backend refused the photo: show why, then try again once the view changes. */
      rejected(now, hint) {
        armed = false;
        lastCapture = now - REARM_MS + 800;
        readySince = null;
        waitHint = hint;
      },
      rearm() {
        armed = true;
        readySince = null;
      },
    };
  }

  const api = { SPREAD_ASPECT, guideRect, toGray, sideHasEdge, sharpness, analyze, createDetector };
  if (typeof window !== "undefined") window.VVScan = api;
  if (typeof module !== "undefined") module.exports = api;
})();
