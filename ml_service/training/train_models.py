"""AdmitAI Stage 1 training pipeline.

Trains seven regression models on the real Admission_Predict_Ver1.1.csv dataset:
  1. Linear Regression
  2. Decision Tree
  3. Random Forest
  4. KNN
  5. SVR
  6. LASSO
  7. ANN (TensorFlow / Keras)

Key integrity rules:
- Strictly refuses to run if the real dataset CSV is missing. No synthetic fallback.
- Strips whitespace from column names and drops 'Serial No.'.
- One fixed train/test split (seed 42, 80/20).
- Preprocessing fitted strictly on training data (pipelines inside CV prevent leakage).
- Model selection performed solely by cross-validation RMSE on the training set.
- Evaluates MAE, RMSE, and R^2 for every model on the same held-out test set.
- Saves all models, fitted scaler, metadata, SHAP background data, comparison CSV/PNG,
  EDA outputs, and best_model_info.txt.
"""

from __future__ import annotations

import argparse
import json
import os
import random
import re
import sys
from pathlib import Path
from typing import Any

# Reduce TensorFlow log noise and enforce deterministic-friendly defaults before TF import.
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.linear_model import Lasso, LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV, KFold, cross_validate, train_test_split
from sklearn.neighbors import KNeighborsRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

RANDOM_STATE = 42
TEST_SIZE = 0.2
CV_FOLDS = 5

FEATURE_COLUMNS = [
    "GRE Score",
    "TOEFL Score",
    "University Rating",
    "SOP",
    "LOR",
    "CGPA",
    "Research",
]
TARGET_COLUMN = "Chance of Admit"

MODEL_FILE_SLUGS = {
    "Linear Regression": "linear_regression.joblib",
    "Decision Tree": "decision_tree.joblib",
    "Random Forest": "random_forest.joblib",
    "KNN": "knn.joblib",
    "SVR": "svr.joblib",
    "LASSO": "lasso.joblib",
    "ANN": "ann_model.keras",
}


def set_seeds(seed: int = RANDOM_STATE) -> None:
    """Fix random seeds across Python, NumPy, and TensorFlow."""
    os.environ["PYTHONHASHSEED"] = str(seed)
    random.seed(seed)
    np.random.seed(seed)
    tf.keras.utils.set_random_seed(seed)


def load_and_clean_dataset(csv_path: Path) -> pd.DataFrame:
    """Load the real dataset CSV, strip column whitespace, and drop 'Serial No.'."""
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Real dataset not found at '{csv_path}'. "
            "Place Admission_Predict_Ver1.1.csv in ml_service/data/ before training. "
            "This pipeline strictly refuses to generate synthetic fallback data."
        )

    df = pd.read_csv(csv_path)
    df.columns = [col.strip() for col in df.columns]

    if "Serial No." in df.columns:
        df = df.drop(columns=["Serial No."])

    missing_cols = [c for c in FEATURE_COLUMNS + [TARGET_COLUMN] if c not in df.columns]
    if missing_cols:
        raise ValueError(
            f"Dataset is missing required columns after stripping spaces: {missing_cols}. "
            f"Found columns: {list(df.columns)}"
        )

    # Keep only canonical column order to prevent stray index columns.
    df = df[FEATURE_COLUMNS + [TARGET_COLUMN]].copy()
    for col in df.columns:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    if df.isna().any().any():
        na_counts = df.isna().sum().to_dict()
        raise ValueError(
            f"Dataset contains missing/non-numeric values that require explicit review: {na_counts}"
        )

    return df


def run_eda(df: pd.DataFrame, outputs_dir: Path) -> dict[str, Any]:
    """Generate EDA summary JSON and visual figures in outputs_dir."""
    outputs_dir.mkdir(parents=True, exist_ok=True)

    describe_dict = df.describe().round(4).to_dict()
    corr_matrix = df.corr(numeric_only=True)
    target_corr = corr_matrix[TARGET_COLUMN].drop(TARGET_COLUMN).sort_values(ascending=False)

    summary = {
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "feature_columns": FEATURE_COLUMNS,
        "target_column": TARGET_COLUMN,
        "missing_values": {k: int(v) for k, v in df.isna().sum().items()},
        "duplicate_rows": int(df.duplicated().sum()),
        "target_min": round(float(df[TARGET_COLUMN].min()), 4),
        "target_max": round(float(df[TARGET_COLUMN].max()), 4),
        "target_mean": round(float(df[TARGET_COLUMN].mean()), 4),
        "target_std": round(float(df[TARGET_COLUMN].std()), 4),
        "correlation_with_target": {k: round(float(v), 4) for k, v in target_corr.items()},
        "descriptive_stats": describe_dict,
    }

    with open(outputs_dir / "eda_summary.json", "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)

    # Correlation heatmap (university navy/blue palette).
    fig, ax = plt.subplots(figsize=(9, 7))
    sns.heatmap(
        corr_matrix,
        annot=True,
        fmt=".2f",
        cmap="Blues",
        vmin=-0.2,
        vmax=1.0,
        square=True,
        linewidths=0.5,
        ax=ax,
    )
    ax.set_title("AdmitAI Feature Correlation Heatmap", fontsize=13, fontweight="bold", pad=12)
    plt.tight_layout()
    fig.savefig(outputs_dir / "eda_correlation_heatmap.png", dpi=150)
    plt.close(fig)

    # Feature & target distributions.
    fig, axes = plt.subplots(2, 4, figsize=(15, 7.5))
    axes_flat = axes.flatten()
    for idx, col in enumerate(FEATURE_COLUMNS + [TARGET_COLUMN]):
        ax = axes_flat[idx]
        ax.hist(df[col], bins=20, color="#1B365D", alpha=0.85, edgecolor="#FFFFFF")
        ax.set_title(col, fontsize=10, fontweight="bold")
        ax.tick_params(labelsize=8)
        ax.grid(axis="y", linestyle="--", alpha=0.35)
    fig.suptitle("AdmitAI Dataset Feature & Target Distributions", fontsize=13, fontweight="bold")
    plt.tight_layout(rect=[0, 0, 1, 0.96])
    fig.savefig(outputs_dir / "eda_distributions.png", dpi=150)
    plt.close(fig)

    return summary


def build_ann(
    input_dim: int,
    hidden_units: tuple[int, ...] = (64, 32),
    dropout_rate: float = 0.1,
    learning_rate: float = 1e-3,
    l2_reg: float = 1e-4,
) -> keras.Model:
    """Build a compact regularized Keras MLP for tabular regression."""
    model_layers: list[layers.Layer] = [layers.Input(shape=(input_dim,))]
    for units in hidden_units:
        model_layers.append(
            layers.Dense(
                units,
                activation="relu",
                kernel_regularizer=keras.regularizers.l2(l2_reg),
            )
        )
        if dropout_rate > 0:
            model_layers.append(layers.Dropout(dropout_rate))
    model_layers.append(layers.Dense(1, activation="linear"))

    model = keras.Sequential(model_layers)
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=learning_rate),
        loss="mse",
        metrics=[keras.metrics.MeanAbsoluteError(name="mae")],
    )
    return model


def tune_and_train_ann(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    cv: KFold,
    seed: int = RANDOM_STATE,
    fast_mode: bool = False,
) -> tuple[keras.Model, dict[str, Any]]:
    """Cross-validate ANN hyperparameters strictly on the training set, then refit."""
    configs = (
        [
            {"hidden_units": (32, 16), "dropout_rate": 0.1, "learning_rate": 1e-3, "l2_reg": 1e-4, "batch_size": 32},
        ]
        if fast_mode
        else [
            {"hidden_units": (32, 16), "dropout_rate": 0.0, "learning_rate": 1e-3, "l2_reg": 1e-4, "batch_size": 16},
            {"hidden_units": (64, 32), "dropout_rate": 0.1, "learning_rate": 1e-3, "l2_reg": 1e-4, "batch_size": 16},
            {"hidden_units": (64, 32), "dropout_rate": 0.15, "learning_rate": 5e-4, "l2_reg": 1e-3, "batch_size": 32},
        ]
    )
    max_epochs = 25 if fast_mode else 120

    best_cfg: dict[str, Any] | None = None
    best_cv_summary: dict[str, Any] | None = None
    best_cv_rmse = float("inf")

    X_np = X_train.to_numpy(dtype=np.float32)
    y_np = y_train.to_numpy(dtype=np.float32)

    for cfg in configs:
        fold_rmse: list[float] = []
        fold_mae: list[float] = []
        fold_r2: list[float] = []
        fold_epochs: list[int] = []

        for fold_idx, (tr_idx, val_idx) in enumerate(cv.split(X_np)):
            set_seeds(seed + fold_idx)
            fold_scaler = StandardScaler()
            X_tr_scaled = fold_scaler.fit_transform(X_np[tr_idx])
            X_val_scaled = fold_scaler.transform(X_np[val_idx])

            model = build_ann(
                input_dim=X_tr_scaled.shape[1],
                hidden_units=cfg["hidden_units"],
                dropout_rate=cfg["dropout_rate"],
                learning_rate=cfg["learning_rate"],
                l2_reg=cfg["l2_reg"],
            )
            early_stop = keras.callbacks.EarlyStopping(
                monitor="val_loss",
                patience=12,
                restore_best_weights=True,
                verbose=0,
            )
            history = model.fit(
                X_tr_scaled,
                y_np[tr_idx],
                validation_data=(X_val_scaled, y_np[val_idx]),
                epochs=max_epochs,
                batch_size=cfg["batch_size"],
                callbacks=[early_stop],
                verbose=0,
            )
            best_epoch = int(np.argmin(history.history["val_loss"]) + 1)
            fold_epochs.append(best_epoch)

            preds = np.clip(model.predict(X_val_scaled, verbose=0).reshape(-1), 0.0, 1.0)
            fold_rmse.append(float(np.sqrt(mean_squared_error(y_np[val_idx], preds))))
            fold_mae.append(float(mean_absolute_error(y_np[val_idx], preds)))
            fold_r2.append(float(r2_score(y_np[val_idx], preds)))
            keras.backend.clear_session()

        mean_rmse = float(np.mean(fold_rmse))
        if mean_rmse < best_cv_rmse:
            best_cv_rmse = mean_rmse
            best_cfg = dict(cfg)
            best_cfg["epochs"] = int(max(15, round(float(np.mean(fold_epochs)))))
            best_cv_summary = {
                "cv_rmse_mean": mean_rmse,
                "cv_rmse_std": float(np.std(fold_rmse)),
                "cv_mae_mean": float(np.mean(fold_mae)),
                "cv_r2_mean": float(np.mean(fold_r2)),
                "best_params": {
                    **{k: list(v) if isinstance(v, tuple) else v for k, v in best_cfg.items()}
                },
            }

    assert best_cfg is not None and best_cv_summary is not None

    # Refit final ANN on the full training set using training-only scaler.
    set_seeds(seed)
    final_scaler = StandardScaler()
    X_train_scaled = final_scaler.fit_transform(X_np)
    final_model = build_ann(
        input_dim=X_train_scaled.shape[1],
        hidden_units=best_cfg["hidden_units"],
        dropout_rate=best_cfg["dropout_rate"],
        learning_rate=best_cfg["learning_rate"],
        l2_reg=best_cfg["l2_reg"],
    )
    final_model.fit(
        X_train_scaled,
        y_np,
        epochs=best_cfg["epochs"],
        batch_size=best_cfg["batch_size"],
        verbose=0,
    )
    return final_model, best_cv_summary


def build_sklearn_specs(fast_mode: bool = False) -> dict[str, tuple[Pipeline, dict[str, list[Any]]]]:
    """Define leak-free scikit-learn pipelines and cross-validation parameter grids."""
    if fast_mode:
        return {
            "Linear Regression": (
                Pipeline([("scaler", StandardScaler()), ("model", LinearRegression())]),
                {"model__fit_intercept": [True]},
            ),
            "Decision Tree": (
                Pipeline([("scaler", StandardScaler()), ("model", DecisionTreeRegressor(random_state=RANDOM_STATE))]),
                {"model__max_depth": [3, 5]},
            ),
            "Random Forest": (
                Pipeline([("scaler", StandardScaler()), ("model", RandomForestRegressor(random_state=RANDOM_STATE, n_jobs=1))]),
                {"model__n_estimators": [30], "model__max_depth": [5]},
            ),
            "KNN": (
                Pipeline([("scaler", StandardScaler()), ("model", KNeighborsRegressor())]),
                {"model__n_neighbors": [5, 7]},
            ),
            "SVR": (
                Pipeline([("scaler", StandardScaler()), ("model", SVR())]),
                {"model__C": [1.0], "model__epsilon": [0.02]},
            ),
            "LASSO": (
                Pipeline([("scaler", StandardScaler()), ("model", Lasso(random_state=RANDOM_STATE, max_iter=10000))]),
                {"model__alpha": [0.001, 0.01]},
            ),
        }

    return {
        "Linear Regression": (
            Pipeline([("scaler", StandardScaler()), ("model", LinearRegression())]),
            {"model__fit_intercept": [True]},
        ),
        "Decision Tree": (
            Pipeline([("scaler", StandardScaler()), ("model", DecisionTreeRegressor(random_state=RANDOM_STATE))]),
            {
                "model__max_depth": [3, 4, 5, 6, 8, None],
                "model__min_samples_split": [2, 5, 10],
                "model__min_samples_leaf": [1, 2, 4],
            },
        ),
        "Random Forest": (
            Pipeline([("scaler", StandardScaler()), ("model", RandomForestRegressor(random_state=RANDOM_STATE, n_jobs=-1))]),
            {
                "model__n_estimators": [100, 200, 300],
                "model__max_depth": [4, 6, 8, None],
                "model__min_samples_leaf": [1, 2, 4],
            },
        ),
        "KNN": (
            Pipeline([("scaler", StandardScaler()), ("model", KNeighborsRegressor())]),
            {
                "model__n_neighbors": [3, 5, 7, 9, 11, 15],
                "model__weights": ["uniform", "distance"],
                "model__p": [1, 2],
            },
        ),
        "SVR": (
            Pipeline([("scaler", StandardScaler()), ("model", SVR())]),
            {
                "model__kernel": ["rbf", "linear"],
                "model__C": [0.1, 0.5, 1.0, 5.0, 10.0],
                "model__epsilon": [0.005, 0.01, 0.02, 0.05],
                "model__gamma": ["scale", "auto"],
            },
        ),
        "LASSO": (
            Pipeline([("scaler", StandardScaler()), ("model", Lasso(random_state=RANDOM_STATE, max_iter=20000))]),
            {
                "model__alpha": [1e-5, 1e-4, 5e-4, 1e-3, 5e-3, 1e-2, 5e-2, 0.1],
            },
        ),
    }


def evaluate_predictions(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE, RMSE, and R^2 on continuous target predictions."""
    clipped = np.clip(y_pred, 0.0, 1.0)
    mae = float(mean_absolute_error(y_true, clipped))
    rmse = float(np.sqrt(mean_squared_error(y_true, clipped)))
    r2 = float(r2_score(y_true, clipped))
    return {"test_mae": mae, "test_rmse": rmse, "test_r2": r2}


def compute_global_shap(
    best_model_name: str,
    best_model: Any,
    scaler: StandardScaler,
    X_train: pd.DataFrame,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Compute SHAP background sample and global importance for the serving model."""
    import shap

    rng = np.random.default_rng(RANDOM_STATE)
    bg_size = min(50, len(X_train))
    bg_indices = rng.choice(len(X_train), size=bg_size, replace=False)
    background_raw = X_train.iloc[bg_indices].to_numpy(dtype=np.float64)

    explain_size = min(80, len(X_train))
    ex_indices = rng.choice(len(X_train), size=explain_size, replace=False)
    explain_raw = X_train.iloc[ex_indices].to_numpy(dtype=np.float64)

    def predict_raw(data: np.ndarray) -> np.ndarray:
        df_in = pd.DataFrame(data, columns=FEATURE_COLUMNS)
        if best_model_name == "ANN":
            scaled = scaler.transform(df_in.to_numpy(dtype=np.float32))
            preds = best_model.predict(scaled, verbose=0).reshape(-1)
        else:
            preds = best_model.predict(df_in)
        return np.clip(preds, 0.0, 1.0)

    explainer = shap.KernelExplainer(predict_raw, background_raw)
    shap_vals = explainer.shap_values(explain_raw, nsamples=100, silent=True)
    shap_arr = np.asarray(shap_vals, dtype=np.float64)
    if shap_arr.ndim == 3:
        shap_arr = shap_arr[:, :, 0]

    mean_abs = np.mean(np.abs(shap_arr), axis=0)
    ranking = sorted(
        [
            {"feature": col, "mean_abs_shap": round(float(val), 6)}
            for col, val in zip(FEATURE_COLUMNS, mean_abs)
        ],
        key=lambda item: item["mean_abs_shap"],
        reverse=True,
    )
    payload = {
        "model_name": best_model_name,
        "explainer": "SHAP KernelExplainer (model-agnostic, raw feature space)",
        "background_samples": int(bg_size),
        "explained_samples": int(explain_size),
        "expected_value": round(float(np.ravel(explainer.expected_value)[0]), 6),
        "feature_importance": ranking,
    }
    return background_raw, payload


def plot_model_comparison(results_df: pd.DataFrame, outputs_dir: Path, best_model_name: str) -> None:
    """Save clean university-styled comparison chart across CV RMSE, Test RMSE, and Test R^2."""
    ordered = results_df.sort_values("CV_RMSE_Mean", ascending=True).reset_index(drop=True)
    colors = ["#1B365D" if m == best_model_name else "#6B8299" for m in ordered["Model"]]

    fig, axes = plt.subplots(1, 3, figsize=(15, 5.2))

    axes[0].barh(ordered["Model"], ordered["CV_RMSE_Mean"], xerr=ordered["CV_RMSE_Std"], color=colors, capsize=3)
    axes[0].set_title("5-Fold CV RMSE (Lower is Better)", fontsize=11, fontweight="bold")
    axes[0].set_xlabel("RMSE")
    axes[0].invert_yaxis()
    axes[0].grid(axis="x", linestyle="--", alpha=0.35)

    axes[1].barh(ordered["Model"], ordered["Test_RMSE"], color=colors)
    axes[1].set_title("Held-Out Test RMSE (Lower is Better)", fontsize=11, fontweight="bold")
    axes[1].set_xlabel("RMSE")
    axes[1].invert_yaxis()
    axes[1].grid(axis="x", linestyle="--", alpha=0.35)

    axes[2].barh(ordered["Model"], ordered["Test_R2"], color=colors)
    axes[2].set_title("Held-Out Test R² (Higher is Better)", fontsize=11, fontweight="bold")
    axes[2].set_xlabel("R²")
    axes[2].invert_yaxis()
    axes[2].grid(axis="x", linestyle="--", alpha=0.35)

    fig.suptitle(
        f"AdmitAI Model Comparison (Selected by CV RMSE: {best_model_name})",
        fontsize=13,
        fontweight="bold",
    )
    plt.tight_layout(rect=[0, 0, 1, 0.94])
    fig.savefig(outputs_dir / "model_comparison.png", dpi=150)
    plt.close(fig)


def strip_params(params: dict[str, Any]) -> dict[str, Any]:
    """Remove sklearn pipeline prefix 'model__' for readable reporting."""
    return {re.sub(r"^model__", "", k): v for k, v in params.items()}


def run_training_pipeline(
    dataset_path: Path,
    saved_models_dir: Path,
    outputs_dir: Path,
    fast_mode: bool = False,
    compute_shap: bool = True,
) -> pd.DataFrame:
    """Execute the full end-to-end training, CV selection, evaluation, and artifact saving."""
    set_seeds(RANDOM_STATE)
    saved_models_dir.mkdir(parents=True, exist_ok=True)
    outputs_dir.mkdir(parents=True, exist_ok=True)

    df = load_and_clean_dataset(dataset_path)
    eda_summary = run_eda(df, outputs_dir)

    X = df[FEATURE_COLUMNS].copy()
    y = df[TARGET_COLUMN].copy()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE
    )

    # Fit standalone scaler strictly on X_train for ANN & artifact transparency.
    scaler = StandardScaler()
    scaler.fit(X_train.to_numpy(dtype=np.float32))
    joblib.dump(scaler, saved_models_dir / "scaler.joblib")

    cv = KFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_STATE)
    trained_models: dict[str, Any] = {}
    rows: list[dict[str, Any]] = []
    best_params_map: dict[str, dict[str, Any]] = {}

    # 1. Six scikit-learn models via leak-free pipelines + GridSearchCV on training set.
    specs = build_sklearn_specs(fast_mode=fast_mode)
    scoring = {
        "rmse": "neg_root_mean_squared_error",
        "mae": "neg_mean_absolute_error",
        "r2": "r2",
    }

    for name, (pipeline, param_grid) in specs.items():
        print(f"Training & cross-validating {name}...")
        search = GridSearchCV(
            estimator=pipeline,
            param_grid=param_grid,
            scoring="neg_root_mean_squared_error",
            cv=cv,
            n_jobs=1 if fast_mode else -1,
            refit=True,
        )
        search.fit(X_train, y_train)
        best_est = search.best_estimator_
        best_params = strip_params(search.best_params_)
        best_params_map[name] = best_params

        cv_scores = cross_validate(
            best_est, X_train, y_train, cv=cv, scoring=scoring, n_jobs=1 if fast_mode else -1
        )
        cv_rmse_mean = float(-np.mean(cv_scores["test_rmse"]))
        cv_rmse_std = float(np.std(cv_scores["test_rmse"]))
        cv_mae_mean = float(-np.mean(cv_scores["test_mae"]))
        cv_r2_mean = float(np.mean(cv_scores["test_r2"]))

        test_preds = best_est.predict(X_test)
        test_metrics = evaluate_predictions(y_test.to_numpy(), test_preds)

        model_path = saved_models_dir / MODEL_FILE_SLUGS[name]
        joblib.dump(best_est, model_path)
        trained_models[name] = best_est

        rows.append(
            {
                "Model": name,
                "CV_RMSE_Mean": round(cv_rmse_mean, 6),
                "CV_RMSE_Std": round(cv_rmse_std, 6),
                "CV_MAE_Mean": round(cv_mae_mean, 6),
                "CV_R2_Mean": round(cv_r2_mean, 6),
                "Test_MAE": round(test_metrics["test_mae"], 6),
                "Test_RMSE": round(test_metrics["test_rmse"], 6),
                "Test_R2": round(test_metrics["test_r2"], 6),
                "Best_Params": json.dumps(best_params),
            }
        )

    # 2. Keras ANN tuned via K-Fold CV on the training set.
    print("Training & cross-validating ANN (TensorFlow/Keras)...")
    ann_model, ann_cv = tune_and_train_ann(
        X_train, y_train, cv=cv, seed=RANDOM_STATE, fast_mode=fast_mode
    )
    X_test_scaled = scaler.transform(X_test.to_numpy(dtype=np.float32))
    ann_test_preds = ann_model.predict(X_test_scaled, verbose=0).reshape(-1)
    ann_test_metrics = evaluate_predictions(y_test.to_numpy(), ann_test_preds)

    ann_path = saved_models_dir / MODEL_FILE_SLUGS["ANN"]
    ann_model.save(ann_path)
    trained_models["ANN"] = ann_model
    best_params_map["ANN"] = ann_cv["best_params"]

    rows.append(
        {
            "Model": "ANN",
            "CV_RMSE_Mean": round(ann_cv["cv_rmse_mean"], 6),
            "CV_RMSE_Std": round(ann_cv["cv_rmse_std"], 6),
            "CV_MAE_Mean": round(ann_cv["cv_mae_mean"], 6),
            "CV_R2_Mean": round(ann_cv["cv_r2_mean"], 6),
            "Test_MAE": round(ann_test_metrics["test_mae"], 6),
            "Test_RMSE": round(ann_test_metrics["test_rmse"], 6),
            "Test_R2": round(ann_test_metrics["test_r2"], 6),
            "Best_Params": json.dumps(ann_cv["best_params"]),
        }
    )

    # Select winning model strictly by lowest cross-validation RMSE (NOT test score).
    results_df = pd.DataFrame(rows).sort_values("CV_RMSE_Mean", ascending=True).reset_index(drop=True)
    results_df["Selected_By_CV"] = False
    results_df.loc[0, "Selected_By_CV"] = True
    best_model_name = str(results_df.loc[0, "Model"])
    best_row = results_df.loc[0].to_dict()

    results_df.to_csv(outputs_dir / "model_comparison.csv", index=False)
    plot_model_comparison(results_df, outputs_dir, best_model_name)

    # Compute & save SHAP background data + global importance for the serving model.
    global_shap_payload: dict[str, Any] | None = None
    if compute_shap:
        print(f"Computing global SHAP importance for selected model ({best_model_name})...")
        background_raw, global_shap_payload = compute_global_shap(
            best_model_name, trained_models[best_model_name], scaler, X_train
        )
        np.save(saved_models_dir / "shap_background.npy", background_raw)
        with open(saved_models_dir / "global_shap_importance.json", "w", encoding="utf-8") as fh:
            json.dump(global_shap_payload, fh, indent=2)

    feature_stats = {
        col: {
            "min": round(float(X_train[col].min()), 4),
            "max": round(float(X_train[col].max()), 4),
            "mean": round(float(X_train[col].mean()), 4),
            "std": round(float(X_train[col].std()), 4),
        }
        for col in FEATURE_COLUMNS
    }

    metadata = {
        "best_model_name": best_model_name,
        "best_model_file": MODEL_FILE_SLUGS[best_model_name],
        "best_model_type": "keras" if best_model_name == "ANN" else "sklearn_pipeline",
        "selection_criterion": "Lowest 5-fold CV RMSE on training set (not test score)",
        "random_state": RANDOM_STATE,
        "test_size": TEST_SIZE,
        "cv_folds": CV_FOLDS,
        "dataset_rows": int(df.shape[0]),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "feature_columns": FEATURE_COLUMNS,
        "target_column": TARGET_COLUMN,
        "feature_stats": feature_stats,
        "best_model_metrics": best_row,
        "all_models_files": MODEL_FILE_SLUGS,
        "best_params": best_params_map,
        "eda_summary_file": "eda_summary.json",
        "dataset_file": dataset_path.name,
        "has_global_shap": global_shap_payload is not None,
    }
    with open(saved_models_dir / "model_metadata.json", "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    best_info_lines = [
        f"Best Model (Selected by CV RMSE): {best_model_name}",
        f"Model File: {MODEL_FILE_SLUGS[best_model_name]}",
        f"Model Type: {'keras' if best_model_name == 'ANN' else 'sklearn_pipeline'}",
        f"Selection Criterion: Lowest {CV_FOLDS}-fold CV RMSE on training set",
        f"Dataset: {dataset_path.name} ({eda_summary['rows']} rows; train={len(X_train)}, test={len(X_test)})",
        f"Random Seed: {RANDOM_STATE}",
        f"5-Fold CV RMSE Mean: {best_row['CV_RMSE_Mean']:.6f} (+/- {best_row['CV_RMSE_Std']:.6f})",
        f"5-Fold CV MAE Mean:  {best_row['CV_MAE_Mean']:.6f}",
        f"5-Fold CV R2 Mean:   {best_row['CV_R2_Mean']:.6f}",
        f"Held-Out Test MAE:   {best_row['Test_MAE']:.6f}",
        f"Held-Out Test RMSE:  {best_row['Test_RMSE']:.6f}",
        f"Held-Out Test R2:    {best_row['Test_R2']:.6f}",
        f"Best Params:         {best_row['Best_Params']}",
    ]
    (saved_models_dir / "best_model_info.txt").write_text("\n".join(best_info_lines) + "\n", encoding="utf-8")

    return results_df


def parse_args() -> argparse.Namespace:
    ml_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description="Train AdmitAI regression models on the real dataset.")
    parser.add_argument(
        "--dataset",
        type=Path,
        default=ml_root / "data" / "Admission_Predict_Ver1.1.csv",
        help="Path to real Admission_Predict_Ver1.1.csv",
    )
    parser.add_argument(
        "--saved-models-dir",
        type=Path,
        default=ml_root / "saved_models",
        help="Directory to write saved models and metadata",
    )
    parser.add_argument(
        "--outputs-dir",
        type=Path,
        default=ml_root / "outputs",
        help="Directory to write model_comparison.csv, PNGs, and EDA summary",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        results_df = run_training_pipeline(
            dataset_path=args.dataset,
            saved_models_dir=args.saved_models_dir,
            outputs_dir=args.outputs_dir,
        )
    except FileNotFoundError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"ERROR: Training failed: {exc}", file=sys.stderr)
        return 1

    print("\n=== MODEL COMPARISON (sorted by CV RMSE Mean) ===")
    print(results_df.to_csv(index=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
