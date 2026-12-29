import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

const HALF_STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export default function PredictorPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const profile = user?.profile || {};
  const sopFromAnalyzer = location.state?.sopRating;

  const [form, setForm] = useState({
    greScore: profile.greScore ?? 320,
    toeflScore: profile.toeflScore ?? 110,
    universityRating: profile.universityRating ?? 4,
    sop: sopFromAnalyzer ?? profile.sop ?? 4.0,
    lor: profile.lor ?? 4.0,
    cgpa: profile.cgpa ?? 8.5,
    research: profile.research ?? 1,
    notes: "",
  });
  const [sopSource, setSopSource] = useState(sopFromAnalyzer ? "sop_analyzer" : "manual");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (sopFromAnalyzer) {
      setForm((prev) => ({ ...prev, sop: Number(sopFromAnalyzer) }));
      setSopSource("sop_analyzer");
    }
  }, [sopFromAnalyzer]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.createPrediction({
        greScore: Number(form.greScore),
        toeflScore: Number(form.toeflScore),
        universityRating: Number(form.universityRating),
        sop: Number(form.sop),
        lor: Number(form.lor),
        cgpa: Number(form.cgpa),
        research: Number(form.research),
        sopSource,
        notes: form.notes,
      });
      navigate(`/results/${res.prediction._id}`, { state: { prediction: res.prediction } });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Admission Predictor</h1>
          <p className="page-subtitle">
            Submit applicant metrics to compute an estimated chance of admit and SHAP feature explanation.
          </p>
        </div>
        <Link to="/sop" className="btn btn-outline">Score SOP with Analyzer</Link>
      </div>

      {sopFromAnalyzer && (
        <div className="notice notice-success">
          Applied advisory SOP rating <strong>{Number(sopFromAnalyzer).toFixed(1)} / 5.0</strong> from the SOP Analyzer. You may adjust it before running the estimate.
        </div>
      )}

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="grid-2" style={{ gridTemplateColumns: "1.6fr 1fr", alignItems: "start" }}>
        <section className="card">
          <form onSubmit={handleSubmit} className="form-grid">
            <div className="form-field">
              <label htmlFor="pred-gre">GRE Score</label>
              <input
                id="pred-gre"
                type="number"
                required
                min="260"
                max="340"
                step="1"
                value={form.greScore}
                onChange={(e) => setForm({ ...form, greScore: e.target.value })}
              />
              <span className="field-hint">Range: 260 – 340</span>
            </div>

            <div className="form-field">
              <label htmlFor="pred-toefl">TOEFL Score</label>
              <input
                id="pred-toefl"
                type="number"
                required
                min="0"
                max="120"
                step="1"
                value={form.toeflScore}
                onChange={(e) => setForm({ ...form, toeflScore: e.target.value })}
              />
              <span className="field-hint">Range: 0 – 120</span>
            </div>

            <div className="form-field">
              <label htmlFor="pred-uni">Target University Rating</label>
              <select
                id="pred-uni"
                value={form.universityRating}
                onChange={(e) => setForm({ ...form, universityRating: e.target.value })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} / 5</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="pred-cgpa">Undergraduate CGPA</label>
              <input
                id="pred-cgpa"
                type="number"
                required
                min="0"
                max="10"
                step="0.01"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
              />
              <span className="field-hint">10-point scale (0.00 – 10.00)</span>
            </div>

            <div className="form-field">
              <label htmlFor="pred-sop">SOP Strength Rating</label>
              <select
                id="pred-sop"
                value={form.sop}
                onChange={(e) => {
                  setForm({ ...form, sop: e.target.value });
                  setSopSource("manual");
                }}
              >
                {HALF_STEPS.map((n) => (
                  <option key={n} value={n}>{n.toFixed(1)} / 5.0</option>
                ))}
              </select>
              <span className="field-hint">
                Source: {sopSource === "sop_analyzer" ? "SOP Analyzer (advisory)" : "Manual entry"}
              </span>
            </div>

            <div className="form-field">
              <label htmlFor="pred-lor">LOR Strength Rating</label>
              <select
                id="pred-lor"
                value={form.lor}
                onChange={(e) => setForm({ ...form, lor: e.target.value })}
              >
                {HALF_STEPS.map((n) => (
                  <option key={n} value={n}>{n.toFixed(1)} / 5.0</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="pred-research">Research Experience</label>
              <select
                id="pred-research"
                value={form.research}
                onChange={(e) => setForm({ ...form, research: e.target.value })}
              >
                <option value={1}>Yes — prior research / publication (1)</option>
                <option value={0}>No prior research experience (0)</option>
              </select>
            </div>

            <div className="form-field full">
              <label htmlFor="pred-notes">Optional notes (for your history)</label>
              <input
                id="pred-notes"
                type="text"
                maxLength={500}
                placeholder="e.g., Target Fall 2027 shortlist comparison"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="form-field full">
              <button type="submit" className="btn btn-primary" disabled={submitting} style={{ alignSelf: "flex-start" }}>
                {submitting ? "Computing estimate & SHAP explanation…" : "Estimate Chance of Admit"}
              </button>
            </div>
          </form>
        </section>

        <aside className="card-ivory stack">
          <h3>Important Guidance</h3>
          <p style={{ fontSize: "0.9rem", margin: 0 }}>
            Output is labeled <strong>estimated chance of admit</strong> as a percentage. It is model-based
            guidance from historical graduate admission records — not a calibrated probability or guarantee.
          </p>
          <p style={{ fontSize: "0.9rem", margin: 0 }}>
            For Indian entrance exams (EAMCET/EAPCET, NEET, PGCET), use the separate{" "}
            <Link to="/exams">Official Exam Cutoff Checker</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
