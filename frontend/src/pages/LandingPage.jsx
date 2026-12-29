import { Link } from "react-router-dom";
import { CheckCircle2, FileText, GraduationCap, BarChart3, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="stack">
      <section className="hero" aria-labelledby="hero-heading">
        <div>
          <div className="hero-eyebrow">YD Solution • Final-Year Project Portal</div>
          <h1 id="hero-heading">Structured admission guidance backed by transparent ML and official cutoffs.</h1>
          <p className="page-subtitle" style={{ marginBottom: "1.35rem", fontSize: "1rem" }}>
            AdmitAI combines seven cross-validated regression models, model-agnostic SHAP
            explanations, a local rule-based Statement of Purpose reviewer, and a separate
            cutoff lookup module for EAMCET/EAPCET, NEET, and PGCET (official cutoff data
            is not loaded yet).
          </p>
          <div className="row">
            <Link to={user ? "/predictor" : "/register"} className="btn btn-primary">
              {user ? "Open Predictor" : "Create Student Account"}
            </Link>
            <Link to="/exams" className="btn btn-outline">Check Exam Cutoffs</Link>
            <Link to="/models" className="btn btn-outline">View Model Comparison</Link>
          </div>
        </div>

        <aside className="hero-summary" aria-label="System principles">
          <h3 style={{ marginBottom: "0.75rem" }}>Portal Standards</h3>
          <ul className="checklist">
            <li>
              <CheckCircle2 size={17} color="#1d6b43" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Model chosen strictly by 5-fold cross-validation RMSE on real training data.</span>
            </li>
            <li>
              <CheckCircle2 size={17} color="#1d6b43" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>SHAP explains the exact model serving predictions — individual and global views.</span>
            </li>
            <li>
              <CheckCircle2 size={17} color="#1d6b43" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>SOP evaluation uses transparent local rules with no paid external LLM APIs.</span>
            </li>
            <li>
              <CheckCircle2 size={17} color="#1d6b43" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Exam cutoff checker is built for verified official CSVs only — no data is loaded yet, and no estimates are shown.</span>
            </li>
          </ul>
        </aside>
      </section>

      <section className="grid-4" aria-label="Core capabilities">
        <div className="card">
          <GraduationCap size={22} color="#14284b" />
          <h3 style={{ marginTop: "0.65rem" }}>Admission Predictor</h3>
          <p className="field-hint" style={{ fontSize: "0.88rem", margin: 0 }}>
            Estimate your chance of admit as a percentage with clear guidance disclaimers and saved history.
          </p>
        </div>
        <div className="card">
          <BarChart3 size={22} color="#14284b" />
          <h3 style={{ marginTop: "0.65rem" }}>SHAP Explainability</h3>
          <p className="field-hint" style={{ fontSize: "0.88rem", margin: 0 }}>
            Inspect which academic metrics push your estimate higher or lower alongside overall feature importance.
          </p>
        </div>
        <div className="card">
          <FileText size={22} color="#14284b" />
          <h3 style={{ marginTop: "0.65rem" }}>SOP Analyzer & PDFs</h3>
          <p className="field-hint" style={{ fontSize: "0.88rem", margin: 0 }}>
            Receive advisory 1.0–5.0 SOP feedback that can feed directly into the predictor and exportable PDF reports.
          </p>
        </div>
        <div className="card">
          <ShieldCheck size={22} color="#14284b" />
          <h3 style={{ marginTop: "0.65rem" }}>Exam Cutoff Checker (Data Pending)</h3>
          <p className="field-hint" style={{ fontSize: "0.88rem", margin: 0 }}>
            Lookup module built for EAMCET/EAPCET, NEET, and PGCET. No official cutoff records are loaded yet.
          </p>
        </div>
      </section>

      <div className="notice notice-info">
        <strong>Guidance notice:</strong> Results are reported as an{" "}
        <em>estimated chance of admit</em> based on historical data. They are not calibrated
        probabilities or guarantees of admission.
      </div>
    </div>
  );
}
