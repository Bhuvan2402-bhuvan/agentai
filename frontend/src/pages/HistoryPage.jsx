import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadPage(page = 1) {
    setLoading(true);
    setError("");
    try {
      const res = await api.getPredictions(page, 15);
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPage(1);
  }, []);

  async function handleDelete(id) {
    if (!window.confirm("Delete this prediction record?")) return;
    try {
      await api.deletePrediction(id);
      setItems((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Prediction History</h1>
          <p className="page-subtitle">
            {pagination.total} recorded evaluation{pagination.total === 1 ? "" : "s"} linked to your account.
          </p>
        </div>
        <Link to="/predictor" className="btn btn-primary">New Prediction</Link>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <section className="card">
        {loading ? (
          <p style={{ margin: 0 }}>Loading history…</p>
        ) : items.length === 0 ? (
          <p className="field-hint" style={{ margin: 0 }}>
            No prediction records found yet. Run your first prediction to start building history.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>GRE</th>
                    <th>TOEFL</th>
                    <th>CGPA</th>
                    <th>SOP / LOR</th>
                    <th>Research</th>
                    <th>Model</th>
                    <th>Estimated Chance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p._id}>
                      <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td>{p.input.greScore}</td>
                      <td>{p.input.toeflScore}</td>
                      <td>{p.input.cgpa}</td>
                      <td>{p.input.sop} / {p.input.lor}</td>
                      <td>{p.input.research === 1 ? "Yes" : "No"}</td>
                      <td>{p.modelName}</td>
                      <td><strong>{Number(p.estimatedChancePercent).toFixed(2)}%</strong></td>
                      <td>
                        <div className="row" style={{ gap: "0.4rem" }}>
                          <Link to={`/results/${p._id}`} className="btn btn-outline btn-sm">View</Link>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(p._id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.pages > 1 && (
              <div className="row" style={{ justifyContent: "space-between", marginTop: "1rem" }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => loadPage(pagination.page - 1)}
                >
                  Previous
                </button>
                <span className="field-hint">
                  Page {pagination.page} of {pagination.pages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => loadPage(pagination.page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
