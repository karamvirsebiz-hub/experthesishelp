const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
const ACCESS_TOKEN_KEY = "scholaredge_access_token";

async function authRequest(path, body) {
  const response = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export async function loginAdminAccount(payload) {
  const data = await authRequest("/api/auth/admin/login", payload);
  if (typeof window !== "undefined") sessionStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  return data.user;
}

export async function getAdminSetupStatus() {
  const response = await fetch(API + "/api/auth/admin/setup", {
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data.available;
}

export async function registerAdminAccount(payload) {
  const data = await authRequest("/api/auth/admin/register", payload);
  if (typeof window !== "undefined") sessionStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  return data.user;
}

export async function restoreAdminSession() {
  const data = await authRequest("/api/auth/refresh", {});
  if (data.user?.role !== "admin") {
    clearAdminSession();
    return null;
  }
  if (typeof window !== "undefined") sessionStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  return data.user;
}

export function clearAdminSession() {
  if (typeof window !== "undefined") sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export async function logoutAdminAccount() {
  try {
    await authRequest("/api/auth/logout", {});
  } finally {
    clearAdminSession();
  }
}

export const requestPasswordReset = (email) =>
  authRequest("/api/auth/forgot-password", { email });

function getAccessToken() {
  return typeof window === "undefined"
    ? ""
    : sessionStorage.getItem(ACCESS_TOKEN_KEY) || "";
}

async function adminRequest(path, apiKey, options = {}) {
  const accessToken = getAccessToken();
  const headers = {
    "Content-Type": "application/json",
    ...(apiKey ? { "x-api-key": apiKey } : {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.headers || {}),
  };
  const response = await fetch(API + path, { ...options, headers, credentials: "include" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const getAdminStats = (apiKey) =>
  adminRequest("/api/admin/stats", apiKey);

export const getAdminPricing = (apiKey) =>
  adminRequest("/api/admin/pricing", apiKey);

export const getAdminServices = (apiKey) =>
  adminRequest("/api/admin/services", apiKey);

export const createAdminService = (apiKey, service) =>
  adminRequest("/api/admin/services", apiKey, {
    method: "POST",
    body: JSON.stringify(service),
  });

export const updateAdminService = (apiKey, id, service) =>
  adminRequest(`/api/admin/services/${id}`, apiKey, {
    method: "PUT",
    body: JSON.stringify(service),
  });

export const createAdminSubject = (apiKey, subject) =>
  adminRequest("/api/admin/pricing/subjects", apiKey, {
    method: "POST",
    body: JSON.stringify(subject),
  });

export const updateAdminSubject = (apiKey, id, subject) =>
  adminRequest(`/api/admin/pricing/subjects/${id}`, apiKey, {
    method: "PUT",
    body: JSON.stringify(subject),
  });

export const getAdminPaymentAnalytics = (apiKey, range) => {
  const search = new URLSearchParams(range);
  return adminRequest(`/api/admin/payments/analytics?${search}`, apiKey);
};

export const getAdminCustomers = (apiKey, params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
  return adminRequest(`/api/admin/customers?${search}`, apiKey);
};

export const getAdminRegisteredUsers = (apiKey, params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
  return adminRequest(`/api/admin/users?${search}`, apiKey);
};

export const updateAdminUserRole = (apiKey, userId, role) =>
  adminRequest(`/api/admin/users/${userId}/role`, apiKey, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });

export const getAdminOrders = (apiKey, params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
  return adminRequest(`/api/admin/orders?${search}`, apiKey);
};

export const getAdminExperts = (apiKey) =>
  adminRequest("/api/admin/experts", apiKey);

export const getAdminOrderAnalytics = (apiKey, range) => {
  const search = new URLSearchParams(range);
  return adminRequest(`/api/admin/orders/analytics?${search}`, apiKey);
};

export const approveAdminExpert = (apiKey, profileId, approved) =>
  adminRequest(`/api/admin/experts/${profileId}/approval`, apiKey, {
    method: "PATCH",
    body: JSON.stringify({ approved }),
  });

export const assignAdminOrder = (apiKey, orderId, expertId) =>
  adminRequest(`/api/admin/orders/${orderId}/assign`, apiKey, {
    method: "PATCH",
    body: JSON.stringify({ expertId }),
  });

export const setAdminOrderStatus = (apiKey, orderId, status) =>
  adminRequest(`/api/admin/orders/${orderId}/status`, apiKey, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

export const generateAdminOrderOutline = (apiKey, orderId) =>
  adminRequest(`/api/admin/orders/${orderId}/outline`, apiKey, {
    method: "POST",
  });

export const getAdminOrderFileDownload = (apiKey, orderId, fileId) =>
  adminRequest(`/api/admin/orders/${orderId}/files/${fileId}`, apiKey);

export const getAdminOrderMessages = (apiKey, orderId) =>
  adminRequest(`/api/admin/orders/${orderId}/messages`, apiKey);

export const sendAdminOrderMessage = (apiKey, orderId, text) =>
  adminRequest(`/api/admin/orders/${orderId}/messages`, apiKey, {
    method: "POST",
    body: JSON.stringify({ text }),
  });

export const getAdminNotificationCounts = (apiKey, cursors = {}) => {
  const search = new URLSearchParams(
    Object.entries(cursors).filter(([, value]) => value !== "" && value != null)
  );
  return adminRequest(`/api/admin/notifications?${search}`, apiKey);
};

export const getAdminInquiries = (apiKey, params = {}) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
  return adminRequest(`/api/admin/inquiries?${search}`, apiKey);
};

export const getAdminInquiry = (apiKey, id) =>
  adminRequest(`/api/admin/inquiries/${id}`, apiKey);

export const updateInquiryStatus = (apiKey, id, status) =>
  adminRequest(`/api/admin/inquiries/${id}/status`, apiKey, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

export const replyToAdminInquiry = (apiKey, id, text) =>
  adminRequest(`/api/admin/inquiries/${id}/replies`, apiKey, {
    method: "POST",
    body: JSON.stringify({ text }),
  });

export const generateAdminInquiryOutline = (apiKey, id) =>
  adminRequest(`/api/admin/inquiries/${id}/outline`, apiKey, {
    method: "POST",
  });
