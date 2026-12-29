# AdmitAI: Interpretable Graduate Admission Estimation with Cross-Validated Regression, SHAP Explanations, and Rule-Based SOP Advisory

**Authors:** YD Solution (Final-Year Project Team)  
**Draft Status:** Handover Draft (all empirical values measured directly from repository outputs)

---

## Abstract
Prospective graduate applicants often rely on anecdotal forums when assessing how academic metrics relate to admission competitiveness. We present **AdmitAI**, a full-stack web application that combines seven cross-validated regression models, model-agnostic **SHapley Additive exPlanations (SHAP)**, a transparent local rule-based Statement of Purpose (SOP) advisory tool, and a separate CSV-backed lookup for official Indian entrance exam cutoffs (EAMCET/EAPCET, NEET, and PGCET). Evaluated on the real 500-record `Admission_Predict_Ver1.1.csv` dataset with a fixed 80/20 split (`seed=42`) and training-only preprocessing, **LASSO regression** (`alpha = 0.0005`) achieved the lowest 5-fold cross-validation RMSE (**0.060009 ± 0.007355**, CV R² **0.813101**) and held-out test metrics of MAE **0.042615**, RMSE **0.060832**, and R² **0.819044**, outperforming non-linear baselines including a regularized Keras ANN (test RMSE 0.063500) and Random Forest (test RMSE 0.064011). Because LASSO is selected automatically by cross-validation, the serving microservice runs without TensorFlow inside **209.9 MB RSS**, fitting comfortably within free-tier 512 MB cloud hosting limits. We explicitly document four key limitations: small dataset size (500 rows), uncalibrated regression estimates, residual gameability of rule-based SOP scoring, and partial official exam cutoff coverage (currently **144 AP EAPCET BiPC 2024 pharmacy rows** across 4 institutions; EAMCET, NEET, PGCET, and engineering cutoffs remain unloaded).

---

## 1. Introduction
Graduate admissions evaluation involves both quantitative indicators (standardized test scores, GPA) and qualitative factors (SOP, letters of recommendation, research fit). Existing student calculators frequently present opaque percentages without explaining feature contributions, mix incompatible Indian entrance-exam rank lookups into regression models, or depend on paid external LLM APIs.

AdmitAI addresses these gaps through four engineering principles:
1. **Leak-free empirical model selection:** All preprocessing and hyperparameter tuning run strictly inside training cross-validation folds; model choice uses CV RMSE rather than held-out test scores.
2. **Faithful local and global explainability:** Model-agnostic SHAP explains the exact model serving production predictions [2].
3. **Zero-cost, auditable SOP feedback:** Local deterministic rules score length, structure, and completeness with explicit length caps rather than external LLM APIs.
4. **Strict separation of official cutoffs:** EAMCET/EAPCET, NEET, and PGCET cutoffs are read strictly from verified CSV files, displaying *"Official data not available"* whenever records are absent.

---

## 2. Related Work
Acharya, Armaan, and Antony [1] introduced the graduate admissions regression benchmark dataset and compared Linear Regression, SVR, Decision Tree, and Random Forest regressors, finding strong predictive influence from CGPA, GRE, and TOEFL scores. Tibshirani [3] introduced the Least Absolute Shrinkage and Selection Operator (LASSO), which applies an $L_1$ penalty to shrink coefficients and improve out-of-sample stability on collinear predictors. To explain predictions consistently across linear and non-linear models, Lundberg and Lee [2] unified additive feature attribution approaches under **SHAP**, proposing `KernelExplainer` as a model-agnostic approximation of Shapley values. Scikit-learn [4] provides the standardized pipeline and cross-validation abstractions used to prevent data leakage in our experiments.

---

## 3. Dataset and Preprocessing
We use the real `Admission_Predict_Ver1.1.csv` dataset introduced by Acharya et al. [1]:
- **Size:** 500 applicant records, 7 input features (`GRE Score`, `TOEFL Score`, `University Rating`, `SOP`, `LOR`, `CGPA`, `Research`), and continuous target `Chance of Admit` (range `[0.34, 0.97]`, mean `0.7217`, std `0.1411`).
- **Cleaning:** Column names were stripped of trailing whitespace (notably `LOR ` and `Chance of Admit `), and `Serial No.` was dropped. There were **0 missing values** and **0 duplicate rows**.
- **Feature-target Pearson correlations:** `CGPA` (`0.8824`), `GRE Score` (`0.8104`), `TOEFL Score` (`0.7922`), `University Rating` (`0.6901`), `SOP` (`0.6841`), `LOR` (`0.6454`), and `Research` (`0.5459`).
- **Splitting & Scaling:** One fixed 80/20 split (`seed=42`, 400 train / 100 test). `StandardScaler` was fitted strictly on training data—wrapped inside scikit-learn `Pipeline` objects during 5-fold CV and fitted per fold during Keras ANN CV.

---

## 4. Experimental Setup
Seven regression models were tuned using 5-fold shuffled CV (`seed=42`) on the 400 training rows:
- **Linear Regression** (`fit_intercept=True`)
- **LASSO** (`alpha ∈ {1e-5, …, 0.1}`)
- **SVR** (`kernel ∈ {rbf, linear}`, `C ∈ {0.1, …, 10}`, `epsilon ∈ {0.005, …, 0.05}`, `gamma ∈ {scale, auto}`)
- **KNN** (`n_neighbors ∈ {3, …, 15}`, `weights ∈ {uniform, distance}`, `p ∈ {1, 2}`)
- **Decision Tree** (`max_depth`, `min_samples_split`, `min_samples_leaf`)
- **Random Forest** (`n_estimators ∈ {100, 200, 300}`, `max_depth`, `min_samples_leaf`)
- **ANN (Keras MLP)** tuned over three regularized architectures (`(32,16)` and `(64,32)` with dropout and L2 regularization) using early stopping on validation MSE.

Model selection minimized **mean 5-fold CV RMSE**. Predictions were clipped to `[0, 1]` and evaluated on the held-out 100-row test set using MAE, RMSE, and $R^2$.

---

## 5. Results and Discussion

### 5.1 Model Benchmark
Table 1 reports measured cross-validation and held-out test metrics across all seven models.

| Model | CV RMSE (Mean ± Std) | CV MAE | CV R² | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|---:|
| **LASSO** *(selected)* | **0.060009 ± 0.007355** | 0.043219 | **0.813101** | 0.042615 | **0.060832** | **0.819044** |
| Linear Regression | 0.060058 ± 0.007326 | 0.043289 | 0.812743 | 0.042723 | 0.060866 | 0.818843 |
| SVR (linear) | 0.060179 ± 0.007405 | 0.043524 | 0.811924 | 0.042855 | 0.061794 | 0.813276 |
| ANN (Keras MLP) | 0.062200 ± 0.008049 | 0.046199 | 0.797531 | 0.044941 | 0.063500 | 0.802824 |
| Random Forest | 0.062506 ± 0.009406 | 0.044974 | 0.796319 | 0.042327 | 0.064011 | 0.799635 |
| KNN | 0.063750 ± 0.008225 | 0.045641 | 0.788301 | 0.047034 | 0.066497 | 0.783770 |
| Decision Tree | 0.067619 ± 0.008129 | 0.049384 | 0.762605 | 0.045093 | 0.067578 | 0.776686 |

Linear models (**LASSO**, **Linear Regression**, and **linear-kernel SVR**) consistently outperformed higher-variance non-linear learners on both CV and held-out test RMSE. This reflects the small sample size ($N=400$ training rows) and strong monotonic linear correlations between `CGPA`, `GRE Score`, `TOEFL Score`, and the target. Notably, Random Forest achieved a marginally lower test MAE (`0.042327` vs. `0.042615`), illustrating why selecting models strictly by CV RMSE rather than peeking at test metrics avoids selection bias.

### 5.2 SHAP Explainability
Using `shap.KernelExplainer` [2] on the serving LASSO pipeline with 50 training-set background rows and 80 explained samples, the baseline expected value is **`0.710286` (`71.03%`)**. Mean absolute SHAP contributions ranked:
1. `CGPA`: `0.051405` (`5.14 pp`)
2. `GRE Score`: `0.021761` (`2.18 pp`)
3. `TOEFL Score`: `0.015299` (`1.53 pp`)
4. `LOR`: `0.012534` (`1.25 pp`)
5. `Research`: `0.011719` (`1.17 pp`)
6. `University Rating`: `0.002082` (`0.21 pp`)
7. `SOP`: `0.001200` (`0.12 pp`)

Individual profiles exhibit exact additive reconciliation:
- Strong profile (`GRE=324, TOEFL=112, Uni=4, SOP=4.0, LOR=4.5, CGPA=8.9, Research=1`): **`82.27%`** (`71.03 + 11.24 pp`, all positive contributions).
- Weak profile (`GRE=295, TOEFL=94, Uni=1, SOP=1.5, LOR=1.5, CGPA=6.8, Research=0`): **`37.60%`** (`71.03 - 33.43 pp`, all negative contributions led by `CGPA -19.13 pp`).

Notice that because `CGPA`, `GRE`, and `TOEFL` strongly correlate with `SOP` and `University Rating` ($r > 0.64$), LASSO assigns relatively small marginal weight to `SOP` and `University Rating` when conditioned on the other metrics.

---

## 6. System Implementation & Operational Evaluation
The production system separates the React/Vite client from the Express/Mongoose API gateway and FastAPI ML microservice. Key operational measurements:
- **Slim Serving Footprint:** Using `requirements-serve.txt` (35 packages, excluding TensorFlow), FastAPI memory after `/explain` measured **`209.9 MB RSS`** (full training venv: `221.6 MB RSS`; warm `/explain` latency: `9–20 ms` locally).
- **Security Controls:** Express-to-FastAPI authentication via constant-time `X-Internal-API-Key` returned `401` on all unauthenticated direct calls; JWT (`HS256`) + ownership + role checks passed **26/26** access-control assertions (including cross-student `403`, spoofed report link `404`, and role-injection prevention).
- **End-to-End Verification:** All 12 browser UI flows, form validation checks, PDF report generation (with vector diverging SHAP bar charts), and `390×844` mobile responsive layouts passed in isolated `agent-browser` testing with zero console errors.

---

## 7. Limitations and Threats to Validity
1. **Small Dataset ($N=500$):** `Admission_Predict_Ver1.1.csv` captures a limited historical cohort of 500 profiles. Findings may not generalize across institutions, disciplines, GPA scales, or recent admissions cycles.
2. **Uncalibrated Point Estimates:** The target is modeled via continuous regression clipped to `[0, 1]` and presented as an *"estimated chance of admit."* It is **not** a calibrated probability (no reliability diagram or Platt/isotonic calibration was applied) and cannot guarantee admission.
3. **Rule-Based SOP Scoring Remains Gameable:** Adding explicit length caps (`<150w → max 2.0`, `150–249w → max 3.0`, `250–349w → max 3.5`) prevents brief keyword-stuffed drafts from receiving inflated scores (verified via unit test and UI test: a 54-word keyword-stuffed essay capped from `4.0` to `2.0 / 5.0`). However, longer essays stuffed with domain terms can still earn high rule scores without genuine clarity, originality, or narrative quality.
4. **Partial Official Exam Cutoff Coverage:** Currently, **`144` verified AP EAPCET (BiPC) 2024 Final-round pharmacy records** (`4` institutions, `2` courses: `Pharm.D (PDB)` and `B.Pharmacy (PHB)`, `9` categories, `2` genders) are loaded from the official APSCHE counselling PDF. AP EAPCET engineering/MPC, EAMCET, NEET, and PGCET cutoffs are **not** loaded; queries for those exams return *"Official data not available"* rather than fabricating or estimating ranks.
5. **Shapley Approximation with Correlated Features:** Kernel SHAP assumes feature independence when marginalizing background samples, which can blur attribution among correlated predictors (`CGPA`, `GRE Score`, `TOEFL Score`).

---

## 8. Conclusion
AdmitAI demonstrates a reproducible, explainable, and security-hardened architecture for academic admission guidance built entirely on open-source tools and free-tier-friendly deployment footprints. On the real 500-row benchmark, regularized linear modeling (`LASSO`) matched or beat non-linear alternatives while slashing runtime memory below 210 MB RSS. Future work includes expanding verified official state and national counselling cutoff CSV datasets beyond the initial 144 AP EAPCET (BiPC) 2024 pharmacy records (adding engineering, EAMCET, NEET, and PGCET), scaling to larger multi-year graduate admission datasets, applying probability calibration, and investigating privacy-preserving NLP-based SOP evaluation.

---

## References (Verified Sources)
1. M. S. Acharya, A. Armaan, and A. S. Antony, "A Comparison of Regression Models for Prediction of Graduate Admissions," *2nd International Conference on Computational Intelligence in Data Science (ICCIDS)*, IEEE, 2019. (Benchmark dataset: `Admission_Predict_Ver1.1.csv`).
2. S. M. Lundberg and S.-I. Lee, "A Unified Approach to Interpreting Model Predictions," *Advances in Neural Information Processing Systems (NeurIPS)*, 2017. https://neurips.cc/
3. R. Tibshirani, "Regression Shrinkage and Selection via the Lasso," *Journal of the Royal Statistical Society, Series B (Methodological)*, 1996.
4. F. Pedregosa *et al.*, "Scikit-learn: Machine Learning in Python," *Journal of Machine Learning Research (JMLR)*, vol. 12, pp. 2825–2830, 2011. https://jmlr.org/
