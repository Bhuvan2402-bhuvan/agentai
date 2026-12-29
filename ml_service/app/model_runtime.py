"""Model loading, inference, and model-agnostic SHAP explanation runtime.

Loads ONLY trained artifacts produced from the real dataset in saved_models/.
If artifacts are missing, raises ModelNotReadyError rather than faking results.
"""

from __future__ import annotations

import csv
import json
import os
import threading
from pathlib import Path
from typing import Any

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

import joblib
import numpy as np
import pandas as pd

GUIDANCE_NOTE = (
    "This estimated chance of admit is model-based guidance derived from historical "
    "applicant data. It is not a calibrated probability or a guarantee of admission."
)


class ModelNotReadyError(RuntimeError):
    """Raised when real trained artifacts are not yet available on disk."""


class ModelRuntime:
    """Thread-safe lazy loader for the serving model, scaler, and SHAP explainer."""

    def __init__(self, saved_models_dir: Path, outputs_dir: Path) -> None:
        self.saved_models_dir = saved_models_dir
        self.outputs_dir = outputs_dir
        self._lock = threading.Lock()
        self._loaded = False
        self._metadata: dict[str, Any] | None = None
        self._model: Any = None
        self._scaler: Any = None
        self._background: np.ndarray | None = None
        self._explainer: Any = None
        self._global_shap: dict[str, Any] | None = None

    def is_ready(self) -> bool:
        required = [
            self.saved_models_dir / "model_metadata.json",
            self.saved_models_dir / "scaler.joblib",
            self.saved_models_dir / "best_model_info.txt",
            self.outputs_dir / "model_comparison.csv",
        ]
        return all(p.exists() for p in required)

    def ensure_loaded(self) -> None:
        if self._loaded:
            return
        with self._lock:
            if self._loaded:
                return
            if not self.is_ready():
                raise ModelNotReadyError(
                    "Trained model artifacts are not available yet. Place "
                    "Admission_Predict_Ver1.1.csv in ml_service/data/ and run "
                    "ml_service/training/train_models.py."
                )

            metadata = json.loads(
                (self.saved_models_dir / "model_metadata.json").read_text(encoding="utf-8")
            )
            model_path = self.saved_models_dir / metadata["best_model_file"]
            if not model_path.exists():
                raise ModelNotReadyError(f"Selected model file not found: {model_path.name}")

            scaler = joblib.load(self.saved_models_dir / "scaler.joblib")
            if metadata["best_model_type"] == "keras":
                from tensorflow import keras

                model = keras.models.load_model(model_path)
            else:
                model = joblib.load(model_path)

            bg_path = self.saved_models_dir / "shap_background.npy"
            background = np.load(bg_path) if bg_path.exists() else None

            gshap_path = self.saved_models_dir / "global_shap_importance.json"
            global_shap = (
                json.loads(gshap_path.read_text(encoding="utf-8")) if gshap_path.exists() else None
            )

            self._metadata = metadata
            self._scaler = scaler
            self._model = model
            self._background = background
            self._global_shap = global_shap
            self._loaded = True

    def _predict_raw_array(self, data: np.ndarray) -> np.ndarray:
        assert self._metadata is not None and self._scaler is not None and self._model is not None
        features = self._metadata["feature_columns"]
        df_in = pd.DataFrame(data, columns=features)
        if self._metadata["best_model_type"] == "keras":
            scaled = self._scaler.transform(df_in.to_numpy(dtype=np.float32))
            preds = self._model.predict(scaled, verbose=0).reshape(-1)
        else:
            preds = self._model.predict(df_in)
        return np.clip(preds, 0.0, 1.0)

    def predict(self, feature_dict: dict[str, float]) -> dict[str, Any]:
        self.ensure_loaded()
        assert self._metadata is not None
        features = self._metadata["feature_columns"]
        arr = np.array([[feature_dict[col] for col in features]], dtype=np.float64)
        raw_prob = float(self._predict_raw_array(arr)[0])
        percent = round(raw_prob * 100.0, 2)

        return {
            "estimated_chance_raw": round(raw_prob, 6),
            "estimated_chance_percent": percent,
            "label": "Estimated chance of admit",
            "disclaimer": GUIDANCE_NOTE,
            "model_name": self._metadata["best_model_name"],
            "model_type": self._metadata["best_model_type"],
            "selection_criterion": self._metadata["selection_criterion"],
            "features_used": feature_dict,
        }

    def explain(self, feature_dict: dict[str, float]) -> dict[str, Any]:
        self.ensure_loaded()
        assert self._metadata is not None
        if self._background is None:
            raise ModelNotReadyError("SHAP background data (shap_background.npy) is missing.")

        features = self._metadata["feature_columns"]
        instance = np.array([[feature_dict[col] for col in features]], dtype=np.float64)
        prediction = self.predict(feature_dict)

        with self._lock:
            if self._explainer is None:
                import shap

                self._explainer = shap.KernelExplainer(self._predict_raw_array, self._background)

            shap_vals = self._explainer.shap_values(instance, nsamples=120, silent=True)

        shap_arr = np.asarray(shap_vals, dtype=np.float64)
        if shap_arr.ndim == 3:
            shap_arr = shap_arr[0, :, 0]
        elif shap_arr.ndim == 2:
            shap_arr = shap_arr[0]

        base_value = float(np.ravel(self._explainer.expected_value)[0])
        contributions = []
        for idx, col in enumerate(features):
            val = float(shap_arr[idx])
            contributions.append(
                {
                    "feature": col,
                    "value": feature_dict[col],
                    "shap_value": round(val, 6),
                    "impact_percentage_points": round(val * 100.0, 2),
                    "direction": "positive" if val >= 0 else "negative",
                }
            )
        contributions.sort(key=lambda item: abs(item["shap_value"]), reverse=True)

        return {
            "prediction": prediction,
            "explainer": "SHAP KernelExplainer (model-agnostic, serving model)",
            "model_explained": self._metadata["best_model_name"],
            "base_value_raw": round(base_value, 6),
            "base_value_percent": round(base_value * 100.0, 2),
            "individual_contributions": contributions,
            "global_importance": self._global_shap["feature_importance"] if self._global_shap else [],
            "global_meta": {
                k: v
                for k, v in (self._global_shap or {}).items()
                if k != "feature_importance"
            },
        }

    def get_models_summary(self) -> dict[str, Any]:
        comparison_path = self.outputs_dir / "model_comparison.csv"
        info_path = self.saved_models_dir / "best_model_info.txt"
        eda_path = self.outputs_dir / "eda_summary.json"
        gshap_path = self.saved_models_dir / "global_shap_importance.json"
        meta_path = self.saved_models_dir / "model_metadata.json"

        ready = self.is_ready()
        models_table: list[dict[str, Any]] = []
        if comparison_path.exists():
            with open(comparison_path, "r", encoding="utf-8", newline="") as fh:
                reader = csv.DictReader(fh)
                for row in reader:
                    parsed: dict[str, Any] = {}
                    for k, v in row.items():
                        if k in ("Model", "Best_Params"):
                            parsed[k] = v
                        elif k == "Selected_By_CV":
                            parsed[k] = str(v).strip().lower() == "true"
                        else:
                            try:
                                parsed[k] = float(v)
                            except (TypeError, ValueError):
                                parsed[k] = v
                    models_table.append(parsed)

        available_charts = [
            name
            for name in ("model_comparison.png", "eda_correlation_heatmap.png", "eda_distributions.png")
            if (self.outputs_dir / name).exists()
        ]

        return {
            "models_ready": ready,
            "message": None
            if ready
            else "Real dataset training has not been executed yet. Place Admission_Predict_Ver1.1.csv in ml_service/data/ and run train_models.py.",
            "best_model_info": info_path.read_text(encoding="utf-8").strip() if info_path.exists() else None,
            "metadata": json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else None,
            "models": models_table,
            "global_shap": json.loads(gshap_path.read_text(encoding="utf-8")) if gshap_path.exists() else None,
            "eda_summary": json.loads(eda_path.read_text(encoding="utf-8")) if eda_path.exists() else None,
            "available_charts": available_charts,
        }
