const router = require("express").Router();
const { z } = require("zod");
const Inquiry = require("../models/Inquiry");
const { calculate } = require("../utils/price");
const { LEVELS, TURNAROUND, ADDONS, CURRENCIES } = require("../config/pricing");
const { asyncHandler } = require("../middleware/common");
const { authenticate } = require("../middleware/auth");
const rateLimit = require("express-rate-limit");

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many inquiry submissions. Please try again later." },
});

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(30).optional().default(""),
  deadline: z.string().trim().max(20).optional().default(""),
  details: z.string().trim().max(2000).optional().default(""),
  targetPages: z.number().int().refine((value) => [100, 200, 300].includes(value), "Target length must be 100, 200, or 300 pages").default(100),
  service: z.string().trim().min(1).max(100),
  subject: z.string().trim().min(1).max(100),
  packageId: z.enum(["demo", "basic", "complete"]).optional(),
  level: z.enum(Object.keys(LEVELS)),
  turnaround: z.enum(Object.keys(TURNAROUND)),
  addons: z.array(z.enum(Object.keys(ADDONS))).max(10).default([]),
  amount: z.number().positive(),
  currency: z.enum(Object.keys(CURRENCIES)),
});

// Live quote (no DB write)
router.post("/quote", asyncHandler(async (req, res) => {
  const d = schema.partial({ name: true, email: true }).parse({ name: "xx", email: "a@b.co", ...req.body });
  const p = await calculate(d);
  res.json({ currency: d.currency, total: p.total, usd: p.usd });
}));

// Save inquiry
router.post("/", inquiryLimiter, authenticate, asyncHandler(async (req, res) => {
  const d = schema.parse({ ...req.body, name: req.user.name, email: req.user.email });
  const p = await calculate(d);
  const doc = await Inquiry.create({
    user: req.user._id, name: d.name, email: d.email, phone: d.phone, deadline: d.deadline, details: d.details,
    targetPages: d.targetPages,
    service: p.packageName || d.service, subject: d.subject, packageId: d.packageId, packageName: p.packageName,
    level: d.packageId ? undefined : d.level,
    turnaround: d.packageId ? undefined : d.turnaround,
    addons: d.addons,
    units: p.units, currency: d.currency, usdTotal: p.usd, total: p.total, amountMinor: p.amountMinor,
  });
  res.status(201).json({ id: doc._id, total: doc.total, currency: doc.currency });
}));

router.get("/", authenticate, asyncHandler(async (req, res) => {
  const items = await Inquiry.find({ user: req.user._id })
    .select("service subject packageName status replies createdAt targetPages researchPlan")
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("replies.sender", "name");
  res.json({ items });
}));

module.exports = router;
