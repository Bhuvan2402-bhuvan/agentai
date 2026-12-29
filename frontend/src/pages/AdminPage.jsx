import { useEffect, useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [ov, us] = await Promise.all([api.getAdminOverview(), api.getAdminUsers()]);
      setOverview(ov);
      setUsers(us.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleRoleChange(userId, nextRole) {
    setError("");
    try {
      const res = await api.updateUserRole(userId, nextRole);
      setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, role: res.user.role } : u)));
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div className="card">Loading administrator dashboard…</div>;
  }

  const stats = overview?.stats || {};
  const ml = overview?.mlHealth || {};

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Admin Console</h1>
          <p className="page-subtitle">System usage metrics, ML service readiness, and role management.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={loadAll}>Refresh</button>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Registered Users</div>
          <div className="stat-value">{stats.totalUsers ?? 0}</div>
          <div className="stat-hint">{stats.adminCount ?? 0} administrator(s)</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Predictions</div>
          <div className="stat-value">{stats.totalPredictions ?? 0}</div>
          <div className="stat-hint">
            Avg estimate: {stats.averageEstimatedChance != null ? `${stats.averageEstimatedChance}%` : "—"}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SOP Analyses</div>
          <div className="stat-value">{stats.totalSopAnalyses ?? 0}</div>
          <div className="stat-hint">Rule-based drafts scored</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ML Service Status</div>
          <div className="stat-value" style={{ fontSize: "1.2rem" }}>
            {ml.status === "ok" ? (ml.models_ready ? "Ready" : "Models Missing") : "Unreachable"}
          </div>
          <div className="stat-hint">Cutoff records loaded: {ml.cutoff_records ?? 0}</div>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Registered Accounts</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Target Major</th>
                <th>Joined</th>
                <th>Manage</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge ${u.role === "admin" ? "badge-navy" : "badge-success"}`}>
                      {u.role}
                    </span>
                  </td>
                  <td>{u.profile?.targetMajor || "—"}</td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    {String(u._id) === String(currentUser?.id) ? (
                      <span className="field-hint">Current session</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleRoleChange(u._id, u.role === "admin" ? "user" : "admin")}
                      >
                        {u.role === "admin" ? "Set User" : "Promote Admin"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 style={{ margin: 0 }}>Recent System Predictions</h2>
        </div>
        {(overview?.recentPredictions || []).length === 0 ? (
          <p className="field-hint" style={{ margin: 0 }}>No predictions submitted yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Applicant</th>
                  <th>Model</th>
                  <th>SOP Source</th>
                  <th>Estimated Chance</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentPredictions.map((p) => (
                  <tr key={p._id}>
                    <td>{new Date(p.createdAt).toLocaleString()}</td>
                    <td>{p.user?.name || "Unknown"} ({p.user?.email || "—"})</td>
                    <td>{p.modelName}</td>
                    <td>{p.sopSource}</td>
                    <td><strong>{Number(p.estimatedChancePercent).toFixed(2)}%</strong></td>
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
