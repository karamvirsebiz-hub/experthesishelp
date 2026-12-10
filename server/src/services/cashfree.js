const crypto = require("crypto");

const API_VERSION = "2026-01-01";
const PLACEHOLDER_VALUES = /^(?:replace-me|replace_me|your-api-key)$/i;

function getCashfreeConfig() {
  const appId = (process.env.CASHFREE_APP_ID || "").trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
  const mode = (process.env.CASHFREE_ENV || "sandbox").trim().toLowerCase();

  if (!appId || PLACEHOLDER_VALUES.test(appId) || !secretKey || PLACEHOLDER_VALUES.test(secretKey)) {
    const error = new Error("Cashfree is not configured. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY to the server .env file.");
    error.status = 503;
    throw error;
  }
  if (!["sandbox", "production"].includes(mode)) {
    const error = new Error("CASHFREE_ENV must be either sandbox or production.");
    error.status = 503;
    throw error;
  }

  return {
    appId,
    secretKey,
    mode,
    baseUrl: mode === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg",
  };
}

function getCashfreeMode() {
  return getCashfreeConfig().mode;
}

function normalizeCashfreePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (!/^\d{10}$/.test(digits)) {
    const error = new Error("Enter a valid 10-digit phone number for Cashfree checkout.");
    error.status = 400;
    throw error;
  }
  return digits;
}

function getClientUrl(path) {
  const origin = (process.env.CLIENT_URL || "").split(",").map((value) => value.trim()).find(Boolean);
  if (!origin) {
    const error = new Error("CLIENT_URL is not configured. Add the frontend URL to the server .env file.");
    error.status = 503;
    throw error;
  }
  return `${origin.replace(/\/+$/, "")}${path}`;
}

async function cashfreeRequest(path, { method = "GET", body, idempotencyKey } = {}) {
  const config = getCashfreeConfig();
  const headers = {
    "x-client-id": config.appId,
    "x-client-secret": config.secretKey,
    "x-api-version": API_VERSION,
    Accept: "application/json",
  };
  if (body) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["x-idempotency-key"] = idempotencyKey;

  let response;
  try {
    response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error("Could not connect to Cashfree. Please try again.");
    error.status = 502;
    throw error;
  }
  const responseText = await response.text();
  let data;
  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    const error = new Error("Cashfree returned an invalid response.");
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const detail = typeof data.message === "string" ? `: ${data.message}` : "";
    const error = new Error(`Cashfree API request failed (${response.status})${detail}`);
    error.status = 502;
    throw error;
  }
  return data;
}

async function createCashfreeOrder(order) {
  return cashfreeRequest("/orders", {
    method: "POST",
    idempotencyKey: crypto.randomUUID(),
    body: order,
  });
}

async function fetchCashfreeOrder(orderId) {
  return cashfreeRequest(`/orders/${encodeURIComponent(orderId)}`);
}

function verifyCashfreeWebhookSignature(rawBody, timestamp, signature) {
  const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
  if (
    !secretKey ||
    PLACEHOLDER_VALUES.test(secretKey) ||
    !Buffer.isBuffer(rawBody) ||
    typeof timestamp !== "string" ||
    !timestamp ||
    typeof signature !== "string" ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(signature)
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(timestamp)
    .update(rawBody)
    .digest();
  const received = Buffer.from(signature, "base64");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

module.exports = {
  cashfreeRequest,
  createCashfreeOrder,
  fetchCashfreeOrder,
  getCashfreeMode,
  getClientUrl,
  normalizeCashfreePhone,
  verifyCashfreeWebhookSignature,
};
