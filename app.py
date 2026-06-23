"""
app.py — Flask backend for Handwritten Digit Recognition.

Routes
------
GET  /          → Serve the main UI
POST /predict   → Accept canvas data-URL or uploaded image, return JSON prediction
GET  /health    → Quick health check
"""

import os
import io
import time
import json
import logging

import numpy as np
from flask import Flask, request, jsonify, render_template
from werkzeug.utils import secure_filename

# ── App setup ────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB upload limit
app.config["UPLOAD_FOLDER"] = os.path.join("static", "uploads")
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "bmp", "webp"}

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s  %(levelname)s  %(message)s")
log = logging.getLogger(__name__)

MODEL_PATH = os.path.join("model", "mnist_cnn.keras")

# ── Load model once at startup ────────────────────────────────────────────────
model = None

def load_model():
    global model
    if not os.path.exists(MODEL_PATH):
        log.warning("Model file not found at '%s'. "
                    "Run  python train_model.py  first.", MODEL_PATH)
        return
    try:
        import tensorflow as tf
        model = tf.keras.models.load_model(MODEL_PATH)
        # Warm-up inference (avoids first-request latency)
        dummy = np.zeros((1, 28, 28, 1), dtype="float32")
        model.predict(dummy, verbose=0)
        log.info("Model loaded successfully from '%s'.", MODEL_PATH)
    except Exception as exc:
        log.error("Failed to load model: %s", exc)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def _run_prediction(tensor: np.ndarray) -> dict:
    """Run model inference and return structured result dict."""
    if model is None:
        raise RuntimeError("Model is not loaded. Run  python train_model.py  first.")

    t_start = time.perf_counter()
    probs = model.predict(tensor, verbose=0)[0]   # shape (10,)
    elapsed_ms = (time.perf_counter() - t_start) * 1000

    predicted_digit = int(np.argmax(probs))
    confidence = float(probs[predicted_digit] * 100)

    prob_dict = {str(i): round(float(probs[i]) * 100, 4) for i in range(10)}

    return {
        "prediction":   predicted_digit,
        "confidence":   round(confidence, 2),
        "probabilities": prob_dict,
        "time_ms":      round(elapsed_ms, 1),
    }


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    """Serve the main page."""
    return render_template("index.html")


@app.route("/health")
def health():
    return jsonify({"status": "ok", "model_loaded": model is not None})


@app.route("/predict", methods=["POST"])
def predict():
    """
    Accept either:
      • JSON body  { "image": "<data-url>" }        (canvas drawing)
      • multipart form-data with field  "image"     (file upload)

    Returns JSON:
      { prediction, confidence, probabilities, time_ms }
    """
    from utils.preprocess import preprocess_image, preprocess_canvas_data_url

    try:
        # ── Canvas data-URL ──────────────────────────────────────────────────
        if request.is_json:
            data = request.get_json(force=True)
            data_url = data.get("image", "")
            if not data_url.startswith("data:image"):
                return jsonify({"error": "Invalid image data."}), 400

            tensor = preprocess_canvas_data_url(data_url)

        # ── File upload ──────────────────────────────────────────────────────
        elif "image" in request.files:
            file = request.files["image"]
            if file.filename == "":
                return jsonify({"error": "No file selected."}), 400
            if not _allowed_file(file.filename):
                return jsonify({"error": "Unsupported file type. Use PNG, JPG, or JPEG."}), 415

            img_bytes = file.read()
            tensor = preprocess_image(img_bytes)

        else:
            return jsonify({"error": "No image provided. Send JSON with 'image' key "
                                     "or a multipart form with an 'image' field."}), 400

        # ── Sanity check: blank canvas ───────────────────────────────────────
        if tensor.max() < 0.05:
            return jsonify({"error": "The canvas appears blank. Please draw a digit first."}), 400

        result = _run_prediction(tensor)
        log.info("Prediction: %d  (%.2f%%)  in %.1f ms",
                 result["prediction"], result["confidence"], result["time_ms"])
        return jsonify(result)

    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception as exc:
        log.exception("Unhandled error during prediction")
        return jsonify({"error": f"Server error: {exc}"}), 500


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs("model", exist_ok=True)
    load_model()
    app.run(debug=False, host="0.0.0.0", port=5000)
else:
    # When launched via  flask run  or gunicorn
    load_model()
