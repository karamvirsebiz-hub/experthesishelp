const router = require("express").Router();
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const User = require("../models/User");
const { asyncHandler } = require("../middleware/common");
const { authenticate } = require("../middleware/auth");
const { sendPasswordResetEmail } = require("../services/email");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  refreshTokenExpiresAt,
  setRefreshCookie,
  clearRefreshCookie,
} = require("../utils/authTokens");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Try again later." },
});

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128).refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes"
  ),
  phone: z.string().trim().max(30).optional().default(""),
  university: z.string().trim().max(160).optional().default(""),
}).strict();

const adminRegistrationSchema = z.object({
  name: registrationSchema.shape.name,
  email: registrationSchema.shape.email,
  password: registrationSchema.shape.password,
}).strict();

const loginSchema = z.object({
  email: z.string().trim().email().max(160).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
}).strict();
const emailSchema = z.object({
  email: z.string().trim().email().max(160).transform((value) => value.toLowerCase()),
}).strict();
const resetPasswordSchema = z.object({
  token: z.string().min(32).max(200),
  password: registrationSchema.shape.password,
}).strict();

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  university: z.string().trim().max(160).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    university: user.university,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  };
}

async function createSession(user, res, recordLogin = false) {
  const refreshToken = signRefreshToken(user._id);
  const update = {
    $set: {
      refreshTokenHash: hashToken(refreshToken),
      refreshTokenExpiresAt: refreshTokenExpiresAt(),
    },
  };
  if (recordLogin) {
    update.$set.lastLoginAt = new Date();
    update.$inc = { loginCount: 1 };
  }
  const sessionUser = await User.findByIdAndUpdate(user._id, update, {
    new: true,
    runValidators: true,
  }).select("name email role phone university isVerified createdAt");
  if (!sessionUser) {
    const error = new Error("Account no longer exists");
    error.status = 401;
    throw error;
  }
  setRefreshCookie(res, refreshToken);
  return signAccessToken(sessionUser);
}

router.post("/register", authLimiter, asyncHandler(async (req, res) => {
  const input = registrationSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, 12);
  let user;
  try {
    user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      phone: input.phone,
      university: input.university,
      role: "student",
      lastLoginAt: new Date(),
      loginCount: 1,
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "An account with this email already exists" });
    throw error;
  }
  const accessToken = await createSession(user, res);
  res.status(201).json({ accessToken, user: publicUser(user) });
}));

router.get("/admin/setup", asyncHandler(async (req, res) => {
  res.json({ available: !(await User.exists({ role: "admin" })) });
}));

router.post("/admin/register", authLimiter, asyncHandler(async (req, res) => {
  const input = adminRegistrationSchema.parse(req.body);
  if (await User.exists({ role: "admin" })) {
    return res.status(409).json({ error: "An admin account already exists." });
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  let user;
  try {
    user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: "admin",
      isVerified: true,
      lastLoginAt: new Date(),
      loginCount: 1,
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "An account with this email already exists." });
    throw error;
  }

  const accessToken = await createSession(user, res);
  res.status(201).json({ accessToken, user: publicUser(user) });
}));

router.post("/login", authLimiter, asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }
  const accessToken = await createSession(user, res, true);
  res.json({ accessToken, user: publicUser(user) });
}));

router.post("/admin/login", authLimiter, asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect" });
  }
  if (user.role !== "admin") {
    return res.status(403).json({ error: "This account does not have admin access." });
  }
  const accessToken = await createSession(user, res, true);
  res.json({ accessToken, user: publicUser(user) });
}));

router.post("/forgot-password", authLimiter, asyncHandler(async (req, res) => {
  const { email } = emailSchema.parse(req.body);
  const user = await User.findOne({ email });
  if (!user) {
    return res.json({ message: "If an account exists for that email, a password reset link will be sent." });
  }
  const token = crypto.randomBytes(32).toString("hex");
  user.passwordResetTokenHash = hashToken(token);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (error) {
    await User.updateOne(
      { _id: user._id, passwordResetTokenHash: hashToken(token) },
      { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } }
    );
    console.error("Password recovery email delivery failed:", error.message);
  }
  res.json({ message: "If an account exists for that email, a password reset link will be sent." });
}));

router.post("/reset-password", authLimiter, asyncHandler(async (req, res) => {
  const { token, password } = resetPasswordSchema.parse(req.body);
  const passwordResetTokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select("+passwordResetTokenHash +passwordResetExpiresAt");
  if (!user) {
    return res.status(400).json({ error: "This password reset link is invalid or has expired. Request a new one." });
  }
  user.passwordHash = await bcrypt.hash(password, 12);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokenHash = undefined;
  user.refreshTokenExpiresAt = undefined;
  await user.save();
  res.json({ message: "Password reset successfully. You can now sign in with your new password." });
}));

router.post("/refresh", authLimiter, asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) {
    clearRefreshCookie(res);
    return res.status(401).json({ error: "Refresh session expired. Please sign in again." });
  }

  let claims;
  try {
    claims = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    return res.status(401).json({ error: "Refresh session expired. Please sign in again." });
  }

  const tokenHash = hashToken(token);
  const user = await User.findById(claims.sub).select("+refreshTokenHash +refreshTokenExpiresAt");
  if (
    !user ||
    !user.refreshTokenHash ||
    !user.refreshTokenExpiresAt ||
    user.refreshTokenExpiresAt <= new Date() ||
    !crypto.timingSafeEqual(Buffer.from(tokenHash, "hex"), Buffer.from(user.refreshTokenHash, "hex"))
  ) {
    clearRefreshCookie(res);
    return res.status(401).json({ error: "Refresh session expired. Please sign in again." });
  }

  const nextRefreshToken = signRefreshToken(user._id);
  const nextRefreshHash = hashToken(nextRefreshToken);
  const nextRefreshExpiry = refreshTokenExpiresAt();
  const currentUser = await User.findOneAndUpdate(
    { _id: user._id, refreshTokenHash: tokenHash, refreshTokenExpiresAt: { $gt: new Date() } },
    { $set: { refreshTokenHash: nextRefreshHash, refreshTokenExpiresAt: nextRefreshExpiry } },
    { new: true }
  ).select("name email role phone university isVerified createdAt");
  if (!currentUser) {
    clearRefreshCookie(res);
    return res.status(401).json({ error: "Refresh session expired. Please sign in again." });
  }

  setRefreshCookie(res, nextRefreshToken);
  res.json({ accessToken: signAccessToken(currentUser), user: publicUser(currentUser) });
}));

router.post("/logout", asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    await User.updateOne(
      { refreshTokenHash: hashToken(token) },
      { $unset: { refreshTokenHash: 1, refreshTokenExpiresAt: 1 } }
    );
  }
  clearRefreshCookie(res);
  res.status(204).end();
}));

router.get("/me", authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch("/me", authenticate, asyncHandler(async (req, res) => {
  const input = profileUpdateSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: input },
    { new: true, runValidators: true }
  ).select("name email role phone university isVerified createdAt");
  if (!user) return res.status(401).json({ error: "Authentication required" });
  res.json({ user: publicUser(user) });
}));

module.exports = router;
