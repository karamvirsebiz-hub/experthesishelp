const mongoose = require("mongoose");
const researchPlanSchema = require("./researchPlanSchema");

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
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    package: {
      name: { type: String, required: true },
      price: { type: Number, required: true },
      turnaround: { type: String, required: true },
    },
    notes: { type: String, trim: true, maxlength: 3000, default: "" },
    researchTopic: { type: String, trim: true, maxlength: 1000 },
    targetPages: { type: Number, min: 75, max: 300, default: 100 },
    researchPlan: { type: researchPlanSchema, default: null },
    deadline: Date,
    uploadedFiles: { type: [uploadedFileSchema], default: [] },
    status: {
      type: String,
      enum: ["submitted", "assigned", "in_review", "pending_approval", "delivered", "cancelled"],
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
