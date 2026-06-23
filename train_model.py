"""
train_model.py — Train a CNN on MNIST and save the model.
Run this once: python train_model.py
If model/mnist_cnn.keras already exists, training is skipped.
"""

import os
import sys

MODEL_PATH = "model/mnist_cnn.keras"

def train():
    if os.path.exists(MODEL_PATH):
        print(f"[INFO] Model already exists at '{MODEL_PATH}'. Skipping training.")
        return

    print("[INFO] Loading TensorFlow and MNIST dataset...")
    import numpy as np
    import tensorflow as tf
    from tensorflow import keras
    from tensorflow.keras import layers

    # ── Load & preprocess MNIST ──────────────────────────────────────────────
    (x_train, y_train), (x_test, y_test) = keras.datasets.mnist.load_data()

    # Reshape to (N, 28, 28, 1) and normalise to [0, 1]
    x_train = x_train.astype("float32") / 255.0
    x_test  = x_test.astype("float32")  / 255.0
    x_train = np.expand_dims(x_train, -1)
    x_test  = np.expand_dims(x_test,  -1)

    num_classes = 10
    y_train = keras.utils.to_categorical(y_train, num_classes)
    y_test  = keras.utils.to_categorical(y_test,  num_classes)

    print(f"[INFO] Training samples : {x_train.shape[0]}")
    print(f"[INFO] Test samples     : {x_test.shape[0]}")

    # ── CNN Architecture ─────────────────────────────────────────────────────
    model = keras.Sequential([
        layers.Input(shape=(28, 28, 1)),

        # Block 1
        layers.Conv2D(32, kernel_size=(3, 3), activation="relu", padding="same"),
        layers.BatchNormalization(),
        layers.Conv2D(32, kernel_size=(3, 3), activation="relu", padding="same"),
        layers.MaxPooling2D(pool_size=(2, 2)),
        layers.Dropout(0.25),

        # Block 2
        layers.Conv2D(64, kernel_size=(3, 3), activation="relu", padding="same"),
        layers.BatchNormalization(),
        layers.Conv2D(64, kernel_size=(3, 3), activation="relu", padding="same"),
        layers.MaxPooling2D(pool_size=(2, 2)),
        layers.Dropout(0.25),

        # Classifier head
        layers.Flatten(),
        layers.Dense(256, activation="relu"),
        layers.BatchNormalization(),
        layers.Dropout(0.5),
        layers.Dense(num_classes, activation="softmax"),
    ], name="mnist_cnn")

    model.summary()

    # ── Compile ──────────────────────────────────────────────────────────────
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-3),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )

    # ── Callbacks ────────────────────────────────────────────────────────────
    callbacks = [
        keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5,
                                          patience=2, verbose=1),
        keras.callbacks.EarlyStopping(monitor="val_loss", patience=5,
                                      restore_best_weights=True, verbose=1),
    ]

    # ── Train ────────────────────────────────────────────────────────────────
    print("\n[INFO] Starting training …")
    model.fit(
        x_train, y_train,
        batch_size=128,
        epochs=20,
        validation_split=0.1,
        callbacks=callbacks,
        verbose=1,
    )

    # ── Evaluate ─────────────────────────────────────────────────────────────
    loss, acc = model.evaluate(x_test, y_test, verbose=0)
    print(f"\n[RESULT] Test accuracy : {acc * 100:.2f}%")
    print(f"[RESULT] Test loss     : {loss:.4f}")

    # ── Save ─────────────────────────────────────────────────────────────────
    os.makedirs("model", exist_ok=True)
    model.save(MODEL_PATH)
    print(f"\n[INFO] Model saved to '{MODEL_PATH}'")


if __name__ == "__main__":
    train()
