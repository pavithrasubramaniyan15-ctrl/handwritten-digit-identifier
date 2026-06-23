/* ═══════════════════════════════════════════════════════════════════════════
   script.js — Handwritten Digit Recognition
   Handles: canvas drawing, file upload, AJAX prediction, charts, history,
            dark/light mode, keyboard shortcuts, toast notifications.
   ═══════════════════════════════════════════════════════════════════════════ */

"use strict";

// ── State ──────────────────────────────────────────────────────────────────
const state = {
  mode:           "draw",    // "draw" | "upload"
  isDrawing:      false,
  brushSize:      18,
  uploadedFile:   null,
  history:        [],        // last 5 predictions
  darkMode:       true,
};

// ── DOM refs ──────────────────────────────────────────────────────────────
const canvas        = document.getElementById("draw-canvas");
const ctx           = canvas.getContext("2d");
const brushSlider   = document.getElementById("brush-size");
const brushCircle   = document.querySelector(".brush-circle");
const tabDraw       = document.getElementById("tab-draw");
const tabUpload     = document.getElementById("tab-upload");
const drawPanel     = document.getElementById("draw-panel");
const uploadPanel   = document.getElementById("upload-panel");
const dropzone      = document.getElementById("dropzone");
const fileInput     = document.getElementById("file-input");
const previewWrap   = document.getElementById("preview-wrap");
const previewImg    = document.getElementById("preview-img");
const previewLabel  = document.getElementById("preview-label");
const btnPredict    = document.getElementById("btn-predict");
const btnClear      = document.getElementById("btn-clear");
const loadingOverlay = document.getElementById("loading-overlay");
const digitNumber   = document.getElementById("digit-number");
const digitLabel    = document.getElementById("digit-label-text");
const digitMeta     = document.getElementById("digit-meta");
const digitDisplay  = document.getElementById("digit-display");
const confFill      = document.getElementById("conf-fill");
const confValue     = document.getElementById("conf-value");
const errorNotice   = document.getElementById("error-notice");
const historyStrip  = document.getElementById("history-strip");
const themeToggle   = document.getElementById("theme-toggle");
const statusDot     = document.getElementById("status-dot");
const statusLabel   = document.getElementById("status-label");

// ── Canvas setup ───────────────────────────────────────────────────────────
function initCanvas() {
  // Physical pixel dimensions (high-DPI aware)
  const size = canvas.parentElement.clientWidth;
  const dpr  = window.devicePixelRatio || 1;
  canvas.width  = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width  = size + "px";
  canvas.style.height = size + "px";
  ctx.scale(dpr, dpr);
  clearCanvas();
}

function clearCanvas() {
  const w = canvas.width  / (window.devicePixelRatio || 1);
  const h = canvas.height / (window.devicePixelRatio || 1);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
}

// ── Drawing ────────────────────────────────────────────────────────────────
function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width  / (window.devicePixelRatio || 1) / rect.width;
  const scaleY = canvas.height / (window.devicePixelRatio || 1) / rect.height;
  if (e.touches) {
    return {
      x: (e.touches[0].clientX - rect.left) * scaleX,
      y: (e.touches[0].clientY - rect.top)  * scaleY,
    };
  }
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top)  * scaleY,
  };
}

function startDraw(e) {
  e.preventDefault();
  state.isDrawing = true;
  const { x, y } = getPos(e);
  ctx.beginPath();
  ctx.moveTo(x, y);
}

function draw(e) {
  if (!state.isDrawing) return;
  e.preventDefault();
  const { x, y } = getPos(e);
  ctx.lineWidth   = state.brushSize;
  ctx.lineCap     = "round";
  ctx.lineJoin    = "round";
  ctx.strokeStyle = "#000000";
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
}

function stopDraw(e) {
  e.preventDefault();
  state.isDrawing = false;
  ctx.beginPath();
}

canvas.addEventListener("mousedown",  startDraw);
canvas.addEventListener("mousemove",  draw);
canvas.addEventListener("mouseup",    stopDraw);
canvas.addEventListener("mouseleave", stopDraw);
canvas.addEventListener("touchstart", startDraw, { passive: false });
canvas.addEventListener("touchmove",  draw,       { passive: false });
canvas.addEventListener("touchend",   stopDraw);

// ── Brush size ─────────────────────────────────────────────────────────────
brushSlider.addEventListener("input", () => {
  state.brushSize = parseInt(brushSlider.value, 10);
  const px = Math.max(4, Math.round(state.brushSize * 0.55));
  brushCircle.style.width  = px + "px";
  brushCircle.style.height = px + "px";
});

// ── Tab switching ──────────────────────────────────────────────────────────
function setMode(mode) {
  state.mode = mode;
  tabDraw.classList.toggle("active",   mode === "draw");
  tabUpload.classList.toggle("active", mode === "upload");
  drawPanel.classList.toggle("active", mode === "draw");
  uploadPanel.classList.toggle("active", mode === "upload");
  drawPanel.style.display   = mode === "draw"   ? "block" : "none";
  uploadPanel.style.display = mode === "upload" ? "block" : "none";
  hideError();
}
tabDraw.addEventListener("click",   () => setMode("draw"));
tabUpload.addEventListener("click", () => setMode("upload"));

// ── File upload ────────────────────────────────────────────────────────────
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("dragover", e => {
  e.preventDefault();
  dropzone.classList.add("drag-over");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
dropzone.addEventListener("drop", e => {
  e.preventDefault();
  dropzone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

function handleFile(file) {
  const allowed = ["image/png", "image/jpeg", "image/jpg", "image/bmp", "image/webp"];
  if (!allowed.includes(file.type)) {
    showToast("Unsupported file type. Use PNG or JPG.", "error");
    return;
  }
  state.uploadedFile = file;
  const url = URL.createObjectURL(file);
  previewImg.src = url;
  previewWrap.style.display = "block";
  previewLabel.textContent  = `${file.name}  (${(file.size / 1024).toFixed(1)} KB)`;
  hideError();
}

// ── Clear ──────────────────────────────────────────────────────────────────
btnClear.addEventListener("click", () => {
  if (state.mode === "draw") {
    clearCanvas();
  } else {
    state.uploadedFile = null;
    fileInput.value    = "";
    previewWrap.style.display = "none";
    previewImg.src = "";
  }
  resetResult();
  hideError();
  showToast("Canvas cleared.", "info");
});

// ── Predict ────────────────────────────────────────────────────────────────
btnPredict.addEventListener("click", runPrediction);

async function runPrediction() {
  hideError();
  showLoading(true);
  btnPredict.disabled = true;

  try {
    let response;

    if (state.mode === "draw") {
      // Export canvas as PNG data-URL
      const dataURL = canvas.toDataURL("image/png");

      // Quick blank check: if almost all pixels are white → warn
      const blank = isCanvasBlank();
      if (blank) {
        showError("The canvas appears blank. Draw a digit first.");
        return;
      }

      response = await fetch("/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataURL }),
      });

    } else {
      if (!state.uploadedFile) {
        showError("Please upload an image first.");
        return;
      }
      const formData = new FormData();
      formData.append("image", state.uploadedFile);

      response = await fetch("/predict", {
        method: "POST",
        body: formData,
      });
    }

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || "Prediction failed. Check the server.");
      return;
    }

    displayResult(data);

  } catch (err) {
    showError("Could not reach the server. Is Flask running?");
    console.error(err);
  } finally {
    showLoading(false);
    btnPredict.disabled = false;
  }
}

// ── Blank canvas detection ─────────────────────────────────────────────────
function isCanvasBlank() {
  const data = ctx.getImageData(0, 0,
    canvas.width / (window.devicePixelRatio || 1),
    canvas.height / (window.devicePixelRatio || 1)
  ).data;
  // Count non-white pixels (r < 230 as heuristic)
  let nonWhite = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 230) nonWhite++;
  }
  return nonWhite < 50;
}

// ── Display result ─────────────────────────────────────────────────────────
function displayResult(data) {
  const { prediction, confidence, probabilities, time_ms } = data;

  // Big digit with pop animation
  digitNumber.classList.remove("pop");
  void digitNumber.offsetWidth;              // reflow to restart animation
  digitNumber.textContent = prediction;
  digitNumber.classList.add("pop");

  digitLabel.textContent  = "Predicted Digit";
  digitMeta.innerHTML     = `
    <span>Confidence: <strong style="color:var(--cyan)">${confidence.toFixed(2)}%</strong></span>
    <span>Time: <strong>${time_ms} ms</strong></span>
  `;
  digitDisplay.classList.add("has-result");
  document.getElementById("digit-placeholder").style.display = "none";

  // Confidence bar
  confFill.style.width = confidence + "%";
  confValue.textContent = confidence.toFixed(2) + "%";

  // Probability bars
  updateProbChart(probabilities, prediction);

  // History
  addHistory(prediction, confidence);

  showToast(`Predicted: ${prediction}  (${confidence.toFixed(1)}%)`, "success");
}

// ── Probability chart ──────────────────────────────────────────────────────
function updateProbChart(probs, winner) {
  for (let i = 0; i < 10; i++) {
    const fill = document.getElementById(`bar-fill-${i}`);
    const wrap = document.getElementById(`bar-wrap-${i}`);
    if (!fill || !wrap) continue;
    const pct = parseFloat(probs[String(i)] || 0);
    fill.style.height = Math.min(pct, 100) + "%";
    wrap.classList.toggle("active", i === winner);
  }
}

// ── History ────────────────────────────────────────────────────────────────
function addHistory(digit, confidence) {
  state.history.unshift({ digit, confidence });
  if (state.history.length > 5) state.history.pop();
  renderHistory();
}

function renderHistory() {
  if (state.history.length === 0) {
    historyStrip.innerHTML = '<p class="history-empty">No predictions yet.</p>';
    return;
  }
  historyStrip.innerHTML = state.history.map(h => `
    <div class="history-item">
      <span class="history-digit">${h.digit}</span>
      <span class="history-conf">${h.confidence.toFixed(1)}%</span>
    </div>
  `).join("");
}

// ── UI helpers ─────────────────────────────────────────────────────────────
function showLoading(visible) {
  if (visible) {
    loadingOverlay.classList.add("active");
  } else {
    loadingOverlay.classList.remove("active");
  }
}

function resetResult() {
  digitNumber.textContent = "";
  digitLabel.textContent  = "Awaiting prediction…";
  digitMeta.innerHTML     = "";
  digitDisplay.classList.remove("has-result");
  document.getElementById("digit-placeholder").style.display = "";
  confFill.style.width    = "0%";
  confValue.textContent   = "—";
  for (let i = 0; i < 10; i++) {
    const fill = document.getElementById(`bar-fill-${i}`);
    const wrap = document.getElementById(`bar-wrap-${i}`);
    if (fill) fill.style.height = "0%";
    if (wrap) wrap.classList.remove("active");
  }
}

function showError(msg) {
  errorNotice.textContent = "⚠ " + msg;
  errorNotice.classList.add("visible");
  showToast(msg, "error");
}

function hideError() {
  errorNotice.classList.remove("visible");
}

// ── Toast notifications ────────────────────────────────────────────────────
function showToast(msg, type = "info") {
  const container = document.getElementById("toast-container");
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || "ℹ"}</span><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// ── Dark / light mode ──────────────────────────────────────────────────────
themeToggle.addEventListener("click", () => {
  state.darkMode = !state.darkMode;
  document.body.classList.toggle("light", !state.darkMode);
  themeToggle.innerHTML = state.darkMode
    ? `<span>☀</span> Light Mode`
    : `<span>🌙</span> Dark Mode`;
});

// ── Health check ───────────────────────────────────────────────────────────
async function checkHealth() {
  try {
    const res  = await fetch("/health");
    const data = await res.json();
    if (data.model_loaded) {
      statusDot.className   = "status-dot online";
      statusLabel.textContent = "Model ready";
    } else {
      statusDot.className   = "status-dot offline";
      statusLabel.textContent = "Model not loaded";
    }
  } catch {
    statusDot.className   = "status-dot offline";
    statusLabel.textContent = "Server offline";
  }
}

// ── Keyboard shortcuts ─────────────────────────────────────────────────────
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  switch (e.key) {
    case "Enter": runPrediction();                break;
    case "c":
    case "C":     btnClear.click();              break;
    case "d":
    case "D":     setMode("draw");               break;
    case "u":
    case "U":     setMode("upload");             break;
    case "t":
    case "T":     themeToggle.click();           break;
  }
});

// ── Init ───────────────────────────────────────────────────────────────────
window.addEventListener("load", () => {
  initCanvas();
  renderHistory();
  checkHealth();
  // Re-init canvas on resize
  window.addEventListener("resize", initCanvas);
});
