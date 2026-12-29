import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

export default function DashboardPage() {
  const { user } = useAuth();
  const [predictions, setPredictions] = useState([]);
  const [sopCount, setSopCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getPredictions(1, 5),
      api.getSopHistory(),
      api.getReports(),
      api.health(),
    ])
      .then(([predRes, sopRes, repRes, healthRes]) => {
        setPredictions(predRes.items || []);
        setSopCount((sopRes.items || []).length);
        setReportCount((repRes.items || []).length);
        setHealth(healthRes);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const latest = predictions[0] || null;
  const profileComplete = Boolean(
    user?.profile?.greScore && user?.profile?.toeflScore && user?.profile?.cgpa
  );

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Welcome, {user?.name}</h1>
          <p className="page-subtitle">
            Academic admission overview{user?.profile?.targetMajor ? ` • ${user.profile.targetMajor}` : ""}
          </p>
        </div>
        <div className="row">
          <Link to="/predictor" className="btn btn-primary">New Prediction</Link>
          <Link to="/sop" className="btn btn-outline">Analyze SOP</Link>
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      {health && !health.mlService?.models_ready && (
        <div className="notice notice-warning">
          <strong>ML models not yet trained:</strong> Place <code>Admission_Predict_Ver1.1.csv</code> in{" "}
          <code>ml_service/data/</code> and run <code>train_models.py</code> to enable live predictions and SHAP explanations.
        </div>
      )}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Latest Estimate</div>
          <div className="stat-value">
            {latest ? `${Number(latest.estimatedChancePercent).toFixed(1)}%` : "—"}
          </div>
          <div className="stat-hint">
            {latest ? `Estimated chance of admit (${latest.modelName})` : "No prediction yet"}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Recent Predictions</div>
          <div className="stat-value">{loading ? "…" : predictions.length}</div>
          <div className="stat-hint">Latest saved evaluations</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SOP Drafts Reviewed</div>
          <div className="stat-value">{loading ? "…" : sopCount}</div>
          <div className="stat-hint">Advisory rule-based analyses</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PDF Reports Saved</div>
          <div className="stat-value">{loading ? "…" : reportCount}</div>
          <div className="stat-hint">Exportable applicant records</div>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Recent Predictions</h2>
            <Link to="/history" className="btn btn-outline btn-sm">View all</Link>
          </div>
          {loading ? (
            <p>Loading records…</p>
          ) : predictions.length === 0 ? (
            <p className="field-hint">No predictions recorded yet. Run your first profile check in the Predictor.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>GRE</th>
                    <th>CGPA</th>
                    <th>Estimated Chance</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {predictions.map((p) => (
                    <tr key={p._id}>
                      <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td>{p.input.greScore}</td>
                      <td>{p.input.cgpa}</td>
                      <td><strong>{Number(p.estimatedChancePercent).toFixed(2)}%</strong></td>
                      <td>
                        <Link to={`/results/${p._id}`} className="btn btn-outline btn-sm">Details</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Quick Actions & Readiness</h2>
          </div>
          <div className="stack">
            <div className="notice notice-info">
              <strong>Profile status:</strong>{" "}
              {profileComplete
                ? "Academic metrics saved and ready to prefill the predictor."
                : "Complete your GRE, TOEFL, and CGPA in Profile to prefill predictions automatically."}
            </div>
            <div className="row">
              <Link to="/profile" className="btn btn-outline">Edit Profile</Link>
              <Link to="/exams" className="btn btn-outline">Exam Cutoffs</Link>
              <Link to="/reports" className="btn btn-outline">PDF Reports</Link>
              <Link to="/models" className="btn btn-outline">Model Comparison</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
