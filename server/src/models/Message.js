const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema({
  publicId: { type: String, required: true },
  resourceType: { type: String, default: "raw" },
  name: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

const messageSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    senderName: { type: String, trim: true, maxlength: 100, default: "" },
    text: { type: String, required: true, trim: true, maxlength: 3000 },
    attachments: { type: [attachmentSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);
