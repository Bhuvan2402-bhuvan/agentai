import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

const HALF_STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const p = user?.profile || {};
  const [form, setForm] = useState({
    name: user?.name || "",
    targetMajor: p.targetMajor || "",
    targetIntake: p.targetIntake || "",
    greScore: p.greScore ?? "",
    toeflScore: p.toeflScore ?? "",
    universityRating: p.universityRating ?? "",
    sop: p.sop ?? "",
    lor: p.lor ?? "",
    cgpa: p.cgpa ?? "",
    research: p.research ?? "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const toNumOrNull = (val) => (val === "" || val === null ? null : Number(val));

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: form.name,
        targetMajor: form.targetMajor,
        targetIntake: form.targetIntake,
        greScore: toNumOrNull(form.greScore),
        toeflScore: toNumOrNull(form.toeflScore),
        universityRating: toNumOrNull(form.universityRating),
        sop: toNumOrNull(form.sop),
        lor: toNumOrNull(form.lor),
        cgpa: toNumOrNull(form.cgpa),
        research: toNumOrNull(form.research),
      });
      refreshUser(res.user);
      setMessage("Profile saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Applicant Profile</h1>
          <p className="page-subtitle">Store default academic scores to prefill the admission predictor.</p>
        </div>
        <span className="badge badge-navy">Role: {user?.role}</span>
      </div>

      <div className="card">
        {message && <div className="notice notice-success" style={{ marginBottom: "1rem" }}>{message}</div>}
        {error && <div className="notice notice-danger" style={{ marginBottom: "1rem" }}>{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label htmlFor="prof-name">Full name</label>
            <input
              id="prof-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-email">Email (read-only)</label>
            <input id="prof-email" type="email" value={user?.email || ""} disabled />
          </div>

          <div className="form-field">
            <label htmlFor="prof-major">Target major / program</label>
            <input
              id="prof-major"
              type="text"
              placeholder="e.g., M.S. Computer Science"
              value={form.targetMajor}
              onChange={(e) => setForm({ ...form, targetMajor: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-intake">Target intake</label>
            <input
              id="prof-intake"
              type="text"
              placeholder="e.g., Fall 2027"
              value={form.targetIntake}
              onChange={(e) => setForm({ ...form, targetIntake: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-gre">GRE Score (260–340)</label>
            <input
              id="prof-gre"
              type="number"
              min="260"
              max="340"
              step="1"
              value={form.greScore}
              onChange={(e) => setForm({ ...form, greScore: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-toefl">TOEFL Score (0–120)</label>
            <input
              id="prof-toefl"
              type="number"
              min="0"
              max="120"
              step="1"
              value={form.toeflScore}
              onChange={(e) => setForm({ ...form, toeflScore: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-cgpa">Undergraduate CGPA (0–10)</label>
            <input
              id="prof-cgpa"
              type="number"
              min="0"
              max="10"
              step="0.01"
              value={form.cgpa}
              onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label htmlFor="prof-uni">Target University Rating (1–5)</label>
            <select
              id="prof-uni"
              value={form.universityRating}
              onChange={(e) => setForm({ ...form, universityRating: e.target.value })}
            >
              <option value="">Not set</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="prof-sop">SOP Rating (1.0–5.0)</label>
            <select
              id="prof-sop"
              value={form.sop}
              onChange={(e) => setForm({ ...form, sop: e.target.value })}
            >
              <option value="">Not set</option>
              {HALF_STEPS.map((n) => (
                <option key={n} value={n}>{n.toFixed(1)}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="prof-lor">LOR Rating (1.0–5.0)</label>
            <select
              id="prof-lor"
              value={form.lor}
              onChange={(e) => setForm({ ...form, lor: e.target.value })}
            >
              <option value="">Not set</option>
              {HALF_STEPS.map((n) => (
                <option key={n} value={n}>{n.toFixed(1)}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="prof-research">Research Experience</label>
            <select
              id="prof-research"
              value={form.research}
              onChange={(e) => setForm({ ...form, research: e.target.value })}
            >
              <option value="">Not set</option>
              <option value="1">Yes (1)</option>
              <option value="0">No (0)</option>
            </select>
          </div>

          <div className="form-field full">
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ alignSelf: "flex-start" }}>
              {saving ? "Saving…" : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
