const router = require("express").Router();
const { z } = require("zod");
const ExpertProfile = require("../models/ExpertProfile");
const Order = require("../models/Order");
const Payment = require("../models/Payment");
const { authenticate, requireRole } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");

const profileSchema = z.object({
  qualifications: z.array(z.string().trim().min(2).max(120)).max(20),
  subjects: z.array(z.string().trim().min(2).max(80)).max(30),
  bio: z.string().trim().max(2000),
}).strict();

router.use(authenticate, requireRole("expert"));

router.get("/", asyncHandler(async (req, res) => {
  const profile = await ExpertProfile.findOne({ user: req.user._id });
  res.json({ profile });
}));

router.get("/earnings", asyncHandler(async (req, res) => {
  const [summary] = await Order.aggregate([
    { $match: { assignedExpert: req.user._id } },
    {
      $lookup: {
        from: Payment.collection.name,
        localField: "payment",
        foreignField: "_id",
        as: "payment",
      },
    },
    { $unwind: "$payment" },
    { $match: { "payment.status": "paid" } },
    {
      $group: {
        _id: null,
        grossPaidAmountPaise: { $sum: "$payment.amount" },
        paidOrderCount: { $sum: 1 },
      },
    },
  ]);
  res.json({
    grossPaidAmountPaise: summary?.grossPaidAmountPaise || 0,
    paidOrderCount: summary?.paidOrderCount || 0,
  });
}));

router.put("/", asyncHandler(async (req, res) => {
  const input = profileSchema.parse(req.body);
  const profile = await ExpertProfile.findOneAndUpdate(
    { user: req.user._id },
    { $set: { ...input, approved: false } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ profile });
}));

module.exports = router;
