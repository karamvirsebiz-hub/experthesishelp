const mongoose = require("mongoose");

const sourceSchema = new mongoose.Schema({
  title: { type: String, required: true },
  authors: { type: [String], default: [] },
  year: Number,
  doi: { type: String, default: "" },
  url: { type: String, default: "" },
  venue: { type: String, default: "" },
  provider: { type: String, default: "OpenAlex" },
  verified: { type: Boolean, default: false },
}, { _id: false });

const chapterSchema = new mongoose.Schema({
  key: { type: String, required: true },
  title: { type: String, required: true },
  outline: { type: String, default: "" },
  content: { type: String, default: "" },
  wordCount: { type: Number, default: 0 },
  targetPages: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ["pending", "generating", "completed", "failed"],
    default: "pending",
  },
  error: { type: String, default: "" },
  updatedAt: Date,
}, { _id: false });

const usageSchema = new mongoose.Schema({
  model: { type: String, required: true },
  stage: { type: String, required: true },
  inputTokens: { type: Number, default: 0 },
  outputTokens: { type: Number, default: 0 },
  estimatedCostUsd: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const thesisProjectSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  title: { type: String, trim: true, maxlength: 300, default: "" },
  topic: { type: String, trim: true, required: true, maxlength: 1200 },
  subject: { type: String, trim: true, maxlength: 200, default: "Not specified" },
  degree: { type: String, trim: true, maxlength: 200, default: "Not specified" },
  academicField: { type: String, trim: true, maxlength: 200, default: "Not specified" },
  university: { type: String, trim: true, maxlength: 300, default: "Not specified" },
  country: { type: String, trim: true, maxlength: 100, default: "Not specified" },
  language: { type: String, enum: ["English", "Hindi"], default: "English" },
  targetPages: { type: Number, min: 30, max: 300, required: true },
  citationStyle: { type: String, enum: ["APA 7", "APA", "MLA", "Harvard", "IEEE"], default: "APA 7" },
  researchType: {
    type: String,
    enum: ["Qualitative", "Quantitative", "Mixed methods", "Literature-based", "Not sure"],
    default: "Not sure",
  },
  objectives: { type: [String], default: [] },
  questions: { type: [String], default: [] },
  hypothesis: { type: String, trim: true, maxlength: 3000, default: "" },
  instructions: { type: String, trim: true, maxlength: 12000, default: "" },
  studentName: { type: String, trim: true, maxlength: 200, default: "" },
  outline: { type: mongoose.Schema.Types.Mixed, default: null },
  chapters: { type: [chapterSchema], default: [] },
  sources: { type: [sourceSchema], default: [] },
  dataset: {
    name: { type: String, default: "" },
    mimeType: { type: String, default: "" },
    size: { type: Number, default: 0 },
    analysis: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  status: {
    type: String,
    enum: ["queued", "generating", "completed", "failed", "cancelled"],
    default: "queued",
    index: true,
  },
  stage: { type: String, default: "queued" },
  currentChapter: { type: String, default: "" },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  generatedWordCount: { type: Number, default: 0 },
  usage: { type: [usageSchema], default: [] },
  error: { type: String, default: "" },
  errorLogs: { type: [mongoose.Schema.Types.Mixed], default: [] },
  documents: {
    docx: { type: mongoose.Schema.Types.Mixed, default: null },
    pdf: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  cancellationRequested: { type: Boolean, default: false },
  startedAt: Date,
  completedAt: Date,
}, { timestamps: true });

thesisProjectSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model("ThesisProject", thesisProjectSchema);
