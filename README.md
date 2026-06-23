# 🧠 DigitVision — Handwritten Digit Recognition

A production-quality web app that recognises handwritten digits (0–9) using a
TensorFlow CNN trained on the MNIST dataset.

---

## Features

- **Draw** a digit on an HTML5 canvas (mouse + touch)  
- **Upload** a photo of a handwritten digit  
- Automatic preprocessing: grayscale → denoise → crop → centre → 28 × 28 → normalise  
- CNN model (~99 % MNIST test accuracy)  
- Prediction result with confidence %, probability bar chart, and time taken  
- Last-5 prediction history  
- Dark / light mode toggle  
- Keyboard shortcuts  
- Toast notifications  
- Fully offline after installation  

---

## Screenshots

> *(Replace this section with screenshots after you run the app.)*

---

## Prerequisites

| Tool | Version |
|------|---------|
| Python | 3.11+ |
| pip | 23+ |

---

## Installation

```bash
# 1 — Clone or extract the project
cd handwritten-digit-recognition

# 2 — Create a virtual environment
python -m venv venv

# 3 — Activate it
#   Windows
venv\Scripts\activate
#   macOS / Linux
source venv/bin/activate

# 4 — Install dependencies
pip install -r requirements.txt
```

---

## Train the model

The first time you run the app (or explicitly), train the CNN:

```bash
python train_model.py
```

- Downloads MNIST (~11 MB) automatically via TensorFlow  
- Trains for up to 20 epochs with early-stopping  
- Saves model to `model/mnist_cnn.keras`  
- If the model file already exists, training is **skipped**  

Training takes about 2–5 minutes on CPU.

---

## Run the server

```bash
python app.py
```

Then open **http://localhost:5000** in your browser.

---

## Usage

1. **Draw mode** — use the canvas with your mouse or finger.  
   Adjust brush size with the slider.  
2. **Upload mode** — click the dropzone or drag a PNG/JPG onto it.  
3. Click **Predict** (or press **Enter**).  
4. See the predicted digit, confidence %, and full probability chart.

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Enter` | Predict |
| `C` | Clear canvas |
| `D` | Switch to Draw mode |
| `U` | Switch to Upload mode |
| `T` | Toggle dark / light theme |

---

## Project structure

```
handwritten-digit-recognition/
├── app.py               Flask backend & API
├── train_model.py       CNN training script
├── requirements.txt     Python dependencies
├── README.md
├── model/
│   └── mnist_cnn.keras  Trained TensorFlow model
├── static/
│   ├── css/style.css    UI styles
│   ├── js/script.js     Frontend logic
│   ├── uploads/         Temp uploaded images
│   └── images/          Static assets
├── templates/
│   └── index.html       Jinja2 template
└── utils/
    └── preprocess.py    MNIST-compatible image preprocessing
```

---

## API reference

### `POST /predict`

**Canvas input** (JSON body):
```json
{ "image": "data:image/png;base64,..." }
```

**File upload** (multipart/form-data):
```
image=<file>
```

**Response**:
```json
{
  "prediction":    7,
  "confidence":    99.41,
  "probabilities": { "0": 0.01, "1": 0.00, ..., "9": 0.00 },
  "time_ms":       12.3
}
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `Model is not loaded` | Run `python train_model.py` first |
| `Could not reach the server` | Start Flask with `python app.py` |
| Low accuracy on uploaded images | Write larger, centre the digit, use dark ink on white paper |
| `ModuleNotFoundError` | Run `pip install -r requirements.txt` inside the virtualenv |

---

## Future improvements

- ONNX export for lighter deployment  
- Live webcam digit capture  
- Multi-digit detection  
- Letter/character recognition (EMNIST)  
- REST API Docker image  
