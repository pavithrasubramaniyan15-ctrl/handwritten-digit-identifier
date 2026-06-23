"""
utils/preprocess.py — Image preprocessing to match MNIST conventions.

MNIST digits are:
  • 28×28 grayscale
  • White digit on BLACK background
  • Normalised to [0, 1]
  • Digit is roughly centred and occupies most of the 20×20 inner box
"""

import io
import base64
import numpy as np
import cv2
from PIL import Image


# ── Helpers ──────────────────────────────────────────────────────────────────

def _to_numpy_gray(source) -> np.ndarray:
    """Convert PIL Image, bytes, or file path to a uint8 grayscale array."""
    if isinstance(source, np.ndarray):
        if source.ndim == 3:
            return cv2.cvtColor(source, cv2.COLOR_BGR2GRAY)
        return source
    if isinstance(source, (bytes, bytearray)):
        arr = np.frombuffer(source, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
        return img
    if isinstance(source, Image.Image):
        return np.array(source.convert("L"))
    # Treat as file path
    return cv2.imread(str(source), cv2.IMREAD_GRAYSCALE)


def _ensure_white_on_black(gray: np.ndarray) -> np.ndarray:
    """
    MNIST uses white digit on black background.
    If the image looks inverted (bright background, dark digit), flip it.
    We detect the dominant background colour by looking at image corners.
    """
    h, w = gray.shape
    corners = [
        gray[:5,  :5 ].mean(),
        gray[:5,  -5:].mean(),
        gray[-5:, :5 ].mean(),
        gray[-5:, -5:].mean(),
    ]
    background_mean = np.mean(corners)
    if background_mean > 128:          # Light background → invert
        gray = cv2.bitwise_not(gray)
    return gray


def _crop_and_centre(gray: np.ndarray) -> np.ndarray:
    """
    Find bounding box of the digit, add padding, resize to 28×28.
    Matches the 20×20 inner box + 4-pixel border that MNIST uses.
    """
    # Threshold to isolate digit pixels
    _, thresh = cv2.threshold(gray, 40, 255, cv2.THRESH_BINARY)

    coords = cv2.findNonZero(thresh)
    if coords is None:
        # Blank image — return zeros
        return np.zeros((28, 28), dtype=np.uint8)

    x, y, bw, bh = cv2.boundingRect(coords)

    # Crop with a small border (10 % of each side)
    pad = max(int(max(bw, bh) * 0.10), 2)
    x1 = max(x - pad, 0)
    y1 = max(y - pad, 0)
    x2 = min(x + bw + pad, gray.shape[1])
    y2 = min(y + bh + pad, gray.shape[0])
    cropped = gray[y1:y2, x1:x2]

    # Make it square by padding the shorter dimension
    ch, cw = cropped.shape
    if ch != cw:
        side = max(ch, cw)
        canvas = np.zeros((side, side), dtype=np.uint8)
        dy = (side - ch) // 2
        dx = (side - cw) // 2
        canvas[dy:dy+ch, dx:dx+cw] = cropped
        cropped = canvas

    # Resize to 20×20 then embed in 28×28 (4-pixel border)
    digit20 = cv2.resize(cropped, (20, 20), interpolation=cv2.INTER_AREA)
    canvas28 = np.zeros((28, 28), dtype=np.uint8)
    canvas28[4:24, 4:24] = digit20
    return canvas28


def _denoise(gray: np.ndarray) -> np.ndarray:
    """Light Gaussian blur to remove scanner/pen noise."""
    return cv2.GaussianBlur(gray, (3, 3), 0)


# ── Public API ───────────────────────────────────────────────────────────────

def preprocess_image(source) -> np.ndarray:
    """
    Full pipeline: raw image → (1, 28, 28, 1) float32 tensor.

    Parameters
    ----------
    source : PIL.Image | bytes | np.ndarray | str
        Any representation of the input image.

    Returns
    -------
    np.ndarray  shape (1, 28, 28, 1)  dtype float32  values in [0, 1]
    """
    gray = _to_numpy_gray(source)
    if gray is None:
        raise ValueError("Could not decode image. Make sure it is a valid PNG/JPG.")

    gray = _denoise(gray)
    gray = _ensure_white_on_black(gray)
    gray = _crop_and_centre(gray)

    # Normalise and add batch + channel dims
    tensor = gray.astype("float32") / 255.0
    tensor = np.expand_dims(tensor, axis=(0, -1))   # (1, 28, 28, 1)
    return tensor


def preprocess_canvas_data_url(data_url: str) -> np.ndarray:
    """
    Accept a base64 data-URL from the HTML5 canvas (white bg, black stroke)
    and return a preprocessed tensor.
    """
    # Strip the header:  data:image/png;base64,<data>
    header, encoded = data_url.split(",", 1)
    img_bytes = base64.b64decode(encoded)
    return preprocess_image(img_bytes)
