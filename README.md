# AdmitAI — University Admission Prediction Portal

Delivered by **YD Solution** (Final-Year Project).

AdmitAI is a full-stack graduate admission estimation portal combining:
- Seven cross-validated regression models (`Linear Regression`, `Decision Tree`, `Random Forest`, `KNN`, `SVR`, `LASSO`, and TensorFlow/Keras `ANN`) trained on the real 500-row `Admission_Predict_Ver1.1.csv` dataset and selected strictly by 5-fold CV RMSE.
- **Model-agnostic SHAP** explanations (individual + overall feature importance) for the serving model (**`LASSO`**, `alpha=0.0005`, 5-fold CV RMSE `0.060009`, test R² `0.819044`).
- Local, transparent rule-based **SOP Analyzer** with minimum length caps (`<150w → max 2.0`, `150–249w → max 3.0`, `250–349w → max 3.5`) returning an **advisory** `1.0–5.0` rating in `0.5` steps.
- Separate CSV-backed **Exam Cutoff Checker** loaded with **144 official AP EAPCET (BiPC) 2024 Final-round pharmacy rows** across 4 colleges (source-linked to APSCHE PDF). Queries for EAMCET, NEET, PGCET, and AP EAPCET engineering return `"Official data not available"` — never uses the ML model or fabricated rows.
- JWT authentication (`HS256` + bcrypt), role-based access control, prediction/SOP history, persisted report snapshots with client-side PDF export (including vector diverging SHAP bar charts), admin console, and Express-to-FastAPI shared-secret authentication (`X-Internal-API-Key`).

## Architecture
```text
Browser (React + Vite + Recharts + plain CSS)
   └──► Express API + MongoDB/Mongoose (JWT auth, validation, rate limits)
           └──► FastAPI ML Service (X-Internal-API-Key required)
```
The browser communicates **only** with Express.

## Repository Structure
- `frontend/` — React 18 (Vite), Recharts, jsPDF + jsPDF-AutoTable, plain CSS, `vercel.json`
- `backend/` — Node.js, Express, Mongoose, Zod validation, JWT auth, FastAPI gateway
- `ml_service/`
  - `data/` — real `Admission_Predict_Ver1.1.csv` (and `cutoffs/` for verified official exam CSVs)
  - `training/` — `train_models.py`, `verify_saved_models.py`, `AdmitAI_Training.ipynb`
  - `saved_models/` — all 7 trained models, `scaler.joblib`, `model_metadata.json`, `best_model_info.txt`, SHAP background & global importance
  - `outputs/` — `model_comparison.csv`, `model_comparison.png`, EDA charts & `eda_summary.json`
  - `sop/` — local rule-based SOP analyzer with length caps
  - `exams/` — official CSV cutoff lookup
  - `app/` — FastAPI microservice (`/health`, `/predict`, `/explain`, `/sop`, `/exams/*`, `/models`)
  - `requirements.txt` (full training) & `requirements-serve.txt` (slim serving, no TensorFlow)
  - `tests/` — pytest unit & smoke tests
- `documentation/` — docs, research paper draft, PPTX deck, Postman collection, deployment guide, screenshots
- `render.yaml` — Render free-tier Blueprint (`admitai-ml` + `admitai-api`)

---

## Local Setup (Tested from a Fresh Clone)

### Prerequisites
- **Node.js** 18+ (tested on v26.13.0)
- **Python** 3.10–3.12 (tested on 3.11.15; use 3.10–3.12 for TensorFlow training)
- **MongoDB** local instance or **MongoDB Atlas** free cluster URI

### 1. Clone & Configure `.env`
```powershell
git clone <your-private-repo-url> admitai
cd admitai
Copy-Item .env.example .env
```
Edit root `.env` and fill in:
```powershell
# Generate strong random secrets locally:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ML_SERVICE_API_KEY
```
Set `MONGODB_URI`, `JWT_SECRET`, `ML_SERVICE_API_KEY`, `ML_REQUIRE_API_KEY=true`, and (optional) `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (min 8 chars). **Never commit `.env`.**

### 2. Python ML Service
For **serving** the already-trained `LASSO` model (slim, no TensorFlow, ~210 MB RSS):
```powershell
python -m venv ml_service\.venv
.\ml_service\.venv\Scripts\python.exe -m pip install -r ml_service\requirements-serve.txt
```
*(To retrain all 7 models including the Keras ANN, install `ml_service\requirements.txt` instead and run `.\ml_service\.venv\Scripts\python.exe ml_service\training\train_models.py`.)*

Verify saved artifacts in a fresh process (prints `model_comparison.csv` verbatim):
```powershell
.\ml_service\.venv\Scripts\python.exe ml_service\training\verify_saved_models.py
```

Start FastAPI:
```powershell
.\ml_service\.venv\Scripts\python.exe -m uvicorn ml_service.app.main:app --host 127.0.0.1 --port 8000
```

### 3. Express Backend
```powershell
cd backend
npm ci
npm test                 # runs Zod validator unit tests
npm run seed:admin       # optional: creates/updates admin from .env
npm start                # runs on http://localhost:5000
```

### 4. React Frontend
```powershell
cd frontend
npm ci
npm run build            # verifies production build
npm run dev              # runs on http://localhost:5173
```

### 5. Running Tests
```powershell
# Backend unit tests
cd backend; npm test

# Python ML/SOP/Exam/API tests (full venv required for Keras smoke test)
.\ml_service\.venv\Scripts\python.exe -m pytest ml_service\tests -v
```

### 6. Postman Collection
Import both files from `documentation/`:
- `documentation/AdmitAI.postman_collection.json` (9 folders, 23 requests; auto-captures `token`, `predictionId`, `sopAnalysisId`, `reportId`)
- `documentation/AdmitAI.postman_environment.example.json` (set `userPassword` locally in Postman)

---

## Documentation & Handover
- [Project Documentation](documentation/PROJECT_DOCUMENTATION.md)
- [Research Paper Draft](documentation/RESEARCH_PAPER_DRAFT.md)
- [Presentation Outline](documentation/PRESENTATION_OUTLINE.md) & `documentation/AdmitAI_Presentation.pptx`
- [Deployment Guide (Vercel, Render, Atlas)](documentation/DEPLOYMENT.md)

## Known Limitations & Disclaimer
- Outputs are reported as an **estimated chance of admit** for guidance only — **not** calibrated probabilities or admission guarantees.
- Trained on a **500-row** historical dataset (`Admission_Predict_Ver1.1.csv`); generalization outside similar applicant profiles is limited.
- Local rule-based SOP scoring checks length, structure, and keyword cues with length caps, but can still be gamed by long keyword-heavy text and does not assess prose quality.
- Official cutoff coverage is currently limited to **144 AP EAPCET (BiPC) 2024 Final-round pharmacy rows** (4 institutions, 2 courses: `Pharm.D (PDB)` and `B.Pharmacy (PHB)`, 9 categories, 2 genders). AP EAPCET engineering, EAMCET, NEET, and PGCET official CSVs are not yet loaded and return **"Official data not available"** (future work).
