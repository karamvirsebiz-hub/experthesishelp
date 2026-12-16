const API = process.env.NEXT_PUBLIC_API_URL || "/gateway";
const ACCESS_TOKEN_KEY = "scholaredge_access_token";
const SESSION_USER_KEY = "scholaredge_session_user";
let refreshPromise;
let pricingPromise;

function getAccessToken() {
  return typeof window === "undefined" ? "" : sessionStorage.getItem(ACCESS_TOKEN_KEY) || "";
}

export function getSessionUser() {
  if (typeof window === "undefined") return null;
  try {
    const user = sessionStorage.getItem(SESSION_USER_KEY);
    return user ? JSON.parse(user) : null;
  } catch {
    sessionStorage.removeItem(SESSION_USER_KEY);
    return null;
  }
}

function setSessionUser(user) {
  if (typeof window === "undefined") return;
  if (user) sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
  else sessionStorage.removeItem(SESSION_USER_KEY);
  window.dispatchEvent(new Event("scholaredge-auth-change"));
}

function setAccessToken(token, user) {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
    if (user) sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event("scholaredge-auth-change"));
  }
}

function clearAccessToken() {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    window.dispatchEvent(new Event("scholaredge-auth-change"));
  }
}

async function readResponse(res) {
  return res.status === 204 ? {} : res.json().catch(() => ({}));
}

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const res = await fetch(API + "/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
      const data = await readResponse(res);
      if (!res.ok || typeof data.accessToken !== "string" || !data.accessToken) {
        clearAccessToken();
        return false;
      }
      setAccessToken(data.accessToken, data.user);
      return true;
    })().finally(() => {
      refreshPromise = undefined;
    });
  }
  return refreshPromise;
}

async function authenticatedRequest(path, options = {}, retry = true) {
  const headers = { ...(options.headers || {}) };
  if (getAccessToken()) headers.Authorization = `Bearer ${getAccessToken()}`;
  if (options.body && (typeof FormData === "undefined" || !(options.body instanceof FormData))) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(API + path, { ...options, headers, credentials: "include" });
  if (res.status === 401 && retry && await refreshAccessToken()) {
    return authenticatedRequest(path, options, false);
  }
  const data = await readResponse(res);
  if (!res.ok) {
    const message = data.issues
      ? data.issues.map((issue) => `${issue.field}: ${issue.message}`).join(", ")
      : data.error || "Request failed";
    throw new Error(message);
  }
  return data;
}

async function post(path, body) {
  const res = await fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "include" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.issues ? data.issues.map((i) => `${i.field}: ${i.message}`).join(", ") : data.error || "Request failed");
  return data;
}
export const saveInquiry = (payload) =>
  authenticatedRequest("/api/inquiries", { method: "POST", body: JSON.stringify(payload) });
export const startCheckout = (inquiryId, phone) =>
  authenticatedRequest("/api/payments/checkout", { method: "POST", body: JSON.stringify({ inquiryId, phone }) });

export const getPaymentStatus = (orderId) =>
  authenticatedRequest(`/api/cashfree/verify?orderId=${encodeURIComponent(orderId)}`);

export async function requestPasswordReset(email) {
  return post("/api/auth/forgot-password", { email });
}

export async function resetPassword(token, password) {
  return post("/api/auth/reset-password", { token, password });
}

export async function registerAccount(payload) {
  const data = await post("/api/auth/register", payload);
  setAccessToken(data.accessToken, data.user);
  return data;
}

export async function loginAccount(payload) {
  const data = await post("/api/auth/login", payload);
  setAccessToken(data.accessToken, data.user);
  return data;
}

export async function restoreSession() {
  if (!await refreshAccessToken()) return null;
  const { user } = await authenticatedRequest("/api/auth/me", {}, false);
  setSessionUser(user);
  return user;
}

export async function logoutAccount() {
  try {
    await authenticatedRequest("/api/auth/logout", { method: "POST" });
  } finally {
    clearAccessToken();
  }
}

export async function updateAccountProfile(payload) {
  const { user } = await authenticatedRequest("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  setSessionUser(user);
  return user;
}

export const createServiceOrder = (payload) =>
  authenticatedRequest("/api/orders", { method: "POST", body: JSON.stringify(payload) });

export const getOrders = (params = {}) => {
  const search = new URLSearchParams(params);
  const query = search.toString();
  return authenticatedRequest(`/api/orders${query ? `?${query}` : ""}`);
};

export const getInquiries = () =>
  authenticatedRequest("/api/inquiries");

export const getOrder = (orderId) =>
  authenticatedRequest(`/api/orders/${encodeURIComponent(orderId)}`);

export const getGuide = (orderId) =>
  authenticatedRequest(`/api/guide/${encodeURIComponent(orderId)}`);

export function uploadOrderFile(orderId, file, deliverable = false) {
  const body = new FormData();
  body.append("file", file);
  const path = deliverable ? `/api/orders/${orderId}/deliverables` : `/api/orders/${orderId}/files`;
  return authenticatedRequest(path, { method: "POST", body });
}

export function uploadOrderDeliverables(orderId, files) {
  const body = new FormData();
  Array.from(files).forEach((file) => body.append("files", file));
  return authenticatedRequest(`/api/orders/${orderId}/deliverables`, { method: "POST", body });
}

export const getFileDownload = (orderId, fileId) =>
  authenticatedRequest(`/api/orders/${orderId}/files/${fileId}`);

export const getOrderMessages = (orderId) =>
  authenticatedRequest(`/api/orders/${orderId}/messages`);

export const sendOrderMessage = (orderId, text) =>
  authenticatedRequest(`/api/orders/${orderId}/messages`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });

export const updateOrderStatus = (orderId, status) =>
  authenticatedRequest(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

export const getAIUsage = () =>
  authenticatedRequest("/api/ai/usage");

export const runAIFeature = (feature, payload) =>
  authenticatedRequest(`/api/ai/${encodeURIComponent(feature)}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const createThesisProject = (payload) =>
  authenticatedRequest("/api/thesis-projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getThesisProjects = () =>
  authenticatedRequest("/api/thesis-projects");

export const getThesisProject = (projectId) =>
  authenticatedRequest(`/api/thesis-projects/${encodeURIComponent(projectId)}`);

export const uploadThesisDataset = (projectId, file) => {
  const body = new FormData();
  body.append("dataset", file);
  return authenticatedRequest(`/api/thesis-projects/${encodeURIComponent(projectId)}/dataset`, {
    method: "POST",
    body,
  });
};

export const regenerateThesisChapter = (projectId, chapterKey) =>
  authenticatedRequest(`/api/thesis-projects/${encodeURIComponent(projectId)}/regenerate/${encodeURIComponent(chapterKey)}`, {
    method: "POST",
  });

export const cancelThesisProject = (projectId) =>
  authenticatedRequest(`/api/thesis-projects/${encodeURIComponent(projectId)}/cancel`, {
    method: "POST",
  });

export const getThesisDownload = (projectId, format) =>
  authenticatedRequest(`/api/thesis-projects/${encodeURIComponent(projectId)}/download/${encodeURIComponent(format)}`);

export const getExpertProfile = () => authenticatedRequest("/api/expert/profile");

export const getExpertEarnings = () => authenticatedRequest("/api/expert/profile/earnings");

export const saveExpertProfile = (profile) =>
  authenticatedRequest("/api/expert/profile", {
    method: "PUT",
    body: JSON.stringify(profile),
  });

export async function getPricing() {
  if (!pricingPromise) {
    pricingPromise = (async () => {
      const res = await fetch(API + "/api/pricing");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load package pricing");
      return data;
    })().finally(() => {
      pricingPromise = undefined;
    });
  }
  return pricingPromise;
}

export async function getServices() {
  const res = await fetch(API + "/api/services");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load services");
  return data;
}

