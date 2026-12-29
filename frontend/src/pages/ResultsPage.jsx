import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import { api } from "../services/api";
import { downloadReportPdf } from "../services/pdfExport";

export default function ResultsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [prediction, setPrediction] = useState(location.state?.prediction || null);
  const [loading, setLoading] = useState(!location.state?.prediction);
  const [error, setError] = useState("");
  const [savingReport, setSavingReport] = useState(false);
  const [reportMessage, setReportMessage] = useState("");

  useEffect(() => {
    if (prediction && String(prediction._id) === String(id)) return;
    setLoading(true);
    api
      .getPrediction(id)
      .then((res) => setPrediction(res.prediction))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSaveReport() {
    if (!prediction) return;
    setSavingReport(true);
    setReportMessage("");
    setError("");
    try {
      const title = `Admission Estimate — ${new Date(prediction.createdAt).toLocaleDateString()}`;
      const res = await api.createReport({
        title,
        reportType: "prediction",
        predictionId: prediction._id,
      });
      downloadReportPdf(res.report);
      setReportMessage("Report saved to your account and downloaded as PDF.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingReport(false);
    }
  }

  if (loading) {
    return <div className="card">Loading prediction details…</div>;
  }

  if (error && !prediction) {
    return <div className="notice notice-danger">{error}</div>;
  }

  if (!prediction) {
    return <div className="notice notice-warning">Prediction record not found.</div>;
  }

  const localData = (prediction.shap?.individualContributions || []).map((c) => ({
    feature: c.feature,
    impact: Number(c.impactPercentagePoints),
    value: c.value,
    direction: c.direction,
  }));

  const globalData = (prediction.shap?.globalImportance || []).map((g) => ({
    feature: g.feature,
    importance: Number((g.mean_abs_shap * 100).toFixed(2)),
  }));

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Prediction Results</h1>
          <p className="page-subtitle">
            Evaluated on {new Date(prediction.createdAt).toLocaleString()} • Serving model:{" "}
            <strong>{prediction.modelName}</strong>
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-primary" disabled={savingReport} onClick={handleSaveReport}>
            {savingReport ? "Generating PDF…" : "Save & Download PDF"}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => navigate("/predictor")}>
            Run Another
          </button>
        </div>
      </div>

      {reportMessage && <div className="notice notice-success">{reportMessage}</div>}
      {error && <div className="notice notice-danger">{error}</div>}

      <section className="result-banner" aria-label="Estimated chance of admit">
        <div>
          <div className="result-label">Estimated chance of admit</div>
          <div className="result-percent">{Number(prediction.estimatedChancePercent).toFixed(2)}%</div>
        </div>
        <div className="result-meta">
          <p style={{ margin: "0 0 0.4rem 0" }}>
            <strong>Model:</strong> {prediction.modelName} ({prediction.modelType})
          </p>
          <p style={{ margin: 0 }}>{prediction.disclaimer}</p>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Individual SHAP Explanation</h2>
            <span className="badge badge-navy">Local Impact (pp)</span>
          </div>
          <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
            Baseline expected estimate: <strong>{prediction.shap?.baseValuePercent ?? "—"}%</strong>. Positive
            bars push your estimated chance upward; negative bars pull it downward.
          </p>
          {localData.length > 0 ? (
            <div style={{ width: "100%", height: 290 }}>
              <ResponsiveContainer>
                <BarChart data={localData} layout="vertical" margin={{ top: 5, right: 20, left: 25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e6ec" />
                  <XAxis type="number" unit=" pp" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="feature" width={118} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => [`${val >= 0 ? "+" : ""}${val} pp`, "SHAP impact"]} />
                  <ReferenceLine x={0} stroke="#4e5968" />
                  <Bar dataKey="impact" radius={[0, 3, 3, 0]} isAnimationActive={false}>
                    {localData.map((entry) => (
                      <Cell
                        key={entry.feature}
                        fill={entry.impact >= 0 ? "#1d6b43" : "#9b2626"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="field-hint">No local SHAP values stored for this record.</p>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Overall Feature Importance</h2>
            <span className="badge badge-navy">Global Mean |SHAP|</span>
          </div>
          <p className="field-hint" style={{ marginBottom: "0.75rem" }}>
            Average magnitude of feature impact (percentage points) computed on the model serving predictions.
          </p>
          {globalData.length > 0 ? (
            <div style={{ width: "100%", height: 290 }}>
              <ResponsiveContainer>
                <BarChart data={globalData} layout="vertical" margin={{ top: 5, right: 20, left: 25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e6ec" />
                  <XAxis type="number" unit=" pp" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="feature" width={118} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => [`${val} pp`, "Mean |SHAP|"]} />
                  <Bar dataKey="importance" fill="#14284b" radius={[0, 3, 3, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="field-hint">Global SHAP summary is not available.</p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Submitted Inputs & Contribution Table</h2>
          <span className="badge badge-navy">SOP Source: {prediction.sopSource === "sop_analyzer" ? "SOP Analyzer" : "Manual"}</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Feature</th>
                <th>Submitted Value</th>
                <th>SHAP Impact (pp)</th>
                <th>Effect on Estimate</th>
              </tr>
            </thead>
            <tbody>
              {(prediction.shap?.individualContributions || []).map((c) => (
                <tr key={c.feature}>
                  <td><strong>{c.feature}</strong></td>
                  <td>{c.value}</td>
                  <td>
                    {c.impactPercentagePoints >= 0 ? "+" : ""}
                    {c.impactPercentagePoints} pp
                  </td>
                  <td>
                    <span className={`badge ${c.direction === "positive" ? "badge-success" : "badge-danger"}`}>
                      {c.direction === "positive" ? "Increases estimate" : "Decreases estimate"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {prediction.notes && (
          <p className="field-hint" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
            <strong>Notes:</strong> {prediction.notes}
          </p>
        )}
        <div style={{ marginTop: "1rem" }}>
          <Link to="/history" className="btn btn-outline btn-sm">Back to History</Link>
        </div>
      </section>
    </div>
  );
}
