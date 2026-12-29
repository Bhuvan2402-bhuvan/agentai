"""API validation and pipeline SMOKE tests (synthetic data strictly in tmp_path).

NEVER writes synthetic data to ml_service/outputs/, ml_service/saved_models/, or data/.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from ml_service.app.main import app
from ml_service.app.model_runtime import ModelRuntime
from ml_service.training.train_models import (
    FEATURE_COLUMNS,
    TARGET_COLUMN,
    load_and_clean_dataset,
    run_training_pipeline,
)


def test_real_dataset_missing_raises_file_not_found(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="refuses to generate synthetic fallback"):
        load_and_clean_dataset(tmp_path / "Admission_Predict_Ver1.1.csv")


def test_api_endpoints_without_trained_artifacts(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ML_SERVICE_API_KEY", "test-internal-shared-secret-key-123456")
    monkeypatch.setenv("ML_REQUIRE_API_KEY", "true")
    headers = {"X-Internal-API-Key": "test-internal-shared-secret-key-123456"}
    client = TestClient(app)

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"
    assert r_health.json()["auth_enforced"] is True

    # Missing or invalid shared secret rejected with 401
    assert client.post("/sop", json={"text": "x" * 30}).status_code == 401
    assert client.get("/models", headers={"X-Internal-API-Key": "wrong-key"}).status_code == 401
    assert client.post("/exams/check", json={"exam": "EAPCET"}).status_code == 401

    r_sop = client.post(
        "/sop",
        headers=headers,
        json={
            "text": (
                "My undergraduate degree in engineering gave me strong coursework and GPA. "
                "I completed a research project in a lab and built a prototype during my internship. "
                "My long-term career goal is to contribute to industry and academia. "
                "This university program and faculty align with my specialization interests."
            )
        },
    )
    assert r_sop.status_code == 200
    assert r_sop.json()["advisory"] is True

    r_exam = client.post("/exams/check", headers=headers, json={"exam": "EAPCET", "rank_or_score": 5000})
    assert r_exam.status_code == 200
    assert "Official data not available" in r_exam.json()["message"]

    # Input validation check: invalid GRE score rejected
    r_bad = client.post(
        "/predict",
        headers=headers,
        json={
            "gre_score": 999,
            "toefl_score": 110,
            "university_rating": 4,
            "sop": 4.0,
            "lor": 4.0,
            "cgpa": 8.5,
            "research": 1,
        },
    )
    assert r_bad.status_code == 422

    # Input validation check: non-half-step SOP rejected
    r_bad_step = client.post(
        "/predict",
        headers=headers,
        json={
            "gre_score": 320,
            "toefl_score": 110,
            "university_rating": 4,
            "sop": 4.3,
            "lor": 4.0,
            "cgpa": 8.5,
            "research": 1,
        },
    )
    assert r_bad_step.status_code == 422

    # Path traversal blocked on chart endpoint
    r_trav = client.get("/models/charts/..%2Fsaved_models%2Fmodel_metadata.json", headers=headers)
    assert r_trav.status_code in (404, 400)


def test_training_pipeline_smoke_only_synthetic_in_tmp_path(tmp_path: Path) -> None:
    """SMOKE TEST ONLY: verifies all 7 models, Keras ANN, scaler, and SHAP run cleanly."""
    rng = np.random.default_rng(7)
    n = 60
    gre = rng.integers(290, 341, size=n)
    toefl = rng.integers(92, 121, size=n)
    rating = rng.integers(1, 6, size=n)
    sop = rng.choice([1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], size=n)
    lor = rng.choice([1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], size=n)
    cgpa = np.round(rng.uniform(7.0, 9.9, size=n), 2)
    research = rng.integers(0, 2, size=n)

    chance = np.clip(
        0.002 * (gre - 290) + 0.003 * (toefl - 90) + 0.02 * rating + 0.015 * sop + 0.015 * lor
        + 0.11 * (cgpa - 7.0) + 0.03 * research + rng.normal(0, 0.02, size=n) + 0.18,
        0.34,
        0.97,
    )

    smoke_csv = tmp_path / "SMOKE_TEST_ONLY.csv"
    df_smoke = pd.DataFrame(
        {
            "Serial No.": np.arange(1, n + 1),
            "GRE Score": gre,
            "TOEFL Score": toefl,
            "University Rating": rating,
            "SOP": sop,
            "LOR ": lor,  # trailing space intentionally mirrors Kaggle dataset quirk
            "CGPA": cgpa,
            "Research": research,
            "Chance of Admit ": chance,  # trailing space intentionally mirrors Kaggle dataset quirk
        }
    )
    df_smoke.to_csv(smoke_csv, index=False)

    saved_dir = tmp_path / "saved_models"
    outputs_dir = tmp_path / "outputs"
    results = run_training_pipeline(
        dataset_path=smoke_csv,
        saved_models_dir=saved_dir,
        outputs_dir=outputs_dir,
        fast_mode=True,
        compute_shap=True,
    )

    assert len(results) == 7
    assert int(results["Selected_By_CV"].sum()) == 1
    assert (outputs_dir / "model_comparison.csv").exists()
    assert (outputs_dir / "model_comparison.png").exists()
    assert (saved_dir / "best_model_info.txt").exists()
    assert (saved_dir / "ann_model.keras").exists()
    assert (saved_dir / "scaler.joblib").exists()
    assert (saved_dir / "global_shap_importance.json").exists()

    # Reload via ModelRuntime and run predict + explain
    rt = ModelRuntime(saved_models_dir=saved_dir, outputs_dir=outputs_dir)
    sample = {
        "GRE Score": 320.0,
        "TOEFL Score": 110.0,
        "University Rating": 4.0,
        "SOP": 4.0,
        "LOR": 4.0,
        "CGPA": 8.8,
        "Research": 1.0,
    }
    pred = rt.predict(sample)
    assert 0.0 <= pred["estimated_chance_percent"] <= 100.0
    assert pred["label"] == "Estimated chance of admit"

    exp = rt.explain(sample)
    assert len(exp["individual_contributions"]) == len(FEATURE_COLUMNS)
    assert len(exp["global_importance"]) == len(FEATURE_COLUMNS)
