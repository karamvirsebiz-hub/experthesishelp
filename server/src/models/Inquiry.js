const mongoose = require("mongoose");
const researchPlanSchema = require("./researchPlanSchema");

const inquirySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: String,
    deadline: String,
    details: String,
    targetPages: { type: Number, min: 75, max: 300, default: 100 },
    researchPlan: { type: researchPlanSchema, default: null },
    service: { type: String, required: true },
    subject: { type: String, required: true },
    packageId: { type: String, enum: ["demo", "basic", "complete"] },
    packageName: String,
    level: { type: String, required: function () { return !this.packageId; } },
    turnaround: { type: String, required: function () { return !this.packageId; } },
    addons: [String],
    units: Number,
    currency: { type: String, required: true },
    usdTotal: Number,
    total: Number, // major units (e.g. 120.50)
    amountMinor: Number, // paise sent to Cashfree.
    status: { type: String, enum: ["new", "contacted", "awaiting_payment", "paid", "cancelled"], default: "new", index: true },
    cashfreeOrderId: String,
    cashfreePaymentId: String,
    paidAt: Date,
    guideOrder: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    replies: [{
      sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      senderName: { type: String, required: true, trim: true, maxlength: 100 },
      text: { type: String, required: true, trim: true, maxlength: 3000 },
      createdAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);
module.exports = mongoose.model("Inquiry", inquirySchema);
