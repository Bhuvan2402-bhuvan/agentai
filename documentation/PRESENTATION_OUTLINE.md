# AdmitAI — Presentation Outline (12 Slides)

PowerPoint file: **`documentation/AdmitAI_Presentation.pptx`**

1. **Title Slide** — AdmitAI: University Admission Prediction Portal (YD Solution, Final-Year Project)
2. **Problem Statement & Objectives** — Opaque calculators, missing explainability, mixing exam cutoffs with ML, paid API dependencies.
3. **System Architecture** — React/Vite → Express/MongoDB Atlas (`JWT`, Zod, RBAC) → FastAPI (`X-Internal-API-Key`, LASSO, SHAP, SOP, CSV lookup).
4. **Dataset & EDA** — Real 500-row `Admission_Predict_Ver1.1.csv`, 0 missing/duplicates, top correlations (`CGPA 0.88`, `GRE 0.81`, `TOEFL 0.79`) + embedded `eda_correlation_heatmap.png`.
5. **Training Methodology & Leakage Control** — Fixed 80/20 split (`seed=42`), training-only `StandardScaler`, 5-fold CV tuning across 7 models, selection strictly by CV RMSE.
6. **Model Benchmark Results** — Exact comparison table + embedded `model_comparison.png`; **`LASSO` (`alpha=0.0005`) selected** (`CV RMSE 0.060009`, `Test R² 0.819044`).
7. **SHAP Explainability (Strong vs. Weak Profiles)** — Embedded `05_results_strong.png` (`82.27%`) & `06_results_weak_negative_shap.png` (`37.60%`, negative red bars).
8. **SOP Analyzer & Length Caps** — Local rule-based scoring, explicit caps (`<150w → 2.0`, `150–249w → 3.0`, `250–349w → 3.5`) + embedded `04_sop_capped.png`.
9. **Official Exam Cutoff Checker (Partial Official Coverage)** — Separate CSV-only lookup loaded with **144 verified AP EAPCET (BiPC) 2024 Final-round pharmacy rows** across 4 colleges (linked to official APSCHE PDF); EAMCET, NEET, PGCET, and engineering return *"Official data not available"*.
10. **PDF Reports & Admin Console** — Native vector diverging SHAP charts inside downloaded PDFs + embedded `07_admin_dashboard.png`.
11. **Security, Performance & Verification** — Shared secret `401` check, `26/26` RBAC/isolation checks, `12/12` `agent-browser` flows (`0` console errors), `209.9 MB RSS` slim serving venv.
12. **Limitations, Future Work & Conclusion** — 500-row dataset, uncalibrated estimate, SOP gaming risk, partial cutoff coverage (144 EAPCET BiPC 2024 rows); **Future work:** expand to engineering, EAMCET, NEET, PGCET CSVs; Vercel + Render + Atlas readiness & verified references.
