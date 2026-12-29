"""Fresh-process verification script for Stage 1 saved artifacts.

Reloads the selected model, preprocessing scaler, and metadata from disk,
executes one prediction on a sample applicant profile, and prints the exact
contents of outputs/model_comparison.csv.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

import joblib
import numpy as np
import pandas as pd


def main() -> int:
    ml_root = Path(__file__).resolve().parents[1]
    saved_dir = ml_root / "saved_models"
    outputs_dir = ml_root / "outputs"

    metadata_path = saved_dir / "model_metadata.json"
    scaler_path = saved_dir / "scaler.joblib"
    info_path = saved_dir / "best_model_info.txt"
    comparison_path = outputs_dir / "model_comparison.csv"

    for p in (metadata_path, scaler_path, info_path, comparison_path):
        if not p.exists():
            print(f"ERROR: Missing required artifact: {p}", file=sys.stderr)
            return 2

    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    scaler = joblib.load(scaler_path)
    model_path = saved_dir / metadata["best_model_file"]
    features = metadata["feature_columns"]

    sample_input = {
        "GRE Score": 320,
        "TOEFL Score": 110,
        "University Rating": 4,
        "SOP": 4.0,
        "LOR": 4.0,
        "CGPA": 8.75,
        "Research": 1,
    }
    df_sample = pd.DataFrame([[sample_input[c] for c in features]], columns=features)

    if metadata["best_model_type"] == "keras":
        from tensorflow import keras

        model = keras.models.load_model(model_path)
        scaled = scaler.transform(df_sample.to_numpy(dtype=np.float32))
        pred = float(np.clip(model.predict(scaled, verbose=0).reshape(-1)[0], 0.0, 1.0))
    else:
        model = joblib.load(model_path)
        pred = float(np.clip(model.predict(df_sample)[0], 0.0, 1.0))

    print("=== BEST MODEL INFO ===")
    print(info_path.read_text(encoding="utf-8").strip())
    print("\n=== FRESH-PROCESS SAMPLE PREDICTION ===")
    print(f"Input: {sample_input}")
    print(f"Estimated chance of admit: {pred * 100:.2f}% (raw={pred:.6f})")
    print("\n=== MODEL COMPARISON CSV (EXACT) ===")
    print(comparison_path.read_text(encoding="utf-8").strip())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
