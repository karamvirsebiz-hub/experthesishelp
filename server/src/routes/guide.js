const router = require("express").Router();
const { z } = require("zod");
const Order = require("../models/Order");
const { authenticate } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");

router.use(authenticate);

router.get("/:orderId", asyncHandler(async (req, res) => {
  const { orderId } = z.object({
    orderId: z.string().trim().min(1).max(100),
  }).parse(req.params);
  const idFilter = /^[a-f\d]{24}$/i.test(orderId) ? [{ _id: orderId }] : [];
  const order = await Order.findOne({
    $or: [...idFilter, { orderId }],
    student: req.user._id,
  }).select("guideStatus guide paymentStatus");
  if (!order) return res.status(404).json({ error: "Guide not found." });
  if (order.paymentStatus !== "paid") {
    return res.status(409).json({ error: "The guide is available after payment is confirmed." });
  }
  res.json({
    status: order.guideStatus,
    guide: order.guideStatus === "ready" ? order.guide : null,
  });
}));

module.exports = router;
