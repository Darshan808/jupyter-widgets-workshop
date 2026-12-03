// PeakPicker: Anywidget Front-End Module (anywidget >= 0.11).
//
// Model state (shared by all views): _x, _y, peaks, snap, x_label, height
// View state (local to one view):    zoom window, drag in progress, hovered marker
//
// No third-party libraries: works offline.

const TOP = 28;    // room above the plot for the peak markers and their labels
const BOTTOM = 34; // room below the plot for the x axis

// ------------------------------------------------------------- helpers

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text; // textContent: safe for any data
  return node;
}

function asDataView(value) {
  if (value instanceof DataView) return value;
  if (value instanceof ArrayBuffer) return new DataView(value);
  if (ArrayBuffer.isView(value)) {
    return new DataView(value.buffer, value.byteOffset, value.byteLength);
  }
  return new DataView(new ArrayBuffer(0));
}

// Zero-copy typed array over binary data. Copies only if misaligned.
function typedView(value, Type) {
  const dv = asDataView(value);
  const size = Type.BYTES_PER_ELEMENT;
  const length = Math.floor(dv.byteLength / size);
  if (dv.byteOffset % size === 0) return new Type(dv.buffer, dv.byteOffset, length);
  return new Type(dv.buffer.slice(dv.byteOffset, dv.byteOffset + length * size));
}

// First index i with arr[i] >= v (arr is sorted).
function lowerBound(arr, v, n) {
  let lo = 0, hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function fmt(v) {
  return Number(v.toPrecision(6)).toLocaleString();
}

// About `count` round-numbered ticks between a and b.
function niceTicks(a, b, count) {
  const span = b - a;
  if (!(span > 0)) return [];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => span / s <= count);
  const ticks = [];
  for (let v = Math.ceil(a / step) * step; v <= b; v += step) {
    ticks.push(Number(v.toPrecision(12)));
  }
  return ticks;
}

// ------------------------------------------------------------- module

// Factory: runs once per widget instance. Decoded arrays are shared by all views.
export default () => {
  let data = null;
  let dataKey = [null, null];

  function getData(model) {
    const xRaw = model.get("_x");
    const yRaw = model.get("_y");
    if (data && dataKey[0] === xRaw && dataKey[1] === yRaw) return data;
    const x = typedView(xRaw, Float64Array);
    const y = typedView(yRaw, Float32Array);
    const n = Math.min(x.length, y.length);
    const x0 = n ? x[0] : 0;
    const x1 = n && x[n - 1] > x0 ? x[n - 1] : x0 + 1;
    dataKey = [xRaw, yRaw];
    data = { x, y, n, x0, x1 };
    return data;
  }

  function nearestIndex(d, v) {
    const i = lowerBound(d.x, v, d.n);
    if (i <= 0) return 0;
    if (i >= d.n) return d.n - 1;
    return v - d.x[i - 1] <= d.x[i] - v ? i - 1 : i;
  }

  // The highest point with x in [a, b], or the nearest point if there is none.
  function snapIndex(d, a, b, v) {
    let best = -1;
    for (let i = lowerBound(d.x, a, d.n); i < d.n && d.x[i] <= b; i++) {
      if (Number.isFinite(d.y[i]) && (best < 0 || d.y[i] > d.y[best])) best = i;
    }
    return best < 0 ? nearestIndex(d, v) : best;
  }

  return {
    initialize({ model }) {
      getData(model); // decode once, before the first view
    },

    render({ model, el, signal }) {
      // ------------------------------------------------------- DOM
      const root = h("div", "pp-root");
      const toolbar = h("div", "pp-toolbar");
      const resetBtn = h("button", "pp-btn", "Reset zoom");
      const clearBtn = h("button", "pp-btn", "Clear all");
      resetBtn.type = "button";
      clearBtn.type = "button";
      const status = h("span", "pp-status");
      toolbar.append(resetBtn, clearBtn, status);

      const stage = h("div", "pp-stage");
      const canvas = h("canvas", "pp-canvas");
      stage.append(canvas);
      const list = h("div", "pp-list");
      const help = h("div", "pp-help",
        "Click: add a peak (it snaps to the top). Click a marker: remove it. " +
        "Drag a marker: move it. Drag the plot: pan. Wheel: zoom.");
      root.append(toolbar, stage, list, help);
      el.append(root);
      const ctx = canvas.getContext("2d");

      // ------------------------------------------- view state (local)
      let W = 0, H = 0, dpr = 1;
      let view = null;           // { a, b }: visible x window
      let yr = { lo: 0, hi: 1 }; // visible y range, updated on every draw
      let drag = null;           // { kind: "peak" | "plot", ... }
      let hover = -1;            // index into peaks of the marker under the pointer
      let frame = 0;

      const xv = (px) => view.a + (px / W) * (view.b - view.a);   // pixel -> x value
      const px = (v) => ((v - view.a) / (view.b - view.a)) * W;    // x value -> pixel
      const py = (v) => TOP + ((yr.hi - v) / (yr.hi - yr.lo)) * (H - TOP - BOTTOM);
      const pointer = (e) => {
        const box = canvas.getBoundingClientRect();
        return [e.clientX - box.left, e.clientY - box.top];
      };

      function setPeaks(next) {
        // Always a NEW sorted array: in-place changes do not sync.
        model.set("peaks", [...new Set(next)].sort((p, q) => p - q));
        model.save_changes();
      }

      // Peak x value for a click at pixel cx, snapped to the highest point nearby.
      function snappedX(cx) {
        const d = getData(model);
        const s = model.get("snap");
        return d.x[snapIndex(d, xv(cx - s), xv(cx + s), xv(cx))];
      }

      function markerPos(peakX) {
        const d = getData(model);
        const yTop = d.y[nearestIndex(d, peakX)];
        const mx = px(peakX);
        const my = Math.max(TOP - 8, (Number.isFinite(yTop) ? py(yTop) : TOP) - 10);
        return [mx, my];
      }

      function markerAt(cx, cy) {
        const peaks = model.get("peaks") || [];
        let best = -1, bestDist = 10;
        peaks.forEach((p, i) => {
          const [mx, my] = markerPos(p);
          const dist = Math.hypot(cx - mx, cy - my);
          if (dist <= bestDist) { best = i; bestDist = dist; }
        });
        return best;
      }

      function resetView() {
        const { x0, x1 } = getData(model);
        view = { a: x0, b: x1 };
      }

      function clampView() {
        const { x0, x1, n } = getData(model);
        const full = x1 - x0;
        const minSpan = n > 1 ? (full / (n - 1)) * 6 : full;
        const span = Math.min(full, Math.max(minSpan, view.b - view.a));
        const a = Math.min(Math.max(view.a, x0), x1 - span);
        view = { a, b: a + span };
      }

      function resize() {
        const width = Math.floor(stage.clientWidth);
        const height = model.get("height");
        const ratio = window.devicePixelRatio || 1;
        if (!width || (width === W && height === H && ratio === dpr)) return;
        W = width; H = height; dpr = ratio;
        canvas.style.width = W + "px";
        canvas.style.height = H + "px";
        canvas.width = Math.max(1, Math.round(W * dpr));
        canvas.height = Math.max(1, Math.round(H * dpr));
        if (!view) resetView();
        requestDraw();
      }

      function requestDraw() {
        if (!frame) frame = requestAnimationFrame(draw);
      }

      // ------------------------------------------------------ drawing
      function draw() {
        frame = 0;
        if (!W || !view) return;
        const { x, y, n } = getData(model);
        const css = getComputedStyle(root);
        const fg = css.getPropertyValue("--pp-fg").trim() || "#333";
        const muted = css.getPropertyValue("--pp-muted").trim() || "#777";
        const accent = css.getPropertyValue("--pp-peak").trim() || "#d62728";
        const grid = css.getPropertyValue("--pp-grid").trim() || "#e5e5e5";

        // Fit the y axis to the visible part of the spectrum.
        const first = Math.max(0, lowerBound(x, view.a, n) - 1);
        const last = Math.min(n, lowerBound(x, view.b, n) + 1);
        let lo = Infinity, hi = -Infinity;
        for (let i = first; i < last; i++) {
          const v = y[i];
          if (!Number.isFinite(v)) continue;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        if (lo === Infinity) { lo = 0; hi = 1; }
        if (lo === hi) { lo -= 1; hi += 1; }
        const pad = (hi - lo) * 0.05;
        yr = { lo: lo - pad, hi: hi + pad };

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);

        // X axis: grid lines and tick labels.
        const plotBottom = H - BOTTOM;
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (const tick of niceTicks(view.a, view.b, Math.max(2, Math.floor(W / 90)))) {
          const tx = Math.round(px(tick)) + 0.5;
          ctx.fillStyle = grid;
          ctx.fillRect(tx, TOP, 1, plotBottom - TOP);
          ctx.fillStyle = muted;
          ctx.fillText(fmt(tick), tx, plotBottom + 4);
        }
        const xLabel = model.get("x_label");
        if (xLabel) ctx.fillText(xLabel, W / 2, plotBottom + 18);

        // The spectrum. Many points per pixel: draw min/max per column
        // (fast for millions of points). Few points: a plain line.
        ctx.beginPath();
        ctx.strokeStyle = fg;
        ctx.lineWidth = 1.2;
        if (last - first <= 2 * W) {
          let started = false;
          for (let i = first; i < last; i++) {
            if (!Number.isFinite(y[i])) { started = false; continue; }
            if (started) ctx.lineTo(px(x[i]), py(y[i]));
            else { ctx.moveTo(px(x[i]), py(y[i])); started = true; }
          }
        } else {
          let i = first, started = false;
          for (let col = 0; col < W; col++) {
            const j = lowerBound(x, xv(col + 1), n);
            let cLo = Infinity, cHi = -Infinity;
            for (let k = i; k < j; k++) {
              const v = y[k];
              if (v < cLo) cLo = v;
              if (v > cHi) cHi = v;
            }
            i = j;
            if (cLo === Infinity) continue;
            if (started) ctx.lineTo(col + 0.5, py(cHi));
            else { ctx.moveTo(col + 0.5, py(cHi)); started = true; }
            ctx.lineTo(col + 0.5, py(cLo));
          }
        }
        ctx.stroke();

        // Peaks: a dashed line and a marker with the x value.
        const peaks = model.get("peaks") || [];
        ctx.textBaseline = "bottom";
        peaks.forEach((p, i) => {
          const dragging = drag && drag.kind === "peak" && drag.moved && drag.index === i;
          const [mx, my] = dragging ? [drag.cx, TOP] : markerPos(p);
          if (mx < -20 || mx > W + 20) return;
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.5;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(Math.round(mx) + 0.5, my + 6);
          ctx.lineTo(Math.round(mx) + 0.5, plotBottom);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;

          const size = i === hover || dragging ? 7 : 5;
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(mx - size, my - size);
          ctx.lineTo(mx + size, my - size);
          ctx.lineTo(mx, my + size * 0.6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = fg;
          ctx.fillText(fmt(dragging ? xv(drag.cx) : p), mx, my - size - 2);
        });

        status.textContent = `${peaks.length} peak${peaks.length === 1 ? "" : "s"}`;
      }

      // ----------------------------------------------------- the list
      function buildList() {
        list.replaceChildren();
        (model.get("peaks") || []).forEach((p, i) => {
          const chip = h("span", "pp-chip");
          const remove = h("button", "pp-remove", "×");
          remove.type = "button";
          remove.dataset.index = String(i);
          remove.setAttribute("aria-label", `Remove the peak at ${fmt(p)}`);
          chip.append(h("span", null, fmt(p)), remove);
          list.append(chip);
        });
      }

      // ------------------------------------- browser events ({ signal })
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || !view) return;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        const [cx, cy] = pointer(e);
        const index = markerAt(cx, cy);
        drag = index >= 0
          ? { kind: "peak", index, x0: cx, cx, moved: false }
          : { kind: "plot", x0: cx, a: view.a, b: view.b, moved: false };
      }, { signal });

      canvas.addEventListener("pointermove", (e) => {
        const [cx, cy] = pointer(e);
        if (!drag) {
          const index = markerAt(cx, cy);
          if (index !== hover) { hover = index; requestDraw(); }
          canvas.style.cursor = index >= 0 ? "pointer" : "crosshair";
          return;
        }
        if (Math.abs(cx - drag.x0) >= 3) drag.moved = true;
        if (!drag.moved) return;
        if (drag.kind === "plot") {
          canvas.style.cursor = "grabbing";
          const shift = ((drag.x0 - cx) / W) * (drag.b - drag.a);
          view = { a: drag.a + shift, b: drag.b + shift };
          clampView();
        } else {
          drag.cx = cx;
        }
        requestDraw();
      }, { signal });

      canvas.addEventListener("pointerup", (e) => {
        if (!drag) return;
        const peaks = model.get("peaks") || [];
        const [cx] = pointer(e);
        if (drag.kind === "peak" && !drag.moved) {
          setPeaks(peaks.filter((p, i) => i !== drag.index)); // click a marker: remove
          hover = -1;
        } else if (drag.kind === "peak") {
          const moved = snappedX(cx);                          // drag a marker: move
          setPeaks(peaks.map((p, i) => (i === drag.index ? moved : p)));
        } else if (!drag.moved) {
          setPeaks([...peaks, snappedX(cx)]);                  // click the plot: add
        }
        drag = null;
        canvas.style.cursor = "crosshair";
        requestDraw();
      }, { signal });

      canvas.addEventListener("pointercancel", () => { drag = null; requestDraw(); }, { signal });

      canvas.addEventListener("pointerleave", () => {
        if (hover >= 0 && !drag) { hover = -1; requestDraw(); }
      }, { signal });

      canvas.addEventListener("wheel", (e) => {
        if (!view) return;
        e.preventDefault();
        const [cx] = pointer(e);
        const center = xv(cx);
        const span = (view.b - view.a) * Math.exp(e.deltaY * 0.0015);
        view = { a: center - (cx / W) * span, b: center - (cx / W) * span + span };
        clampView();
        requestDraw();
      }, { signal, passive: false });

      resetBtn.addEventListener("click", () => { resetView(); requestDraw(); }, { signal });
      clearBtn.addEventListener("click", () => setPeaks([]), { signal });

      list.addEventListener("click", (e) => {
        const btn = e.target.closest(".pp-remove");
        if (!btn) return;
        const index = Number(btn.dataset.index);
        setPeaks((model.get("peaks") || []).filter((p, i) => i !== index));
      }, { signal });

      // ---------------------------- model events (remove them on abort)
      const onSpectrum = () => { resetView(); requestDraw(); };
      const onPeaks = () => { buildList(); requestDraw(); };
      const listeners = [
        ["change:_x", onSpectrum],
        ["change:_y", onSpectrum],
        ["change:peaks", onPeaks],
        ["change:x_label", requestDraw],
        ["change:height", resize],
      ];
      for (const [event, fn] of listeners) model.on(event, fn);

      const observer = new ResizeObserver(resize);
      observer.observe(stage);

      signal.addEventListener("abort", () => {
        for (const [event, fn] of listeners) model.off(event, fn);
        observer.disconnect();
        cancelAnimationFrame(frame);
      });

      // ------------------------------------------------------- start
      canvas.style.cursor = "crosshair";
      buildList();
      resize();
    },
  };
};
