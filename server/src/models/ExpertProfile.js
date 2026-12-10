const mongoose = require("mongoose");

const expertProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    qualifications: { type: [String], default: [] },
    subjects: { type: [String], default: [] },
    bio: { type: String, trim: true, maxlength: 2000, default: "" },
    approved: { type: Boolean, default: false, index: true },
    earnings: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ExpertProfile", expertProfileSchema);
