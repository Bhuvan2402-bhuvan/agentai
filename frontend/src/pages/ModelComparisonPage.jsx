import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { api, getChartUrl } from "../services/api";

export default function ModelComparisonPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getModels()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="card">Loading model comparison metrics…</div>;
  }

  if (error) {
    return <div className="notice notice-danger">{error}</div>;
  }

  if (!data?.models_ready) {
    return (
      <div className="stack">
        <div className="page-header">
          <div>
            <h1>Model Comparison</h1>
            <p className="page-subtitle">Seven regression models benchmarked via 5-fold cross-validation.</p>
          </div>
        </div>
        <div className="notice notice-warning">
          <strong>Training artifacts not available yet.</strong> {data?.message}
        </div>
      </div>
    );
  }

  const models = data.models || [];
  const globalImportance = (data.global_shap?.feature_importance || []).map((g) => ({
    feature: g.feature,
    meanAbsShapPp: Number((g.mean_abs_shap * 100).toFixed(2)),
  }));

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Model Comparison</h1>
          <p className="page-subtitle">
            Best model selected strictly by lowest 5-fold CV RMSE on the training set (not test score).
          </p>
        </div>
        <span className="badge badge-navy">
          Serving: {data.metadata?.best_model_name}
        </span>
      </div>

      {data.best_model_info && (
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Selected Model Summary</h2>
          </div>
          <pre className="mono-block">{data.best_model_info}</pre>
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Cross-Validation & Held-Out Test Metrics</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>CV RMSE Mean</th>
                <th>CV RMSE Std</th>
                <th>CV R² Mean</th>
                <th>Test MAE</th>
                <th>Test RMSE</th>
                <th>Test R²</th>
                <th>Selection</th>
              </tr>
            </thead>
            <tbody>
              {models.map((m) => (
                <tr key={m.Model} className={m.Selected_By_CV ? "row-highlight" : ""}>
                  <td><strong>{m.Model}</strong></td>
                  <td>{Number(m.CV_RMSE_Mean).toFixed(5)}</td>
                  <td>±{Number(m.CV_RMSE_Std).toFixed(5)}</td>
                  <td>{Number(m.CV_R2_Mean).toFixed(4)}</td>
                  <td>{Number(m.Test_MAE).toFixed(5)}</td>
                  <td>{Number(m.Test_RMSE).toFixed(5)}</td>
                  <td>{Number(m.Test_R2).toFixed(4)}</td>
                  <td>
                    {m.Selected_By_CV ? (
                      <span className="badge badge-success">Selected (CV)</span>
                    ) : (
                      <span className="field-hint">Candidate</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>RMSE Comparison (Lower is Better)</h2>
          </div>
          <div style={{ width: "100%", height: 320 }}>
            <ResponsiveContainer>
              <BarChart data={models} margin={{ top: 8, right: 16, left: 0, bottom: 52 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e6ec" />
                <XAxis dataKey="Model" angle={-22} textAnchor="end" interval={0} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend verticalAlign="top" height={30} />
                <Bar dataKey="CV_RMSE_Mean" name="5-Fold CV RMSE" fill="#14284b" isAnimationActive={false} />
                <Bar dataKey="Test_RMSE" name="Test RMSE" fill="#5e81a8" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Global SHAP Importance (Serving Model)</h2>
          </div>
          {globalImportance.length > 0 ? (
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={globalImportance} layout="vertical" margin={{ top: 10, right: 20, left: 25, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e6ec" />
                  <XAxis type="number" unit=" pp" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="feature" width={118} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => [`${val} pp`, "Mean |SHAP|"]} />
                  <Bar dataKey="meanAbsShapPp" name="Mean |SHAP| (pp)" fill="#2f5e9e" isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="field-hint">Global SHAP values are not available.</p>
          )}
        </section>
      </div>

      {(data.available_charts || []).length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Saved Training & EDA Figures</h2>
          </div>
          <div className="grid-2">
            {data.available_charts.map((chartName) => (
              <figure key={chartName} style={{ margin: 0 }}>
                <img
                  src={getChartUrl(chartName)}
                  alt={chartName.replace(/_/g, " ").replace(".png", "")}
                  className="chart-img"
                />
                <figcaption className="field-hint" style={{ marginTop: "0.35rem" }}>
                  {chartName}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
