const router = require("express").Router({ mergeParams: true });
const { z } = require("zod");
const Message = require("../models/Message");
const { authenticate } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");
const { loadAccessibleOrder } = require("../middleware/orderAccess");

router.use(authenticate, loadAccessibleOrder("orderId"));

router.get("/", asyncHandler(async (req, res) => {
  const items = await Message.find({ order: req.order._id })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate("sender", "name role");
  res.json({ items: items.reverse() });
}));

router.post("/", asyncHandler(async (req, res) => {
  const { text } = z.object({
    text: z.string().trim().min(1).max(3000),
  }).strict().parse(req.body);
  const message = await Message.create({
    order: req.order._id,
    sender: req.user._id,
    text,
  });
  await message.populate("sender", "name role");
  res.status(201).json({ message });
}));

module.exports = router;
