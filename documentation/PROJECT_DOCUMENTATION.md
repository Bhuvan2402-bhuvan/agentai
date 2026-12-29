# AdmitAI — Project Documentation

**Delivered by:** YD Solution  
**Project Type:** Final-Year Engineering Project  
**Selected Serving Model:** `LASSO` (`alpha=0.0005`, `sklearn_pipeline`, selected strictly by 5-fold CV RMSE)

---

## 1. System Architecture

AdmitAI uses a strict three-tier architecture. The browser communicates **only** with the Express API gateway; Express authenticates every internal request to FastAPI using a shared secret (`X-Internal-API-Key`).

```mermaid
flowchart LR
    U["Browser (React + Vite + Recharts)"] -->|HTTPS + JWT| E["Express API Gateway (Node.js + Zod)"]
    E -->|Mongoose| M[("MongoDB Atlas (admitai)")]
    E -->|X-Internal-API-Key| F["FastAPI ML Service (Python 3.11)"]
    F --> L["Saved LASSO Model + Scaler"]
    F --> S["SHAP KernelExplainer"]
    F --> SOP["Local Rule-Based SOP Analyzer"]
    F --> EX["Official Cutoff CSV Lookup"]
```

---

## 2. Modules

| Module | Location | Responsibility |
|---|---|---|
| React Portal | `frontend/src/pages/` | 13 pages (Landing, Register, Login, Dashboard, Profile, Predictor, Results, SOP Analyzer, Exam Checker, History, PDF Reports, Admin, Model Comparison) in a deep-navy/ivory university portal theme with plain CSS and Recharts (`isAnimationActive={false}`). |
| PDF Exporter | `frontend/src/services/pdfExport.js` | Client-side `jsPDF` + `jsPDF-AutoTable` report generator including a native vector diverging SHAP bar chart (green positive, red negative). |
| Express Gateway | `backend/src/` | JWT auth (`HS256`, bcrypt 12 rounds), Zod validation on every endpoint, rate limiting, `helmet`, CORS allowlist, ownership & admin RBAC checks, cold-start timeouts/retries, and FastAPI proxy routes. |
| ML Training Pipeline | `ml_service/training/train_models.py` | Loads real `Admission_Predict_Ver1.1.csv`, strips header whitespace, drops `Serial No.`, runs EDA, 80/20 split (`seed=42`), leak-free `StandardScaler` inside CV, tunes 7 models, saves all artifacts + `AdmitAI_Training.ipynb`. |
| FastAPI Serving App | `ml_service/app/` | Endpoints `/health` (public minimal liveness), `/predict`, `/explain`, `/sop`, `/exams/meta`, `/exams/check`, `/models`, and allowlisted `/models/charts/{chart_name}` protected by constant-time `X-Internal-API-Key`. |
| SOP Analyzer | `ml_service/sop/analyzer.py` | Local, deterministic rule-based evaluator for length, structure, and completeness with minimum length caps (`<150w → max 2.0`, `150–249w → max 3.0`, `250–349w → max 3.5`). Advisory only. |
| Exam Cutoff Checker | `ml_service/exams/checker.py` | Separate CSV lookup loaded with **144 verified AP EAPCET (BiPC) 2024 Final-round pharmacy records** (`ap_eapcet_bipc_2024_final.csv`, 4 institutions, 2 courses, 9 categories, 2 genders, official APSCHE PDF source URL). Returns `"Official data not available"` for unloaded exams (EAMCET, NEET, PGCET, engineering); never uses ML or fabricated rows. |

---

## 3. Methodology & Dataset

- **Dataset:** `Admission_Predict_Ver1.1.csv` — **500 rows**, 7 numeric/binary features + continuous target `Chance of Admit`, **0 missing values**, **0 duplicates**.
- **Train/Test Split:** Fixed single split — 400 training rows (80%), 100 held-out test rows (20%), `RANDOM_STATE = 42`.
- **Leakage Prevention:** `StandardScaler` fitted strictly on training data (inside scikit-learn `Pipeline` during CV and per-fold inside Keras ANN CV).
- **Model Selection:** Ranked strictly by **lowest 5-fold cross-validation RMSE on the training set** — held-out test scores were used only for final reporting.

### Descriptive Summary (`eda_summary.json`)
| Feature | Mean | Std | Min | Max | Pearson *r* with Target |
|---|---:|---:|---:|---:|---:|
| `CGPA` | 8.5764 | 0.6048 | 6.80 | 9.92 | **0.8824** |
| `GRE Score` | 316.4720 | 11.2951 | 290.00 | 340.00 | **0.8104** |
| `TOEFL Score` | 107.1920 | 6.0819 | 92.00 | 120.00 | **0.7922** |
| `University Rating` | 3.1140 | 1.1435 | 1.00 | 5.00 | 0.6901 |
| `SOP` | 3.3740 | 0.9910 | 1.00 | 5.00 | 0.6841 |
| `LOR` | 3.4840 | 0.9254 | 1.00 | 5.00 | 0.6454 |
| `Research` | 0.5600 | 0.4969 | 0.00 | 1.00 | 0.5459 |
| `Chance of Admit` | 0.7217 | 0.1411 | 0.34 | 0.97 | 1.0000 |

---

## 4. Measured Results

### Model Comparison (`ml_service/outputs/model_comparison.csv`)
| Model | CV RMSE Mean | CV RMSE Std | CV MAE Mean | CV R² Mean | Test MAE | Test RMSE | Test R² | Selected |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **LASSO** | **0.060009** | 0.007355 | 0.043219 | **0.813101** | 0.042615 | **0.060832** | **0.819044** | **Yes (CV)** |
| Linear Regression | 0.060058 | 0.007326 | 0.043289 | 0.812743 | 0.042723 | 0.060866 | 0.818843 | No |
| SVR | 0.060179 | 0.007405 | 0.043524 | 0.811924 | 0.042855 | 0.061794 | 0.813276 | No |
| ANN (Keras MLP) | 0.062200 | 0.008049 | 0.046199 | 0.797531 | 0.044941 | 0.063500 | 0.802824 | No |
| Random Forest | 0.062506 | 0.009406 | 0.044974 | 0.796319 | 0.042327 | 0.064011 | 0.799635 | No |
| KNN | 0.063750 | 0.008225 | 0.045641 | 0.788301 | 0.047034 | 0.066497 | 0.783770 | No |
| Decision Tree | 0.067619 | 0.008129 | 0.049384 | 0.762605 | 0.045093 | 0.067578 | 0.776686 | No |

Best hyperparameters: `LASSO {"alpha": 0.0005}`, `Linear Regression {"fit_intercept": true}`, `SVR {"C": 10.0, "epsilon": 0.05, "gamma": "scale", "kernel": "linear"}`, `ANN {"hidden_units": [64, 32], "dropout_rate": 0.1, "learning_rate": 0.001, "l2_reg": 0.0001, "batch_size": 16, "epochs": 99}`, `Random Forest {"max_depth": 6, "min_samples_leaf": 2, "n_estimators": 200}`, `KNN {"n_neighbors": 15, "p": 1, "weights": "distance"}`, `Decision Tree {"max_depth": 4, "min_samples_leaf": 4, "min_samples_split": 10}`.

### Global SHAP Importance (`LASSO`, `KernelExplainer`, 50 background / 80 explained, baseline `71.03%`)
| Feature | Mean \|SHAP\| | Percentage Points |
|---|---:|---:|
| `CGPA` | 0.051405 | **5.14 pp** |
| `GRE Score` | 0.021761 | **2.18 pp** |
| `TOEFL Score` | 0.015299 | **1.53 pp** |
| `LOR` | 0.012534 | **1.25 pp** |
| `Research` | 0.011719 | **1.17 pp** |
| `University Rating` | 0.002082 | 0.21 pp |
| `SOP` | 0.001200 | 0.12 pp |

### Runtime Footprint & Verification
- **Clean serving venv (`requirements-serve.txt`):** 35 packages, **no TensorFlow**, Python RSS after `/explain` **`209.9 MB`** (fits Render 512 MB free tier with ~300 MB headroom).
- **Full venv runtime:** Startup `90.6 MB`, after `/predict` `155.0 MB` (cold `1,988 ms`, warm median `30.2 ms`), after `/explain` `221.6 MB` (cold `1,501 ms`, warm runs `9–20 ms`).
- **Saved models directory:** `1.52 MB`.
- **Automated tests:**
  - `pytest ml_service/tests`: 11/11 passed (including shared-secret `401`/`200` and short keyword-stuffed SOP cap tests).
  - `backend npm test`: 4/4 passed.
  - Cross-student isolation & admin RBAC suite: 26/26 passed (`401` unauth, `403` cross-user/admin, `404` spoofed report link, role injection blocked, chart traversal blocked).
  - Isolated `agent-browser` E2E: all 12 flows passed with `0` console errors, PDF download visually verified (both positive green & negative red diverging SHAP vector charts), and `390×844` mobile layout verified with no horizontal overflow.

---

## 5. Known Limitations
1. **Small dataset (500 rows):** `Admission_Predict_Ver1.1.csv` contains 500 historical entries; predictions may generalize poorly to underrepresented programs, scales, or recent admissions cycles.
2. **Uncalibrated estimate:** Regression outputs are clipped to `[0, 1]` and displayed as *"estimated chance of admit"* — they are **not** calibrated probabilities or guarantees of admission.
3. **Rule-based SOP scoring can still be gamed:** Length caps (`<150w → 2.0`, `150–249w → 3.0`, `250–349w → 3.5`) stop short keyword-stuffed essays from inflating ratings, but longer keyword-rich drafts can still score highly without strong prose, originality, or narrative coherence.
4. **Partial exam cutoff coverage:** Currently loaded with **144 official AP EAPCET (BiPC) 2024 Final-round pharmacy rows** (`4` institutions: Chalapathi, Hindu College of Pharmacy, Nirmala Coll. of Pharm, Vignan Pharmacy College; `2` courses: `Pharm.D (PDB)`, `B.Pharmacy (PHB)`; `9` categories × `2` genders; source PDF on `eapcet-sche.aptonline.in`). **Not loaded yet:** AP EAPCET engineering/MPC, TS EAMCET, NEET, and PGCET — queries for those return `"Official data not available"`.
5. **Cold starts on free hosting:** Render free tier sleeps after 15 minutes idle (~50–60s wake-up), handled via extended timeouts, GET retry, and UI waking-up banners.

### Future Work
- **Expand official exam cutoff coverage:** Source, validate, and ingest verified official CSV cutoff records for AP EAPCET engineering/MPC, EAMCET, NEET, PGCET, and additional colleges/years (with official source URLs).
- Expand graduate admission modeling with larger multi-year datasets and explicit probability calibration.
- Replace or augment rule-based SOP heuristics with privacy-preserving NLP evaluation.

---

## 6. Key Screenshots
- Landing Portal: [01_landing.png](screenshots/01_landing.png)
- Model Comparison: [02_model_comparison.png](screenshots/02_model_comparison.png)
- Exam Checker (Empty Official Data): [03_exam_checker.png](screenshots/03_exam_checker.png)
- SOP Analyzer (Short Draft Cap): [04_sop_capped.png](screenshots/04_sop_capped.png)
- Results (Strong Profile, Positive SHAP): [05_results_strong.png](screenshots/05_results_strong.png)
- Results (Weak Profile, Negative SHAP): [06_results_weak_negative_shap.png](screenshots/06_results_weak_negative_shap.png)
- Admin Console: [07_admin_dashboard.png](screenshots/07_admin_dashboard.png)
- Mobile Layouts (`390×844`): [Predictor](screenshots/08_mobile_predictor.png) · [SOP](screenshots/09_mobile_sop.png) · [Results](screenshots/10_mobile_results.png)
