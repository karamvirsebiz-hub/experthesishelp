const { verifyAccessToken } = require("../utils/authTokens");
const User = require("../models/User");

function unauthorized(res) {
  return res.status(401).json({ error: "Authentication required" });
}

async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) return unauthorized(res);

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    return unauthorized(res);
  }

  try {
    const user = await User.findById(claims.sub).select("name email role phone university isVerified createdAt");
    if (!user) return unauthorized(res);
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

module.exports = { authenticate, requireRole };
