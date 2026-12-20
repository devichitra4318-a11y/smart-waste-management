const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5001/api").replace(/\/+$/, "");

async function request(path, options = {}) {
  const token = localStorage.getItem("swm_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.message || "Request failed");
    error.code = body.error?.code;
    error.details = body.error?.details || [];
    throw error;
  }
  return body;
}

export const api = {
  register: (data) => request("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  login: (data) => request("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token, data) => request(`/auth/reset-password/${token}`, { method: "POST", body: JSON.stringify(data) }),
  me: () => request("/auth/me"),
  profile: (data) => request("/auth/profile", { method: "PUT", body: JSON.stringify(data) }),
  reports: (params = "") => request(`/reports${params}`),
  myReports: (params = "") => request(`/reports/my${params}`),
  createReport: (data) => request("/reports", { method: "POST", body: JSON.stringify(data) }),
  report: (id) => request(`/reports/${id}`),
  updateReport: (id, data) => request(`/reports/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteReport: (id) => request(`/reports/${id}`, { method: "DELETE" }),
  updateStatus: (id, status) => request(`/reports/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  stats: () => request("/reports/stats"),
  notifications: () => request("/notifications"),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => request("/notifications/read-all", { method: "PATCH" }),
  adminAccounts: () => request("/admin/accounts"),
  createAdmin: (data) => request("/admin/accounts", { method: "POST", body: JSON.stringify(data) }),
  updateAdminStatus: (id, isActive) => request(`/admin/accounts/${id}/status`, {
    method: "PATCH", body: JSON.stringify({ isActive })
  })
};
