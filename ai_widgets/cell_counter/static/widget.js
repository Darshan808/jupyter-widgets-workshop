// CellCounter: Anywidget Front-End Module (anywidget >= 0.11).
//
// Model state (shared by all views): _image, _rows, _cols, labels, active_label,
//                                    points, radius, height
// View state (local to one view):    zoom and pan, drag in progress, hovered mark
//
// Coordinates: x = column, y = row; whole numbers are pixel centres (like
// matplotlib's imshow), so image[round(y), round(x)] is the marked pixel.
//
// No third-party libraries: works offline.

const PALETTE = [
  "#ff4f8b", "#29b6f6", "#ffd600", "#76ff03", "#ff9100",
  "#e040fb", "#00e5ff", "#ffffff", "#c6ff00", "#ff1744",
];
const UNKNOWN_COLOR = "#9e9e9e";

// ------------------------------------------------------------- helpers

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text; // textContent: safe for any data
  return node;
}

function asBytes(value) {
  if (value instanceof DataView) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return new Uint8Array(0);
}

// ------------------------------------------------------------- module

// Factory: runs once per widget instance. The decoded image is shared by all views.
export default () => {
  let picture = null;
  let pictureKey = null;

  // Grey bytes -> an off-screen canvas we can draw at any zoom.
  function getPicture(model) {
    const raw = model.get("_image");
    if (picture && pictureKey === raw) return picture;
    const rows = model.get("_rows");
    const cols = model.get("_cols");
    const grey = asBytes(raw);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, cols);
    canvas.height = Math.max(1, rows);
    if (rows > 0 && cols > 0 && grey.length >= rows * cols) {
      const ctx = canvas.getContext("2d");
      const img = ctx.createImageData(cols, rows);
      for (let i = 0, j = 0; i < rows * cols; i++, j += 4) {
        const v = grey[i];
        img.data[j] = v;
        img.data[j + 1] = v;
        img.data[j + 2] = v;
        img.data[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    pictureKey = raw;
    picture = { canvas, rows, cols };
    return picture;
  }

  return {
    initialize({ model }) {
      getPicture(model); // decode once, before the first view
    },

    render({ model, el, signal }) {
      // ------------------------------------------------------- DOM
      const root = h("div", "cc-root");
      const toolbar = h("div", "cc-toolbar");
      const labelBar = h("div", "cc-labels");
      labelBar.setAttribute("role", "group");
      labelBar.setAttribute("aria-label", "Active label");
      const resetBtn = h("button", "cc-btn", "Reset zoom");
      const clearBtn = h("button", "cc-btn", "Clear all");
      resetBtn.type = "button";
      clearBtn.type = "button";
      const status = h("span", "cc-status");
      toolbar.append(labelBar, resetBtn, clearBtn, status);

      const stage = h("div", "cc-stage");
      const canvas = h("canvas", "cc-canvas");
      canvas.tabIndex = 0; // so number keys can switch the label
      stage.append(canvas);
      const help = h("div", "cc-help",
        "Click: mark a cell with the active label (keys 1 to 9 switch labels). " +
        "Click a mark: remove it. Drag: pan. Wheel: zoom.");
      root.append(toolbar, stage, help);
      el.append(root);
      const ctx = canvas.getContext("2d");

      // ------------------------------------------- view state (local)
      let W = 0, H = 0, dpr = 1;
      let zoom = null; // { s, ox, oy }: screen = offset + (image + 0.5) * s
      let drag = null;
      let hover = -1;  // index into points of the mark under the pointer
      let frame = 0;

      const toScreen = (x, y) => [zoom.ox + (x + 0.5) * zoom.s, zoom.oy + (y + 0.5) * zoom.s];
      const toImage = (sx, sy) => [(sx - zoom.ox) / zoom.s - 0.5, (sy - zoom.oy) / zoom.s - 0.5];
      const pointer = (e) => {
        const box = canvas.getBoundingClientRect();
        return [e.clientX - box.left, e.clientY - box.top];
      };
      const colorOf = (label) => {
        const k = (model.get("labels") || []).indexOf(label);
        return k < 0 ? UNKNOWN_COLOR : PALETTE[k % PALETTE.length];
      };

      function setPoints(next) {
        model.set("points", next); // always a NEW array: in-place changes do not sync
        model.save_changes();
      }

      function fitScale() {
        const { rows, cols } = getPicture(model);
        return Math.min(W / Math.max(1, cols), H / Math.max(1, rows));
      }

      function resetView() {
        const { rows, cols } = getPicture(model);
        const s = fitScale();
        zoom = { s, ox: (W - cols * s) / 2, oy: (H - rows * s) / 2 };
      }

      function markAt(sx, sy) {
        const points = model.get("points") || [];
        const reach = model.get("radius") + 3;
        let best = -1, bestDist = reach;
        points.forEach((p, i) => {
          const [px, py] = toScreen(p.x, p.y);
          const dist = Math.hypot(sx - px, sy - py);
          if (dist <= bestDist) { best = i; bestDist = dist; }
        });
        return best;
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
        resetView();
        requestDraw();
      }

      function requestDraw() {
        if (!frame) frame = requestAnimationFrame(draw);
      }

      // ------------------------------------------------------ drawing
      function draw() {
        frame = 0;
        if (!W || !zoom) return;
        const { canvas: image, rows, cols } = getPicture(model);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);

        // Smooth when shrinking, sharp pixels when zoomed in.
        ctx.imageSmoothingEnabled = zoom.s < 1;
        ctx.drawImage(image, zoom.ox, zoom.oy, cols * zoom.s, rows * zoom.s);

        // Marks: a coloured ring with a dark outline, visible on any background.
        const r = model.get("radius");
        (model.get("points") || []).forEach((p, i) => {
          const [sx, sy] = toScreen(p.x, p.y);
          if (sx < -r || sy < -r || sx > W + r || sy > H + r) return;
          const big = i === hover ? r + 2 : r;
          ctx.beginPath();
          ctx.arc(sx, sy, big, 0, 2 * Math.PI);
          ctx.lineWidth = 4;
          ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.strokeStyle = colorOf(p.label);
          ctx.stroke();
        });

        status.textContent = `${(model.get("points") || []).length} marked`;
      }

      // ------------------------------------------- label buttons with counts
      function buildLabels() {
        const active = model.get("active_label");
        const counts = new Map();
        for (const p of model.get("points") || []) counts.set(p.label, (counts.get(p.label) || 0) + 1);
        labelBar.replaceChildren();
        (model.get("labels") || []).forEach((label, k) => {
          const btn = h("button", "cc-label");
          btn.type = "button";
          btn.dataset.label = label;
          btn.title = k < 9 ? `Key ${k + 1}` : "";
          btn.setAttribute("aria-pressed", String(label === active));
          const swatch = h("span", "cc-swatch");
          swatch.style.background = colorOf(label);
          btn.append(swatch, h("span", null, `${label} (${counts.get(label) || 0})`));
          labelBar.append(btn);
        });
      }

      // ------------------------------------- browser events ({ signal })
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || !zoom) return;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        const [sx, sy] = pointer(e);
        drag = { sx, sy, ox: zoom.ox, oy: zoom.oy, moved: false };
      }, { signal });

      canvas.addEventListener("pointermove", (e) => {
        const [sx, sy] = pointer(e);
        if (!drag) {
          const index = markAt(sx, sy);
          if (index !== hover) { hover = index; requestDraw(); }
          canvas.style.cursor = index >= 0 ? "pointer" : "crosshair";
          return;
        }
        if (Math.hypot(sx - drag.sx, sy - drag.sy) >= 3) drag.moved = true;
        if (!drag.moved) return;
        canvas.style.cursor = "grabbing";
        zoom = { ...zoom, ox: drag.ox + sx - drag.sx, oy: drag.oy + sy - drag.sy };
        requestDraw();
      }, { signal });

      canvas.addEventListener("pointerup", (e) => {
        if (!drag) return;
        const wasClick = !drag.moved;
        drag = null;
        canvas.style.cursor = "crosshair";
        if (!wasClick) return;
        const [sx, sy] = pointer(e);
        const points = model.get("points") || [];
        const index = markAt(sx, sy);
        if (index >= 0) {
          setPoints(points.filter((p, i) => i !== index)); // click a mark: remove
          hover = -1;
          return;
        }
        const { rows, cols } = getPicture(model);
        const [x, y] = toImage(sx, sy);
        if (x < -0.5 || y < -0.5 || x > cols - 0.5 || y > rows - 0.5) return; // outside the image
        const round = (v) => Math.round(v * 100) / 100;
        setPoints([...points, { x: round(x), y: round(y), label: model.get("active_label") }]);
      }, { signal });

      canvas.addEventListener("pointercancel", () => { drag = null; }, { signal });

      canvas.addEventListener("pointerleave", () => {
        if (hover >= 0 && !drag) { hover = -1; requestDraw(); }
      }, { signal });

      canvas.addEventListener("wheel", (e) => {
        if (!zoom) return;
        e.preventDefault();
        const [sx, sy] = pointer(e);
        const fit = fitScale();
        const s = Math.min(Math.max(zoom.s * Math.exp(-e.deltaY * 0.0015), fit * 0.5), 40);
        // Keep the image point under the pointer where it is.
        const ix = (sx - zoom.ox) / zoom.s;
        const iy = (sy - zoom.oy) / zoom.s;
        zoom = { s, ox: sx - ix * s, oy: sy - iy * s };
        requestDraw();
      }, { signal, passive: false });

      canvas.addEventListener("keydown", (e) => {
        const k = Number(e.key);
        const labels = model.get("labels") || [];
        if (!Number.isInteger(k) || k < 1 || k > Math.min(9, labels.length)) return;
        e.preventDefault();
        model.set("active_label", labels[k - 1]);
        model.save_changes();
      }, { signal });

      labelBar.addEventListener("click", (e) => {
        const btn = e.target.closest(".cc-label");
        if (!btn) return;
        model.set("active_label", btn.dataset.label);
        model.save_changes();
        canvas.focus();
      }, { signal });

      resetBtn.addEventListener("click", () => { resetView(); requestDraw(); }, { signal });
      clearBtn.addEventListener("click", () => setPoints([]), { signal });

      // ---------------------------- model events (remove them on abort)
      const onImage = () => { resetView(); requestDraw(); };
      const onPoints = () => { buildLabels(); requestDraw(); };
      const listeners = [
        ["change:_image", onImage],
        ["change:points", onPoints],
        ["change:labels", onPoints],
        ["change:active_label", buildLabels],
        ["change:radius", requestDraw],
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
      buildLabels();
      resize();
    },
  };
};
