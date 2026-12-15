const router = require("express").Router();
const crypto = require("crypto");
const mongoose = require("mongoose");
const { z } = require("zod");
const Inquiry = require("../models/Inquiry");
const Payment = require("../models/Payment");
const Order = require("../models/Order");
const { asyncHandler } = require("../middleware/common");
const { authenticate } = require("../middleware/auth");
const { isProhibitedWritingPrompt } = require("../utils/academicIntegrity");
const { createStoredResearchPlan } = require("../services/aiGeneration");
const { generateResearchGuide } = require("../services/researchGuide");
const {
  createCashfreeOrder,
  fetchCashfreeOrder,
  getCashfreeMode,
  getClientUrl,
  normalizeCashfreePhone,
  verifyCashfreeWebhookSignature,
} = require("../services/cashfree");

async function generateAndDeliverPaidOrderOutline(orderId) {
  if (!orderId) return;
  const order = await Order.findById(orderId);
  if (
    !order ||
    !order.researchTopic?.trim()
  ) return;
  if (!order.researchPlan) {
    order.researchPlan = await createStoredResearchPlan(
      order.researchTopic,
      order.targetPages || 100
    );
  }
  order.status = "delivered";
  await order.save();
}

async function generatePaidInquiryOutline(inquiry) {
  if (!inquiry) return;
  if (
    !inquiry ||
    !inquiry.details?.trim()
  ) return;
  if (!inquiry.researchPlan) {
    inquiry.researchPlan = await createStoredResearchPlan(
      inquiry.details,
      inquiry.targetPages || 100
    );
  }
  await inquiry.save();
}

async function startGuideGeneration(orderId) {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      paymentStatus: "paid",
      guideStatus: { $in: ["not_started", "failed", null] },
    },
    { $set: { guideStatus: "generating" }, $unset: { guideError: 1 } },
    { new: true }
  ).select("researchTopic targetPages degree");
  if (!order) return;

  try {
    const guide = await generateResearchGuide({
      topic: order.researchTopic,
      degree: order.degree || "Not specified",
      pages: order.targetPages || 100,
    });
    await Order.updateOne(
      { _id: order._id, guideStatus: "generating" },
      { $set: { guideStatus: "ready", guide } }
    );
  } catch (error) {
    console.error(`Research guide generation failed for order ${order._id}:`, error.message);
    await Order.updateOne(
      { _id: order._id, guideStatus: "generating" },
      { $set: { guideStatus: "failed", guideError: error.message } }
    );
  }
}

async function markOrderPaid(orderId) {
  return Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: "paid" } },
    { $set: { paymentStatus: "paid", status: "paid" } },
    { new: true }
  ).select("_id");
}

router.post("/checkout", authenticate, asyncHandler(async (req, res) => {
  const { inquiryId, phone } = z.object({
    inquiryId: z.string().length(24),
    phone: z.string().trim().max(30).optional().default(""),
  }).strict().parse(req.body);
  const inquiry = await Inquiry.findById(inquiryId);
  if (!inquiry) return res.status(404).json({ error: "Inquiry not found" });
  const belongsToUser = inquiry.user
    ? String(inquiry.user) === String(req.user._id)
    : inquiry.email.toLowerCase() === req.user.email.toLowerCase();
  if (!belongsToUser) return res.status(403).json({ error: "This inquiry belongs to another account" });
  if (inquiry.status === "paid") return res.status(400).json({ error: "Already paid" });
  if (!inquiry.details?.trim() || inquiry.details.trim().length < 3) {
    return res.status(400).json({ error: "Enter a research topic before checkout" });
  }
  if (isProhibitedWritingPrompt(inquiry.details)) {
    return res.status(400).json({ error: "Enter a research topic, not a request for thesis writing" });
  }
  if (inquiry.currency !== "INR") {
    return res.status(400).json({ error: "Cashfree checkout currently supports INR only. Select INR for payment." });
  }

  const customerPhone = normalizeCashfreePhone(phone || inquiry.phone || req.user.phone);
  const orderObjectId = new mongoose.Types.ObjectId();
  const cashfreeOrderId = `inq_${inquiry._id}_${crypto.randomBytes(6).toString("hex")}`;
  const order = await Order.create({
    _id: orderObjectId,
    orderId: cashfreeOrderId,
    student: req.user._id,
    package: {
      name: inquiry.packageName || inquiry.service,
      price: inquiry.amountMinor / 100,
      turnaround: "Research guide",
    },
    researchTopic: inquiry.details,
    targetPages: inquiry.targetPages || 100,
    degree: inquiry.level || "Not specified",
    customerEmail: req.user.email,
    paymentStatus: "pending",
    guideStatus: "not_started",
    integrityConsent: true,
    status: "pending",
  });
  const payment = await Payment.create({
    order: order._id,
    amount: inquiry.amountMinor,
    currency: "INR",
  });
  order.payment = payment._id;
  await order.save();
  inquiry.guideOrder = order._id;

  let cashfreeOrder;
  try {
    cashfreeOrder = await createCashfreeOrder({
      order_id: cashfreeOrderId,
      order_amount: inquiry.amountMinor / 100,
      order_currency: "INR",
      customer_details: {
        customer_id: `student_${req.user._id}`,
        customer_name: req.user.name,
        customer_email: req.user.email,
        customer_phone: customerPhone,
      },
      order_meta: {
        return_url: getClientUrl(`/payment/success?order_id=${encodeURIComponent(cashfreeOrderId)}`),
      },
      order_note: `${inquiry.subject} - ${inquiry.packageName || inquiry.service}`,
    });
  } catch (error) {
    await Promise.all([
      Payment.deleteOne({ _id: payment._id }),
      Order.deleteOne({ _id: order._id }),
    ]);
    throw error;
  }
  if (!cashfreeOrder.payment_session_id || cashfreeOrder.order_id !== cashfreeOrderId) {
    const error = new Error("Cashfree did not return a valid payment session.");
    error.status = 502;
    throw error;
  }

  inquiry.phone = customerPhone;
  inquiry.cashfreeOrderId = cashfreeOrderId;
  inquiry.status = "awaiting_payment";
  await inquiry.save();
  payment.cashfreeOrderId = cashfreeOrderId;
  await payment.save();
  res.json({
    paymentSessionId: cashfreeOrder.payment_session_id,
    mode: getCashfreeMode(),
    orderId: String(order._id),
  });
}));

async function verifyPaymentStatus(req, res) {
  const { orderId } = z.object({
    orderId: z.string().trim().min(1).max(100),
  }).parse(req.query);

  const cashfreeOrder = await fetchCashfreeOrder(orderId);
  if (
    cashfreeOrder.order_id !== orderId ||
    cashfreeOrder.order_status !== "PAID" ||
    cashfreeOrder.order_currency !== "INR" ||
    !Number.isFinite(Number(cashfreeOrder.order_amount))
  ) {
    return res.status(202).json({
      status: "pending",
      message: "Payment confirmation is pending. Please refresh in a moment.",
    });
  }

  const amountMinor = Math.round(Number(cashfreeOrder.order_amount) * 100);
  const payment = await Payment.findOne({ cashfreeOrderId: orderId }).populate("order", "student");
  if (payment) {
    if (payment.amount !== amountMinor || payment.currency !== cashfreeOrder.order_currency) {
      return res.status(400).json({ error: "Cashfree payment amount does not match the order." });
    }
    if (String(payment.order?.student || "") !== String(req.user._id)) {
      return res.status(403).json({ error: "This payment belongs to another account." });
    }
    if (payment.status !== "paid") {
      await Payment.updateOne(
        { _id: payment._id, status: { $in: ["pending", "failed"] } },
        { $set: { status: "paid", paidAt: new Date() } }
      );
      payment.status = "paid";
    }
    await markOrderPaid(payment.order?._id || payment.order);
    await generateAndDeliverPaidOrderOutline(payment.order?._id || payment.order);
    const deliveredOrder = await Order.findById(payment.order?._id || payment.order).select("status researchPlan guideStatus");
    void startGuideGeneration(payment.order?._id || payment.order);
    return res.json({
      status: "paid",
      kind: "order",
      orderId: String(payment.order._id),
      delivered: deliveredOrder?.status === "delivered" && Boolean(deliveredOrder.researchPlan),
      guideStatus: deliveredOrder?.guideStatus || "not_started",
      message: deliveredOrder?.status === "delivered" && deliveredOrder.researchPlan
        ? "Payment confirmed. Your research outline has been delivered."
        : "Payment confirmed. Your research outline is being generated.",
    });
  }

  const inquiry = await Inquiry.findOne({ cashfreeOrderId: orderId });
  if (!inquiry) {
    return res.status(404).json({ error: "Order not found for this payment." });
  }
  const belongsToUser = inquiry.user
    ? String(inquiry.user) === String(req.user._id)
    : inquiry.email.toLowerCase() === req.user.email.toLowerCase();
  if (!belongsToUser) {
    return res.status(403).json({ error: "This payment belongs to another account." });
  }
  if (inquiry.amountMinor !== amountMinor || inquiry.currency !== cashfreeOrder.order_currency) {
    return res.status(400).json({ error: "Cashfree payment amount does not match the inquiry." });
  }
  if (inquiry.status !== "paid") {
    await Inquiry.updateOne(
      { _id: inquiry._id, cashfreeOrderId: orderId },
      { $set: { status: "paid", paidAt: new Date() } }
    );
  }
  await generatePaidInquiryOutline(inquiry);
  await inquiry.save();
  return res.json({
    status: "paid",
    kind: "inquiry",
    inquiryId: String(inquiry._id),
    delivered: Boolean(inquiry.researchPlan),
    message: inquiry.researchPlan
      ? "Payment confirmed. Your research outline has been delivered."
      : "Payment confirmed. Your research outline is being generated.",
  });
}

router.post(["/status", "/verify"], authenticate, asyncHandler(verifyPaymentStatus));

async function confirmSuccessfulPayment(event) {
  const orderId = event.data?.order?.order_id;
  const paymentData = event.data?.payment;
  if (
    !orderId ||
    paymentData?.payment_status !== "SUCCESS" ||
    paymentData.payment_currency !== "INR" ||
    !paymentData.cf_payment_id
  ) {
    const error = new Error("Cashfree success webhook is missing payment details.");
    error.status = 400;
    throw error;
  }

  const cashfreeOrder = await fetchCashfreeOrder(orderId);
  if (
    cashfreeOrder.order_id !== orderId ||
    cashfreeOrder.order_status !== "PAID" ||
    cashfreeOrder.order_currency !== "INR" ||
    !Number.isFinite(Number(cashfreeOrder.order_amount))
  ) {
    const error = new Error("Cashfree has not confirmed this order as paid.");
    error.status = 503;
    throw error;
  }
  const amountMinor = Math.round(Number(cashfreeOrder.order_amount) * 100);

  const payment = await Payment.findOne({ cashfreeOrderId: orderId });
  if (payment) {
    if (payment.amount !== amountMinor || payment.currency !== cashfreeOrder.order_currency) {
      const error = new Error("Cashfree payment amount does not match the service order.");
      error.status = 400;
      throw error;
    }
    await Payment.updateOne(
      { _id: payment._id, status: { $in: ["pending", "failed"] } },
      { $set: { status: "paid", cashfreePaymentId: String(paymentData.cf_payment_id), paidAt: new Date() } }
    );
    await markOrderPaid(payment.order);
    void startGuideGeneration(payment.order);
    try {
      await generateAndDeliverPaidOrderOutline(payment.order);
    } catch (error) {
      console.error("Could not generate the paid order research outline", error);
    }
    return;
  }

  const inquiry = await Inquiry.findOne({ cashfreeOrderId: orderId });
  if (!inquiry) {
    const error = new Error("Inquiry not found for this Cashfree order.");
    error.status = 404;
    throw error;
  }
  if (inquiry.amountMinor !== amountMinor || inquiry.currency !== cashfreeOrder.order_currency) {
    const error = new Error("Cashfree payment amount does not match the inquiry.");
    error.status = 400;
    throw error;
  }
  await Inquiry.updateOne(
    { _id: inquiry._id, cashfreeOrderId: orderId },
    { $set: { status: "paid", cashfreePaymentId: String(paymentData.cf_payment_id), paidAt: new Date() } }
  );
  if (inquiry.guideOrder) {
    await markOrderPaid(inquiry.guideOrder);
    void startGuideGeneration(inquiry.guideOrder);
  }
  try {
    await generatePaidInquiryOutline(inquiry);
  } catch (error) {
    console.error("Could not generate the paid inquiry research outline", error);
  }
}

async function markFailedPayment(event) {
  const orderId = event.data?.order?.order_id;
  if (!orderId) return;

  const paymentResult = await Payment.updateOne(
    { cashfreeOrderId: orderId, status: "pending" },
    { $set: { status: "failed" } }
  );
  if (paymentResult.matchedCount) {
    const payment = await Payment.findOne({ cashfreeOrderId: orderId }).select("order");
    if (payment?.order) {
      await Order.updateOne(
        { _id: payment.order, paymentStatus: { $ne: "paid" } },
        { $set: { paymentStatus: "failed", status: "failed" } }
      );
    }
    return;
  }
  await Inquiry.updateOne(
    { cashfreeOrderId: orderId, status: "awaiting_payment" },
    { $set: { status: "new" } }
  );
}

exports.webhook = asyncHandler(async (req, res) => {
  const rawBody = req.body;
  const signature = req.get("x-webhook-signature");
  const timestamp = req.get("x-webhook-timestamp");
  const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
  if (!secretKey || /^(?:replace-me|replace_me|your-api-key)$/i.test(secretKey)) {
    return res.status(503).json({ error: "Cashfree webhook is not configured. Add CASHFREE_SECRET_KEY to the server .env file." });
  }
  if (!verifyCashfreeWebhookSignature(rawBody, timestamp, signature)) {
    return res.status(400).json({ error: "Cashfree webhook signature is invalid" });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).json({ error: "Cashfree webhook body is invalid" });
  }
  if (!event || typeof event !== "object") {
    return res.status(400).json({ error: "Cashfree webhook body is invalid" });
  }

  if (event.type === "PAYMENT_SUCCESS_WEBHOOK") {
    await confirmSuccessfulPayment(event);
  } else if (event.type === "PAYMENT_FAILED_WEBHOOK" || event.type === "PAYMENT_USER_DROPPED_WEBHOOK") {
    await markFailedPayment(event);
  }
  res.json({ received: true });
});

exports.router = router;
exports.verifyPaymentStatus = asyncHandler(verifyPaymentStatus);
