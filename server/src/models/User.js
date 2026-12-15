const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["student", "expert", "admin"], default: "student", required: true },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    university: { type: String, trim: true, maxlength: 160, default: "" },
    isVerified: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
    loginCount: { type: Number, min: 0, default: 0 },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    refreshTokenHash: { type: String, select: false },
    refreshTokenExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: "admin" } }
);

userSchema.set("toJSON", {
  transform(doc, result) {
    delete result.passwordHash;
    delete result.refreshTokenHash;
    delete result.refreshTokenExpiresAt;
    delete result.__v;
    return result;
  },
});

module.exports = mongoose.model("User", userSchema);
