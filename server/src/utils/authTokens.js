const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const ISSUER = "scholaredge-api";
const AUDIENCE = "scholaredge-client";
const ACCESS_TTL = "15m";
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

function getSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    const error = new Error("JWT_SECRET must be set to at least 32 characters");
    error.status = 500;
    throw error;
  }
  return process.env.JWT_SECRET;
}

function getRefreshSecret() {
  return crypto.createHmac("sha256", getSecret()).update("scholaredge:refresh:v1").digest();
}

function signAccessToken(user) {
  return jwt.sign(
    { role: user.role, type: "access" },
    getSecret(),
    { subject: String(user._id), issuer: ISSUER, audience: AUDIENCE, expiresIn: ACCESS_TTL, algorithm: "HS256" }
  );
}

function signRefreshToken(userId) {
  return jwt.sign(
    { type: "refresh" },
    getRefreshSecret(),
    { subject: String(userId), issuer: ISSUER, audience: AUDIENCE, expiresIn: REFRESH_TTL_SECONDS, algorithm: "HS256" }
  );
}

function verifyAccessToken(token) {
  const claims = jwt.verify(token, getSecret(), {
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithms: ["HS256"],
  });
  if (claims.type !== "access") throw new Error("Invalid access token");
  return claims;
}

function verifyRefreshToken(token) {
  const claims = jwt.verify(token, getRefreshSecret(), {
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithms: ["HS256"],
  });
  if (claims.type !== "refresh") throw new Error("Invalid refresh token");
  return claims;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function refreshTokenExpiresAt() {
  return new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);
}

function setRefreshCookie(res, token) {
  const secure = process.env.NODE_ENV === "production";
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
    maxAge: REFRESH_TTL_SECONDS * 1000,
  });
}

function clearRefreshCookie(res) {
  const secure = process.env.NODE_ENV === "production";
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api/auth",
  });
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  refreshTokenExpiresAt,
  setRefreshCookie,
  clearRefreshCookie,
};
