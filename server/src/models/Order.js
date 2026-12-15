const mongoose = require("mongoose");
const researchPlanSchema = require("./researchPlanSchema");
const researchGuideSchema = require("./researchGuideSchema");

const deliverableSchema = new mongoose.Schema({
  publicId: { type: String, required: true },
  resourceType: { type: String, default: "raw" },
  format: { type: String, default: "" },
  name: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

const uploadedFileSchema = new mongoose.Schema({
  publicId: { type: String, required: true },
  resourceType: { type: String, default: "raw" },
  format: { type: String, default: "" },
  name: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service", default: null },
    package: {
      name: { type: String, required: true },
      price: { type: Number, required: true },
      turnaround: { type: String, default: "Research guide" },
    },
    notes: { type: String, trim: true, maxlength: 3000, default: "" },
    researchTopic: { type: String, trim: true, maxlength: 1000 },
    degree: { type: String, trim: true, maxlength: 200, default: "Not specified" },
    targetPages: { type: Number, min: 75, max: 300, default: 100 },
    researchPlan: { type: researchPlanSchema, default: null },
    customerEmail: { type: String, lowercase: true, trim: true, maxlength: 160 },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      index: true,
    },
    guideStatus: {
      type: String,
      enum: ["not_started", "generating", "ready", "failed"],
      default: "not_started",
      index: true,
    },
    guide: { type: researchGuideSchema, default: null },
    guideError: { type: String, select: false },
    deadline: Date,
    uploadedFiles: { type: [uploadedFileSchema], default: [] },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "submitted", "assigned", "in_review", "pending_approval", "delivered", "cancelled"],
      default: "submitted",
      index: true,
    },
    assignedExpert: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    deliverables: { type: [deliverableSchema], default: [] },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
    integrityConsent: { type: Boolean, required: true, validate: (value) => value === true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
