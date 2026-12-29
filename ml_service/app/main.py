"""AdmitAI FastAPI microservice.

Called ONLY by the Express backend (not directly by the browser).
Endpoints:
  GET  /health
  POST /predict
  POST /explain
  POST /sop
  GET  /exams/meta
  GET  /exams/check
  POST /exams/check
  GET  /models
  GET  /models/charts/{chart_name}
"""

from __future__ import annotations

import hmac
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from ml_service.app.model_runtime import ModelNotReadyError, ModelRuntime
from ml_service.app.schemas import ExamCheckRequest, PredictionInput, SopRequest
from ml_service.exams.checker import SUPPORTED_EXAMS, check_exam_cutoffs, get_exam_metadata
from ml_service.sop.analyzer import analyze_sop

ML_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ML_ROOT.parent

# Load root .env first, then ml_service/.env overrides if present.
load_dotenv(REPO_ROOT / ".env")
load_dotenv(ML_ROOT / ".env", override=True)


def _resolve_dir(env_name: str, default_path: Path) -> Path:
    val = os.getenv(env_name)
    if not val:
        return default_path
    p = Path(val)
    return p if p.is_absolute() else (REPO_ROOT / p).resolve()


SAVED_MODELS_DIR = _resolve_dir("SAVED_MODELS_DIR", ML_ROOT / "saved_models")
OUTPUTS_DIR = _resolve_dir("OUTPUTS_DIR", ML_ROOT / "outputs")
CUTOFFS_DIR = _resolve_dir("CUTOFFS_DIR", ML_ROOT / "data" / "cutoffs")

ALLOWED_CHARTS = {
    "model_comparison.png",
    "eda_correlation_heatmap.png",
    "eda_distributions.png",
}

runtime = ModelRuntime(saved_models_dir=SAVED_MODELS_DIR, outputs_dir=OUTPUTS_DIR)

app = FastAPI(
    title="AdmitAI ML Service",
    description="Admission prediction, SHAP explainability, local rule-based SOP analysis, and official exam cutoff lookup.",
    version="1.0.0",
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("ML_CORS_ORIGINS", "http://localhost:5000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


def _get_api_key() -> str:
    return os.getenv("ML_SERVICE_API_KEY", "").strip()


def _require_api_key_enabled() -> bool:
    return os.getenv("ML_REQUIRE_API_KEY", "true").strip().lower() in ("1", "true", "yes")


def verify_internal_api_key(
    x_internal_api_key: str | None = Header(default=None, alias="X-Internal-API-Key"),
) -> None:
    """Authenticate internal Express -> FastAPI requests using constant-time comparison."""
    expected = _get_api_key()
    required = _require_api_key_enabled()

    if required and not expected:
        raise HTTPException(
            status_code=503,
            detail="ML service misconfigured: ML_SERVICE_API_KEY is required.",
        )
    if not expected:
        return
    if not x_internal_api_key or not hmac.compare_digest(x_internal_api_key, expected):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: valid X-Internal-API-Key header required.",
        )


@app.get("/health")
def health() -> dict[str, Any]:
    exam_meta = get_exam_metadata(CUTOFFS_DIR)
    return {
        "status": "ok",
        "service": "admitai-ml-service",
        "models_ready": runtime.is_ready(),
        "auth_enforced": bool(_get_api_key()) or _require_api_key_enabled(),
        "cutoffs_available": exam_meta["has_official_data"],
        "cutoff_records": exam_meta["total_records"],
        "supported_exams": list(SUPPORTED_EXAMS),
    }


@app.post("/predict", dependencies=[Depends(verify_internal_api_key)])
def predict(payload: PredictionInput) -> dict[str, Any]:
    try:
        return runtime.predict(payload.to_feature_dict())
    except ModelNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Prediction failed due to an internal model error.") from exc


@app.post("/explain", dependencies=[Depends(verify_internal_api_key)])
def explain(payload: PredictionInput) -> dict[str, Any]:
    try:
        return runtime.explain(payload.to_feature_dict())
    except ModelNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="SHAP explanation failed due to an internal error.") from exc


@app.post("/sop", dependencies=[Depends(verify_internal_api_key)])
def sop(payload: SopRequest) -> dict[str, Any]:
    try:
        return analyze_sop(payload.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/exams/meta", dependencies=[Depends(verify_internal_api_key)])
def exams_meta() -> dict[str, Any]:
    return get_exam_metadata(CUTOFFS_DIR)


@app.get("/exams/check", dependencies=[Depends(verify_internal_api_key)])
def exams_check_get(
    exam: str = Query(..., description="EAMCET, EAPCET, NEET, or PGCET"),
    rank_or_score: float | None = Query(default=None, ge=0, le=5000000),
    metric_mode: str = Query(default="rank"),
    institution: str | None = Query(default=None, max_length=200),
    course: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=80),
    gender: str | None = Query(default=None, max_length=40),
    round_name: str | None = Query(default=None, alias="round", max_length=80),
    year: int | None = Query(default=None, ge=2000, le=2030),
    limit: int = Query(default=100, ge=1, le=500),
) -> dict[str, Any]:
    try:
        return check_exam_cutoffs(
            cutoffs_dir=CUTOFFS_DIR,
            exam=exam,
            rank_or_score=rank_or_score,
            metric_mode=metric_mode,
            institution=institution,
            course=course,
            category=category,
            gender=gender,
            round_name=round_name,
            year=year,
            limit=limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/exams/check", dependencies=[Depends(verify_internal_api_key)])
def exams_check_post(payload: ExamCheckRequest) -> dict[str, Any]:
    try:
        return check_exam_cutoffs(
            cutoffs_dir=CUTOFFS_DIR,
            exam=payload.exam,
            rank_or_score=payload.rank_or_score,
            metric_mode=payload.metric_mode,
            institution=payload.institution,
            course=payload.course,
            category=payload.category,
            gender=payload.gender,
            round_name=payload.round,
            year=payload.year,
            limit=payload.limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/models", dependencies=[Depends(verify_internal_api_key)])
def models() -> dict[str, Any]:
    return runtime.get_models_summary()


@app.get("/models/charts/{chart_name}", dependencies=[Depends(verify_internal_api_key)])
def model_chart(chart_name: str) -> FileResponse:
    # Strict allowlist prevents any path traversal attempt.
    if chart_name not in ALLOWED_CHARTS:
        raise HTTPException(status_code=404, detail="Chart not found.")
    chart_path = (OUTPUTS_DIR / chart_name).resolve()
    if chart_path.parent != OUTPUTS_DIR.resolve() or not chart_path.exists():
        raise HTTPException(status_code=404, detail="Chart artifact has not been generated yet.")
    return FileResponse(chart_path, media_type="image/png")
