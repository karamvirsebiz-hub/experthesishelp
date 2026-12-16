const mongoose = require("mongoose");

const aiUsageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    feature: {
      type: String,
      enum: ["draft-feedback", "research-planner", "thesis-project", "citation-formatter"],
      required: true,
    },
    tokensUsed: { type: Number, required: true, min: 0, default: 0 },
    usageDay: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    slot: { type: Number, min: 1 },
  },
  { timestamps: true }
);

aiUsageSchema.index({ user: 1, createdAt: -1 });
aiUsageSchema.index(
  { user: 1, usageDay: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: { usageDay: { $type: "string" }, slot: { $type: "number" } },
  }
);

module.exports = mongoose.model("AIUsage", aiUsageSchema);
