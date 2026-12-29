import { useEffect, useState } from "react";
import { api } from "../services/api";
import { downloadReportPdf } from "../services/pdfExport";

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [sopHistory, setSopHistory] = useState([]);
  const [form, setForm] = useState({
    title: "Admission Summary Report",
    predictionId: "",
    sopAnalysisId: "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    Promise.all([api.getReports(), api.getPredictions(1, 30), api.getSopHistory()])
      .then(([repRes, predRes, sopRes]) => {
        setReports(repRes.items || []);
        const preds = predRes.items || [];
        const sops = sopRes.items || [];
        setPredictions(preds);
        setSopHistory(sops);
        setForm((prev) => ({
          ...prev,
          predictionId: preds[0]?._id || "",
          sopAnalysisId: sops[0]?._id || "",
        }));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setCreating(true);
    try {
      const payload = {
        title: form.title,
        reportType: form.predictionId && form.sopAnalysisId ? "comprehensive" : "prediction",
        predictionId: form.predictionId || null,
        sopAnalysisId: form.sopAnalysisId || null,
      };
      const res = await api.createReport(payload);
      setReports((prev) => [res.report, ...prev]);
      downloadReportPdf(res.report);
      setMessage("Report record created and PDF downloaded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this saved report record?")) return;
    try {
      await api.deleteReport(id);
      setReports((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>PDF Reports</h1>
          <p className="page-subtitle">
            Generate downloadable university-formatted PDF summaries from saved predictions and SOP evaluations.
          </p>
        </div>
      </div>

      {message && <div className="notice notice-success">{message}</div>}
      {error && <div className="notice notice-danger">{error}</div>}

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Create New Report</h2>
        </div>
        <form onSubmit={handleCreate} className="form-grid">
          <div className="form-field full">
            <label htmlFor="rep-title">Report Title</label>
            <input
              id="rep-title"
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="rep-pred">Include Prediction Record</label>
            <select
              id="rep-pred"
              value={form.predictionId}
              onChange={(e) => setForm({ ...form, predictionId: e.target.value })}
            >
              <option value="">None</option>
              {predictions.map((p) => (
                <option key={p._id} value={p._id}>
                  {new Date(p.createdAt).toLocaleDateString()} — {Number(p.estimatedChancePercent).toFixed(2)}% ({p.modelName})
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="rep-sop">Include SOP Analysis (Advisory)</label>
            <select
              id="rep-sop"
              value={form.sopAnalysisId}
              onChange={(e) => setForm({ ...form, sopAnalysisId: e.target.value })}
            >
              <option value="">None</option>
              {sopHistory.map((s) => (
                <option key={s._id} value={s._id}>
                  {new Date(s.createdAt).toLocaleDateString()} — {s.title} ({Number(s.advisoryRating).toFixed(1)}/5.0)
                </option>
              ))}
            </select>
          </div>

          <div className="form-field full">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={creating || (!form.predictionId && !form.sopAnalysisId)}
              style={{ alignSelf: "flex-start" }}
            >
              {creating ? "Creating PDF…" : "Generate & Download PDF"}
            </button>
            {!form.predictionId && !form.sopAnalysisId && (
              <span className="field-hint">Save at least one prediction or SOP analysis before creating a report.</span>
            )}
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Saved Report Records</h2>
        </div>
        {loading ? (
          <p style={{ margin: 0 }}>Loading reports…</p>
        ) : reports.length === 0 ? (
          <p className="field-hint" style={{ margin: 0 }}>No reports created yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id}>
                    <td>{new Date(r.createdAt).toLocaleString()}</td>
                    <td><strong>{r.title}</strong></td>
                    <td><span className="badge badge-navy">{r.reportType}</span></td>
                    <td>
                      <div className="row" style={{ gap: "0.4rem" }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadReportPdf(r)}>
                          Download PDF
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(r._id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
