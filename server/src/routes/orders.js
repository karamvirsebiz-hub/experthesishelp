const router = require("express").Router();
const mongoose = require("mongoose");
const { z } = require("zod");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const Service = require("../models/Service");
const { authenticate, requireRole } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");
const { loadAccessibleOrder } = require("../middleware/orderAccess");
const {
  createCashfreeOrder,
  getCashfreeMode,
  getClientUrl,
  normalizeCashfreePhone,
} = require("../services/cashfree");
const { hasPdfAndDocx, canReleaseDeliverables } = require("../utils/deliverableFiles");
const { isProhibitedWritingPrompt } = require("../utils/academicIntegrity");

router.use(authenticate);

const createOrderSchema = z.object({
  serviceId: z.string().regex(/^[a-f\d]{24}$/i),
  packageId: z.string().regex(/^[a-f\d]{24}$/i),
  researchTopic: z.string().trim().min(3).max(1000),
  targetPages: z.number().int().refine((value) => [100, 200, 300].includes(value), "Target length must be 100, 200, or 300 pages").default(100),
  notes: z.string().trim().max(3000).optional().default(""),
  deadline: z.string().date().optional(),
  phone: z.string().trim().max(30).optional().default(""),
  integrityConsent: z.literal(true),
}).strict();

router.post("/", requireRole("student"), asyncHandler(async (req, res) => {
  const input = createOrderSchema.parse(req.body);
  if (isProhibitedWritingPrompt(input.researchTopic)) {
    return res.status(400).json({ error: "Enter a research topic, not a request for thesis writing" });
  }
  const service = await Service.findOne({ _id: input.serviceId, isActive: true });
  if (!service) return res.status(404).json({ error: "Service not found or unavailable" });
  const selectedPackage = service.packages.id(input.packageId);
  if (!selectedPackage || selectedPackage.price < 1) {
    return res.status(400).json({ error: "Selected package is not available for purchase" });
  }

  const amount = Math.round(selectedPackage.price * 100);
  if (amount < 100) return res.status(400).json({ error: "Package price must be at least ₹1" });
  const phone = normalizeCashfreePhone(input.phone || req.user.phone);
  const orderObjectId = new mongoose.Types.ObjectId();
  const cashfreeOrderId = `se_${orderObjectId}`;
  const order = await Order.create({
    _id: orderObjectId,
    orderId: cashfreeOrderId,
    student: req.user._id,
    service: service._id,
    package: {
      name: selectedPackage.name,
      price: selectedPackage.price,
      turnaround: selectedPackage.turnaround,
    },
    researchTopic: input.researchTopic,
    targetPages: input.targetPages,
    customerEmail: req.user.email,
    notes: input.notes,
    deadline: input.deadline ? new Date(`${input.deadline}T00:00:00.000Z`) : undefined,
    integrityConsent: input.integrityConsent,
    paymentStatus: "pending",
    status: "pending",
  });
  const payment = await Payment.create({
    order: order._id,
    amount,
    currency: "INR",
  });
  order.payment = payment._id;
  await order.save();

  let cashfreeOrder;
  try {
    cashfreeOrder = await createCashfreeOrder({
      order_id: cashfreeOrderId,
      order_amount: amount / 100,
      order_currency: "INR",
      customer_details: {
        customer_id: `student_${req.user._id}`,
        customer_name: req.user.name,
        customer_email: req.user.email,
        customer_phone: phone,
      },
      order_meta: {
        return_url: getClientUrl(`/payment/success?order_id=${encodeURIComponent(cashfreeOrderId)}`),
      },
      order_note: `${service.title} - ${selectedPackage.name}`,
    });
    if (!cashfreeOrder.payment_session_id || cashfreeOrder.order_id !== cashfreeOrderId) {
      const error = new Error("Cashfree did not return a valid payment session.");
      error.status = 502;
      throw error;
    }
    payment.cashfreeOrderId = cashfreeOrderId;
    await payment.save();
  } catch (error) {
    try {
      await Payment.deleteOne({ _id: payment._id });
      await Order.deleteOne({ _id: order._id });
    } catch (cleanupError) {
      console.error("Could not remove an order after Cashfree checkout setup failed", cleanupError);
    }
    throw error;
  }

  res.status(201).json({
    order: { id: order._id, status: order.status },
    paymentSessionId: cashfreeOrder.payment_session_id,
    mode: getCashfreeMode(),
  });
}));

router.get("/", asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = req.user.role === "admin"
    ? {}
    : req.user.role === "expert"
      ? { assignedExpert: req.user._id }
      : { student: req.user._id };
  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate("student", "name email")
      .populate("service", "title category")
      .populate("assignedExpert", "name email")
      .populate("payment", "amount currency status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ items: items.map((order) => publicOrder(order, req.user.role)), total, page, pages: Math.ceil(total / limit) });
}));

function publicOrder(order, role) {
  const result = order.toObject();
  if (role === "student" && !canReleaseDeliverables(result)) {
    result.deliverables = [];
    result.researchPlan = null;
  }
  for (const file of [...(result.uploadedFiles || []), ...(result.deliverables || [])]) {
    delete file.publicId;
    delete file.resourceType;
  }
  return result;
}

router.get("/:id", loadAccessibleOrder(), asyncHandler(async (req, res) => {
  const order = await Order.findById(req.order._id)
    .populate("student", "name email")
    .populate("service", "title category")
    .populate("assignedExpert", "name email")
    .populate("payment", "amount currency status cashfreePaymentId");
  res.json(publicOrder(order, req.user.role));
}));

router.patch("/:id/status", requireRole("expert"), loadAccessibleOrder(), asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(["in_review"]) }).strict().parse(req.body);
  if (String(req.order.assignedExpert || "") !== String(req.user._id)) {
    return res.status(403).json({ error: "Only the assigned expert can update this order" });
  }
  if (!["assigned", "in_review"].includes(req.order.status)) {
    return res.status(409).json({ error: "This order can no longer be updated by the expert" });
  }
  req.order.status = status;
  await req.order.save();
  res.json({ order: publicOrder(req.order, req.user.role) });
}));

module.exports = router;
