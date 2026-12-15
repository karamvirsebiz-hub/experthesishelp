const router = require("express").Router();
const mongoose = require("mongoose");
const { z } = require("zod");
const Inquiry = require("../models/Inquiry");
const Order = require("../models/Order");
const ExpertProfile = require("../models/ExpertProfile");
const Payment = require("../models/Payment");
const User = require("../models/User");
const Message = require("../models/Message");
const { getSubjectPricing, invalidateSubjectPricingCache } = require("../utils/subjectPricing");
const { asyncHandler, adminOnly } = require("../middleware/common");
const { hasPdfAndDocx } = require("../utils/deliverableFiles");
const { getPrivateDownloadUrl } = require("../services/privateFiles");
const { createStoredResearchPlan } = require("../services/aiGeneration");

router.use(adminOnly); // send header:  x-api-key: <ADMIN_API_KEY>

const subjectInput = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
  packages: z.array(z.object({
    key: z.enum(["demo", "basic", "complete"]),
    name: z.string().trim().min(2).max(40),
    description: z.string().trim().max(300).default(""),
    priceUsd: z.number().min(0).max(100000),
    active: z.boolean(),
  })).length(3),
}).superRefine((subject, context) => {
  const keys = subject.packages.map((item) => item.key);
  if (new Set(keys).size !== 3 || !["demo", "basic", "complete"].every((key) => keys.includes(key))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["packages"], message: "Add exactly one demo, basic, and complete package" });
  }
});

const pendingStatuses = ["new", "contacted", "awaiting_payment"];
const DAY_MS = 24 * 60 * 60 * 1000;

function getDateRange(query) {
  const today = new Date();
  const to = query.to || today.toISOString().slice(0, 10);
  const from = query.from || new Date(Date.parse(`${to}T00:00:00Z`) - 29 * DAY_MS).toISOString().slice(0, 10);
  const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!isDate(from) || !isDate(to)) {
    const error = new Error("Dates must use YYYY-MM-DD format");
    error.status = 400;
    throw error;
  }
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(Date.parse(`${to}T00:00:00.000Z`) + DAY_MS);
  if (start >= end || (end - start) / DAY_MS > 366) {
    const error = new Error("Choose a date range of up to 366 days");
    error.status = 400;
    throw error;
  }
  return { from, to, start, end };
}

function dailyGroup(dateField) {
  return {
    $dateToString: { format: "%Y-%m-%d", date: `$${dateField}`, timezone: "UTC" },
  };
}

router.get("/inquiries", asyncHandler(async (req, res) => {
  const page = Math.max(1, +req.query.page || 1), limit = Math.min(100, +req.query.limit || 20);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.$or = ["name", "email", "service"].map((f) => ({ [f]: new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }));
  const [items, total] = await Promise.all([
    Inquiry.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Inquiry.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
}));

router.get("/stats", asyncHandler(async (req, res) => {
  const by = await Inquiry.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
  const rev = await Inquiry.aggregate([{ $match: { status: "paid" } }, { $group: { _id: "$currency", revenue: { $sum: "$total" } } }]);
  res.json({ byStatus: by, revenueByCurrency: rev });
}));

router.get("/pricing", asyncHandler(async (req, res) => {
  const catalog = await getSubjectPricing();
  res.json({ subjects: catalog.subjects });
}));

router.post("/pricing/subjects", asyncHandler(async (req, res) => {
  const subject = subjectInput.parse(req.body);
  const catalog = await getSubjectPricing();
  if (catalog.subjects.some((item) => item.name.toLowerCase() === subject.name.toLowerCase())) {
    return res.status(409).json({ error: "A subject with this name already exists" });
  }
  catalog.subjects.push(subject);
  await catalog.save();
  invalidateSubjectPricingCache();
  res.status(201).json({ subjects: catalog.subjects });
}));

router.put("/pricing/subjects/:id", asyncHandler(async (req, res) => {
  const subject = subjectInput.parse(req.body);
  const catalog = await getSubjectPricing();
  const current = catalog.subjects.id(req.params.id);
  if (!current) return res.status(404).json({ error: "Subject not found" });
  if (catalog.subjects.some((item) => item.id !== req.params.id && item.name.toLowerCase() === subject.name.toLowerCase())) {
    return res.status(409).json({ error: "A subject with this name already exists" });
  }
  current.set(subject);
  await catalog.save();
  invalidateSubjectPricingCache();
  res.json({ subjects: catalog.subjects });
}));

router.get("/payments/analytics", asyncHandler(async (req, res) => {
  const range = getDateRange(req.query);
  const createdInRange = { createdAt: { $gte: range.start, $lt: range.end } };
  const paidInRange = { status: "paid", paidAt: { $gte: range.start, $lt: range.end } };
  const pendingInRange = { ...createdInRange, status: { $in: pendingStatuses } };
  const [paidByCurrency, pendingByCurrency, paidByDay, pendingByDay, activityByDay, inquiryCount, pendingCount, paidCount, customerCount] = await Promise.all([
    Inquiry.aggregate([
      { $match: paidInRange },
      { $group: { _id: "$currency", amount: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Inquiry.aggregate([
      { $match: pendingInRange },
      { $group: { _id: "$currency", amount: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Inquiry.aggregate([
      { $match: paidInRange },
      { $group: { _id: { day: dailyGroup("paidAt"), currency: "$currency" }, amount: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    Inquiry.aggregate([
      { $match: pendingInRange },
      { $group: { _id: { day: dailyGroup("createdAt"), currency: "$currency" }, amount: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    Inquiry.aggregate([
      { $match: createdInRange },
      { $group: { _id: { day: dailyGroup("createdAt"), email: "$email" }, inquiries: { $sum: 1 } } },
      { $group: { _id: "$_id.day", inquiries: { $sum: "$inquiries" }, customers: { $sum: 1 } } },
    ]),
    Inquiry.countDocuments(createdInRange),
    Inquiry.countDocuments(pendingInRange),
    Inquiry.countDocuments(paidInRange),
    Inquiry.aggregate([
      { $match: createdInRange },
      { $group: { _id: "$email" } },
      { $count: "count" },
    ]),
  ]);

  const trend = [];
  for (let timestamp = range.start.getTime(); timestamp < range.end.getTime(); timestamp += DAY_MS) {
    trend.push({ date: new Date(timestamp).toISOString().slice(0, 10), received: {}, pending: {}, inquiries: 0, customers: 0 });
  }
  const byDate = new Map(trend.map((item) => [item.date, item]));
  paidByDay.forEach((item) => {
    const day = byDate.get(item._id.day);
    if (day) day.received[item._id.currency] = { amount: item.amount, count: item.count };
  });
  pendingByDay.forEach((item) => {
    const day = byDate.get(item._id.day);
    if (day) day.pending[item._id.currency] = { amount: item.amount, count: item.count };
  });
  activityByDay.forEach((item) => {
    const day = byDate.get(item._id);
    if (day) {
      day.inquiries = item.inquiries;
      day.customers = item.customers;
    }
  });

  res.json({
    from: range.from,
    to: range.to,
    summary: {
      inquiryCount,
      customerCount: customerCount[0]?.count || 0,
      paidCount,
      pendingCount,
      paidByCurrency,
      pendingByCurrency,
    },
    trend,
  });
}));

router.get("/customers", asyncHandler(async (req, res) => {
  const range = getDateRange(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { createdAt: { $gte: range.start, $lt: range.end } };
  if (req.query.q) {
    const search = String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["name", "email"].map((field) => ({ [field]: new RegExp(search, "i") }));
  }
  const [result] = await Inquiry.aggregate([
    { $match: filter },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$email",
        name: { $first: "$name" },
        email: { $first: "$email" },
        lastInquiryAt: { $first: "$createdAt" },
        inquiryCount: { $sum: 1 },
        paidCount: { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
        latestStatus: { $first: "$status" },
      },
    },
    { $sort: { lastInquiryAt: -1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ]);
  const total = result?.total[0]?.count || 0;
  res.json({ items: result?.items || [], total, page, pages: Math.ceil(total / limit) });
}));

router.get("/orders", asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const [items, total] = await Promise.all([
    Order.find()
      .populate("student", "name email")
      .populate("service", "title category")
      .populate("assignedExpert", "name email")
      .populate("payment", "amount currency status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
}));

router.get("/orders/:orderId/files/:fileId", asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) return res.status(404).json({ error: "Order not found" });
  const file = order.uploadedFiles.id(req.params.fileId) || order.deliverables.id(req.params.fileId);
  if (!file || !file.publicId) return res.status(404).json({ error: "File not found" });
  res.json({ url: getPrivateDownloadUrl(file) });
}));

router.get("/orders/:orderId/messages", asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId).select("_id");
  if (!order) return res.status(404).json({ error: "Order not found" });
  const items = await Message.find({ order: order._id })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate("sender", "name role");
  res.json({ items: items.reverse() });
}));

router.post("/orders/:orderId/messages", asyncHandler(async (req, res) => {
  const { text } = z.object({
    text: z.string().trim().min(1).max(3000),
  }).strict().parse(req.body);
  const order = await Order.findById(req.params.orderId).select("_id");
  if (!order) return res.status(404).json({ error: "Order not found" });
  const message = await Message.create({
    order: order._id,
    sender: req.user?._id,
    senderName: req.user?.name || "ScholarEdge Admin",
    text,
  });
  await message.populate("sender", "name role");
  res.status(201).json({ message });
}));

router.get("/users", asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  if (req.query.role) filter.role = z.enum(["student", "expert", "admin"]).parse(req.query.role);
  if (req.query.q) {
    const search = String(req.query.q).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["name", "email"].map((field) => ({ [field]: new RegExp(search, "i") }));
  }
  const [items, total, summaryResult] = await Promise.all([
    User.find(filter).select("name email role phone university createdAt lastLoginAt loginCount").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
    User.aggregate([{
      $group: {
        _id: null,
        registeredCount: { $sum: 1 },
        loggedInUsers: { $sum: { $cond: [{ $gt: [{ $ifNull: ["$loginCount", 0] }, 0] }, 1, 0] } },
        totalSignIns: { $sum: { $ifNull: ["$loginCount", 0] } },
        studentCount: { $sum: { $cond: [{ $eq: ["$role", "student"] }, 1, 0] } },
        expertCount: { $sum: { $cond: [{ $eq: ["$role", "expert"] }, 1, 0] } },
        adminCount: { $sum: { $cond: [{ $eq: ["$role", "admin"] }, 1, 0] } },
      },
    }]),
  ]);
  const summary = summaryResult[0] || {
    registeredCount: 0,
    loggedInUsers: 0,
    totalSignIns: 0,
    studentCount: 0,
    expertCount: 0,
    adminCount: 0,
  };
  res.json({ items, total, page, pages: Math.ceil(total / limit), summary });
}));

router.get("/notifications", asyncHandler(async (req, res) => {
  const { inquiriesAfter, accountsAfter } = z.object({
    inquiriesAfter: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    accountsAfter: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  }).strict().parse(req.query);
  const inquiryCursor = inquiriesAfter ? new mongoose.Types.ObjectId(inquiriesAfter) : null;
  const accountCursor = accountsAfter ? new mongoose.Types.ObjectId(accountsAfter) : null;
  const [inquiryCount, latestInquiry, accountCount, latestAccount] = await Promise.all([
    inquiryCursor ? Inquiry.countDocuments({ _id: { $gt: inquiryCursor } }) : 0,
    Inquiry.findOne().sort({ _id: -1 }).select("_id"),
    accountCursor ? User.countDocuments({ _id: { $gt: accountCursor } }) : 0,
    User.findOne().sort({ _id: -1 }).select("_id"),
  ]);
  res.json({
    inquiries: { unreadCount: inquiryCount, latestId: latestInquiry ? String(latestInquiry._id) : "" },
    accounts: { unreadCount: accountCount, latestId: latestAccount ? String(latestAccount._id) : "" },
  });
}));

router.patch("/users/:id/role", asyncHandler(async (req, res) => {
  const { role } = z.object({ role: z.enum(["student", "expert"]) }).strict().parse(req.body);
  const user = await User.findById(req.params.id).select("name email role phone university createdAt lastLoginAt loginCount");
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.role === "admin") return res.status(409).json({ error: "Admin roles can only be changed from the server terminal" });
  if (user.role === "expert" && role === "student") {
    const activeOrder = await Order.exists({
      assignedExpert: user._id,
      status: { $in: ["assigned", "in_review"] },
    });
    if (activeOrder) return res.status(409).json({ error: "Reassign the expert's active orders before changing their role" });
  }
  const updatedUser = await User.findByIdAndUpdate(
    user._id,
    { $set: { role } },
    { new: true, runValidators: true }
  ).select("name email role phone university createdAt lastLoginAt loginCount");
  res.json({ user: updatedUser });
}));

router.get("/orders/analytics", asyncHandler(async (req, res) => {
  const range = getDateRange(req.query);
  const paidFilter = { status: "paid", paidAt: { $gte: range.start, $lt: range.end } };
  const pendingFilter = { status: "pending", createdAt: { $gte: range.start, $lt: range.end } };
  const orderFilter = { createdAt: { $gte: range.start, $lt: range.end } };
  const [paid, pending, failedCount, paidByDay, pendingByDay, orderStatuses, orderCount, studentCount] = await Promise.all([
    Payment.aggregate([
      { $match: paidFilter },
      { $group: { _id: null, amountPaise: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: pendingFilter },
      { $group: { _id: null, amountPaise: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    Payment.countDocuments({ status: "failed", createdAt: { $gte: range.start, $lt: range.end } }),
    Payment.aggregate([
      { $match: paidFilter },
      { $group: { _id: dailyGroup("paidAt"), amountPaise: { $sum: "$amount" } } },
    ]),
    Payment.aggregate([
      { $match: pendingFilter },
      { $group: { _id: dailyGroup("createdAt"), amountPaise: { $sum: "$amount" } } },
    ]),
    Order.aggregate([
      { $match: orderFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Order.countDocuments(orderFilter),
    Order.aggregate([
      { $match: orderFilter },
      { $group: { _id: "$student" } },
      { $count: "count" },
    ]),
  ]);
  const trend = [];
  for (let timestamp = range.start.getTime(); timestamp < range.end.getTime(); timestamp += DAY_MS) {
    trend.push({ date: new Date(timestamp).toISOString().slice(0, 10), receivedPaise: 0, pendingPaise: 0 });
  }
  const byDate = new Map(trend.map((item) => [item.date, item]));
  paidByDay.forEach((item) => {
    const day = byDate.get(item._id);
    if (day) day.receivedPaise = item.amountPaise;
  });
  pendingByDay.forEach((item) => {
    const day = byDate.get(item._id);
    if (day) day.pendingPaise = item.amountPaise;
  });
  res.json({
    from: range.from,
    to: range.to,
    summary: {
      paidAmountPaise: paid[0]?.amountPaise || 0,
      paidCount: paid[0]?.count || 0,
      pendingAmountPaise: pending[0]?.amountPaise || 0,
      pendingCount: pending[0]?.count || 0,
      failedCount,
      orderCount,
      studentCount: studentCount[0]?.count || 0,
      orderStatuses,
    },
    trend,
  });
}));

router.get("/experts", asyncHandler(async (req, res) => {
  const items = await ExpertProfile.find()
    .populate("user", "name email")
    .sort({ createdAt: -1 });
  res.json({ items });
}));

router.patch("/experts/:id/approval", asyncHandler(async (req, res) => {
  const { approved } = z.object({ approved: z.boolean() }).strict().parse(req.body);
  const profile = await ExpertProfile.findByIdAndUpdate(
    req.params.id,
    { $set: { approved } },
    { new: true, runValidators: true }
  ).populate("user", "name email");
  if (!profile) return res.status(404).json({ error: "Expert profile not found" });
  res.json({ profile });
}));

router.patch("/orders/:id/assign", asyncHandler(async (req, res) => {
  const { expertId } = z.object({
    expertId: z.string().regex(/^[a-f\d]{24}$/i),
  }).strict().parse(req.body);
  const [order, profile] = await Promise.all([
    Order.findById(req.params.id).populate("payment", "status"),
    ExpertProfile.findOne({ user: expertId, approved: true }),
  ]);
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (order.payment?.status !== "paid") {
    return res.status(409).json({ error: "Only paid orders can be assigned" });
  }
  if (["delivered", "cancelled"].includes(order.status)) {
    return res.status(409).json({ error: "Delivered or cancelled orders cannot be assigned" });
  }
  if (!profile) return res.status(400).json({ error: "Choose an approved expert" });
  order.assignedExpert = profile.user;
  order.status = "assigned";
  await order.save();
  await order.populate([
    { path: "student", select: "name email" },
    { path: "service", select: "title category" },
    { path: "assignedExpert", select: "name email" },
    { path: "payment", select: "amount currency status" },
  ]);
  res.json({ order });
}));

router.patch("/orders/:id/status", asyncHandler(async (req, res) => {
  const { status } = z.object({
    status: z.enum(["submitted", "assigned", "in_review", "cancelled", "delivered"]),
  }).strict().parse(req.body);
  const order = await Order.findById(req.params.id).populate("payment");
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (status === "delivered") {
    if (order.payment?.status !== "paid") {
      return res.status(409).json({ error: "Only paid orders can be approved for delivery" });
    }
    if (order.status !== "pending_approval") {
      return res.status(409).json({ error: "Only deliverables awaiting admin approval can be released" });
    }
    if (!hasPdfAndDocx(order.deliverables)) {
      return res.status(400).json({ error: "Upload one PDF and one Word feedback file before approving delivery" });
    }
    if (!order.researchPlan && order.researchTopic) {
      order.researchPlan = await createStoredResearchPlan(order.researchTopic, order.targetPages || 100);
    }
  }
  order.status = status;
  await order.save();
  res.json({ order });
}));

router.get("/inquiries/:id", asyncHandler(async (req, res) => {
  const doc = await Inquiry.findById(req.params.id).populate("replies.sender", "name");
  doc ? res.json(doc) : res.status(404).json({ error: "Not found" });
}));

router.post("/inquiries/:id/replies", asyncHandler(async (req, res) => {
  const { text } = z.object({ text: z.string().trim().min(1).max(3000) }).strict().parse(req.body);
  const reply = {
    sender: req.user?._id,
    senderName: req.user?.name || "ScholarEdge Admin",
    text,
    createdAt: new Date(),
  };
  const doc = await Inquiry.findByIdAndUpdate(
    req.params.id,
    { $push: { replies: reply } },
    { new: true, runValidators: true }
  ).populate("replies.sender", "name");
  doc ? res.json(doc) : res.status(404).json({ error: "Not found" });
}));

router.post("/orders/:id/outline", asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate("payment");
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (order.payment?.status !== "paid") {
    return res.status(409).json({ error: "Only paid orders can generate an outline" });
  }
  if (!order.researchTopic?.trim()) {
    return res.status(400).json({ error: "This order has no research topic for an outline" });
  }
  if (!order.researchPlan) {
    order.researchPlan = await createStoredResearchPlan(
      order.researchTopic,
      order.targetPages || 100
    );
  }
  order.status = "delivered";
  await order.save();
  res.json({ order });
}));

router.post("/inquiries/:id/outline", asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) return res.status(404).json({ error: "Inquiry not found" });
  if (inquiry.status !== "paid") {
    return res.status(409).json({ error: "Only paid inquiries can be approved for an outline" });
  }
  if (inquiry.researchPlan) return res.json({ inquiry });
  if (!inquiry.details?.trim() || inquiry.details.trim().length < 3) {
    return res.status(400).json({ error: "This inquiry has no research topic for an outline" });
  }
  inquiry.researchPlan = await createStoredResearchPlan(inquiry.details, inquiry.targetPages || 100);
  await inquiry.save();
  res.json({ inquiry });
}));

router.patch("/inquiries/:id/status", asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(["new", "contacted", "awaiting_payment", "cancelled"]) }).parse(req.body);
  const doc = await Inquiry.findByIdAndUpdate(req.params.id, { status }, { new: true });
  doc ? res.json(doc) : res.status(404).json({ error: "Not found" });
}));

module.exports = router;
