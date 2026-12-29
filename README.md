# AdmitAI — University Admission Prediction Portal

Delivered by **YD Solution** (Final-Year Project).

AdmitAI is a full-stack graduate admission estimation web application featuring:
- Seven cross-validated regression models (Linear Regression, Decision Tree, Random Forest, KNN, SVR, LASSO, and TensorFlow/Keras ANN) selected strictly by 5-fold CV RMSE on the real dataset.
- Model-agnostic **SHAP** explanations (individual + overall importance) for the serving model.
- Local, transparent, rule-based **SOP Analyzer** returning an advisory rating (`1.0`–`5.0` in `0.5` steps), strengths, weaknesses, and suggestions.
- Separate CSV-backed **Official Exam Cutoff Checker** for EAMCET/EAPCET, NEET, and PGCET (never uses the ML model; never fabricates missing records).
- JWT authentication with bcrypt password hashing, user profiles, prediction history, client-side PDF report generation backed by persisted report snapshots, model comparison page, and an admin console.

## Architecture
`Browser (React + Recharts + plain CSS)` → `Express API + MongoDB/Mongoose` → `FastAPI ML Service`

The browser communicates **only** with Express.

## Directory Structure
- `frontend/` — React (Vite), Recharts, plain modern CSS, jsPDF report exporter
- `backend/` — Node.js, Express, JWT, Zod validation, Mongoose models, FastAPI gateway
- `ml_service/`
  - `data/` — place real `Admission_Predict_Ver1.1.csv` here
  - `data/cutoffs/` — place verified official exam cutoff CSVs here
  - `training/` — `train_models.py`, `verify_saved_models.py`, `AdmitAI_Training.ipynb`
  - `saved_models/` — trained models, `scaler.joblib`, `model_metadata.json`, `best_model_info.txt`
  - `outputs/` — `model_comparison.csv`, `model_comparison.png`, EDA charts & summary
  - `sop/` — local rule-based SOP analyzer
  - `exams/` — official exam cutoff CSV lookup
  - `app/` — FastAPI app (`/health`, `/predict`, `/explain`, `/sop`, `/exams/check`, `/models`)
  - `tests/` — pytest unit & smoke tests
- `documentation/` — final handover documents

## Quick Start (Local)

### 1. Environment Variables
Copy `.env.example` to `.env` and fill in strong secrets (`JWT_SECRET`, `MONGODB_URI`, optional admin seed vars).

### 2. Python ML Service (Python 3.10–3.12)
```powershell
# Using the existing venv at ml_service/.venv
.\ml_service\.venv\Scripts\python.exe -m pip install -r ml_service/requirements.txt

# Place real dataset at ml_service/data/Admission_Predict_Ver1.1.csv, then train:
.\ml_service\.venv\Scripts\python.exe ml_service/training/train_models.py

# Fresh-process reload verification & exact CSV print:
.\ml_service\.venv\Scripts\python.exe ml_service/training/verify_saved_models.py

# Start FastAPI:
.\ml_service\.venv\Scripts\python.exe -m uvicorn ml_service.app.main:app --host 127.0.0.1 --port 8000
```

### 3. Express Backend
```powershell
cd backend
npm install
npm run seed:admin   # optional: requires SEED_ADMIN_* vars in .env
npm run dev
```

### 4. React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Disclaimer
Outputs represent an **estimated chance of admit** for guidance only — not a calibrated probability or a guarantee of admission. Exam cutoff checks return **"Official data not available"** whenever no verified official CSV row matches the query.
