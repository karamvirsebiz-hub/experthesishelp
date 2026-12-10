const mongoose = require("mongoose");

const packageSchema = new mongoose.Schema(
  {
    key: { type: String, enum: ["demo", "basic", "complete"], required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    priceUsd: { type: Number, min: 0, required: true },
    active: { type: Boolean, default: false },
  },
  { _id: false }
);

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  packages: {
    type: [packageSchema],
    validate: {
      validator: (packages) =>
        ["demo", "basic", "complete"].every((key) => packages.some((item) => item.key === key)),
      message: "Every subject must have demo, basic, and complete packages",
    },
  },
});

const subjectPricingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "main" },
    subjects: { type: [subjectSchema], default: [] },
    pricingMigrationVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SubjectPricing", subjectPricingSchema);
