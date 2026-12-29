const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

const TOKEN_KEY = "admitai_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getChartUrl(chartName) {
  return `${API_BASE}/models/charts/${encodeURIComponent(chartName)}`;
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = { error: await response.text() };
  }

  if (!response.ok) {
    const details =
      data && Array.isArray(data.details)
        ? data.details.map((d) => `${d.path}: ${d.message}`).join(" ")
        : "";
    const message = [data?.error || `Request failed (${response.status})`, details]
      .filter(Boolean)
      .join(" ");
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request("/health"),

  // Auth
  register: (payload) => request("/auth/register", { method: "POST", body: payload }),
  login: (payload) => request("/auth/login", { method: "POST", body: payload }),
  me: () => request("/auth/me"),

  // Profile
  getProfile: () => request("/profile"),
  updateProfile: (payload) => request("/profile", { method: "PUT", body: payload }),

  // Predictions & SHAP
  createPrediction: (payload) => request("/predictions", { method: "POST", body: payload }),
  getPredictions: (page = 1, limit = 25) => request(`/predictions?page=${page}&limit=${limit}`),
  getPrediction: (id) => request(`/predictions/${encodeURIComponent(id)}`),
  deletePrediction: (id) => request(`/predictions/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // SOP Analyzer
  analyzeSop: (payload) => request("/sop/analyze", { method: "POST", body: payload }),
  getSopHistory: () => request("/sop/history"),

  // Official Exam Cutoffs
  getExamMeta: () => request("/exams/meta"),
  checkExams: (payload) => request("/exams/check", { method: "POST", body: payload }),

  // Models
  getModels: () => request("/models"),

  // Reports
  getReports: () => request("/reports"),
  createReport: (payload) => request("/reports", { method: "POST", body: payload }),
  getReport: (id) => request(`/reports/${encodeURIComponent(id)}`),
  deleteReport: (id) => request(`/reports/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Admin
  getAdminOverview: () => request("/admin/overview"),
  getAdminUsers: () => request("/admin/users"),
  updateUserRole: (id, role) =>
    request(`/admin/users/${encodeURIComponent(id)}/role`, { method: "PATCH", body: { role } }),
};
