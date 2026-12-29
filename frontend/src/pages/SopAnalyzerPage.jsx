import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";

export default function SopAnalyzerPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("Graduate Statement of Purpose Draft");
  const [text, setText] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getSopHistory()
      .then((res) => setHistory(res.items || []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.analyzeSop({ title, text, save: true });
      setAnalysis(res.analysis);
      if (res.record) {
        setHistory((prev) => [res.record, ...prev]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function applyToPredictor() {
    if (!analysis) return;
    navigate("/predictor", { state: { sopRating: analysis.sop_rating } });
  }

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>SOP Analyzer</h1>
          <p className="page-subtitle">
            Local, transparent rule-based review for length, structure, and completeness. No external AI APIs.
          </p>
        </div>
        <span className="badge badge-warning">Advisory Only</span>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="grid-split-sop">
        <section className="card">
          <form onSubmit={handleSubmit} className="stack">
            <div className="form-field">
              <label htmlFor="sop-title">Draft title</label>
              <input
                id="sop-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="sop-text">Statement of Purpose text</label>
              <textarea
                id="sop-text"
                required
                minLength={20}
                placeholder="Paste your Statement of Purpose here (recommended 500–1,000 words, organized into 4–7 paragraphs)…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <span className="field-hint">
                Live word count: {wordCount} words. Minimum length caps: under 150 words → max 2.0 / 5.0;
                150–249 words → max 3.0 / 5.0; 250–349 words → max 3.5 / 5.0.
              </span>
            </div>

            <div className="row">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Analyzing draft…" : "Analyze SOP"}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setText("");
                  setAnalysis(null);
                  setError("");
                }}
              >
                Clear
              </button>
            </div>
          </form>
        </section>

        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2 style={{ margin: 0 }}>Rule-Based Assessment</h2>
            {analysis && <span className="badge badge-navy">{analysis.advisory_label}</span>}
          </div>

          {!analysis ? (
            <p className="field-hint" style={{ margin: 0 }}>
              Submit a draft to view your advisory rating (1.0–5.0 in 0.5 steps), strengths,
              weaknesses, rubric breakdown, and improvement suggestions.
            </p>
          ) : (
            <div className="stack">
              <div className="card-ivory row" style={{ justifyContent: "space-between" }}>
                <div>
                  <div className="stat-label">Advisory SOP Rating</div>
                  <div className="stat-value">{Number(analysis.sop_rating).toFixed(1)} / 5.0</div>
                  <div className="stat-hint">
                    Rule score: {analysis.score_out_of_100} / 100
                    {analysis.rating_cap_applied && (
                      <> (uncapped {Number(analysis.uncapped_rating).toFixed(1)} — length cap applied)</>
                    )}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={applyToPredictor}>
                  Use Rating in Predictor
                </button>
              </div>

              {analysis.rating_cap_applied && (
                <div className="notice notice-danger" style={{ fontSize: "0.85rem" }}>
                  <strong>Length cap applied:</strong> {analysis.rating_cap_reason}
                </div>
              )}

              <div className="notice notice-warning" style={{ fontSize: "0.84rem" }}>
                {analysis.advisory_note}
                {analysis.length_rules_summary ? ` ${analysis.length_rules_summary}` : ""}
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Rubric Dimension</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(analysis.rubric || {}).map(([key, item]) => (
                      <tr key={key}>
                        <td>{item.label}</td>
                        <td><strong>{item.score} / {item.max_score}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3>Strengths</h3>
                <ul className="clean-list">
                  {analysis.strengths.map((s, idx) => <li key={idx}>{s}</li>)}
                </ul>
              </div>

              <div>
                <h3>Weaknesses</h3>
                <ul className="clean-list">
                  {analysis.weaknesses.map((w, idx) => <li key={idx}>{w}</li>)}
                </ul>
              </div>

              <div>
                <h3>Suggestions</h3>
                <ul className="clean-list">
                  {analysis.suggestions.map((s, idx) => <li key={idx}>{s}</li>)}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>

      {history.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 style={{ margin: 0 }}>Recent SOP Evaluations</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Words</th>
                  <th>Advisory Rating</th>
                  <th>Rule Score</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 10).map((item) => (
                  <tr key={item._id}>
                    <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                    <td>{item.title}</td>
                    <td>{item.wordCount}</td>
                    <td><strong>{Number(item.advisoryRating).toFixed(1)} / 5.0</strong></td>
                    <td>{item.scoreOutOf100} / 100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
