const mongoose = require("mongoose");

module.exports = new mongoose.Schema({
  topic: { type: String, required: true },
  targetPages: { type: Number, required: true },
  output: { type: String, required: true },
  provider: { type: String, required: true },
  sections: {
    type: [{
      key: { type: String, required: true },
      label: { type: String, required: true },
      pages: { type: Number, required: true },
    }],
    default: [],
  },
  generatedAt: { type: Date, default: Date.now },
}, { _id: false });
