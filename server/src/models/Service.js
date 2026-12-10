const mongoose = require("mongoose");

const servicePackageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 300, default: "" },
  price: { type: Number, min: 0, required: true },
  turnaround: { type: String, required: true, trim: true, maxlength: 60 },
});

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 1200 },
    category: { type: String, enum: ["coaching", "editing", "feedback", "templates"], required: true },
    packages: {
      type: [servicePackageSchema],
      validate: {
        validator: (packages) => packages.length > 0,
        message: "A service must have at least one package",
      },
    },
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Service", serviceSchema);
