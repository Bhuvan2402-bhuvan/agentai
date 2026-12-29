import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { subscribeSlowRequests } from "../services/api";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => subscribeSlowRequests(setServerWaking), []);

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate("/");
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link to={user ? "/dashboard" : "/"} className="brand" onClick={closeMenu}>
            <span className="brand-seal" aria-hidden="true">AA</span>
            <span className="brand-title">
              <span className="brand-name">AdmitAI</span>
              <span className="brand-sub">University Admissions Portal</span>
            </span>
          </Link>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <nav className={`nav-links ${menuOpen ? "open" : ""}`} aria-label="Main navigation">
            {user ? (
              <>
                <NavLink to="/dashboard" className="nav-link" onClick={closeMenu}>Dashboard</NavLink>
                <NavLink to="/predictor" className="nav-link" onClick={closeMenu}>Predictor</NavLink>
                <NavLink to="/sop" className="nav-link" onClick={closeMenu}>SOP Analyzer</NavLink>
                <NavLink to="/exams" className="nav-link" onClick={closeMenu}>Exam Checker</NavLink>
                <NavLink to="/history" className="nav-link" onClick={closeMenu}>History</NavLink>
                <NavLink to="/reports" className="nav-link" onClick={closeMenu}>PDF Reports</NavLink>
                <NavLink to="/models" className="nav-link" onClick={closeMenu}>Models</NavLink>
                <NavLink to="/profile" className="nav-link" onClick={closeMenu}>Profile</NavLink>
                {user.role === "admin" && (
                  <NavLink to="/admin" className="nav-link" onClick={closeMenu}>Admin</NavLink>
                )}
              </>
            ) : (
              <>
                <NavLink to="/" end className="nav-link" onClick={closeMenu}>Overview</NavLink>
                <NavLink to="/exams" className="nav-link" onClick={closeMenu}>Exam Checker</NavLink>
                <NavLink to="/models" className="nav-link" onClick={closeMenu}>Models</NavLink>
              </>
            )}

            <div className="nav-actions">
              {user ? (
                <button type="button" className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                  Sign out
                </button>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline-light btn-sm" onClick={closeMenu}>
                    Sign in
                  </Link>
                  <Link to="/register" className="btn btn-secondary btn-sm" onClick={closeMenu}>
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {serverWaking && (
          <div className="notice notice-info" role="status" aria-live="polite" style={{ marginBottom: "1rem" }}>
            <strong>Waking up server…</strong> Free-tier API or ML services can take up to 60 seconds to
            start after being idle. Please keep this page open while your request completes.
          </div>
        )}
        {children}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong>AdmitAI</strong> — Delivered by YD Solution
          </div>
          <div>
            Outputs represent an estimated chance of admit for guidance only — not a calibrated probability or guarantee.
          </div>
        </div>
      </footer>
    </div>
  );
}
