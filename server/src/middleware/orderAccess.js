const Order = require("../models/Order");
const { asyncHandler } = require("./common");

exports.loadAccessibleOrder = (parameter = "id") => asyncHandler(async (req, res, next) => {
  const order = await Order.findById(req.params[parameter]);
  if (!order) return res.status(404).json({ error: "Order not found" });
  const ownsOrder = String(order.student) === String(req.user._id);
  const assignedExpert = String(order.assignedExpert || "") === String(req.user._id);
  if (!ownsOrder && !assignedExpert && req.user.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }
  req.order = order;
  next();
});
