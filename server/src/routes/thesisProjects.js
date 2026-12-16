const router = require("express").Router();
const multer = require("multer");
const { z } = require("zod");
const ThesisProject = require("../models/ThesisProject");
const Order = require("../models/Order");
const { authenticate, requireRole } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");
const { startThesisProject, analyzeDatasetBuffer, getProjectDownload } = require("../services/thesisEngine");

const projectInputSchema = z.object({
  title: z.string().trim().max(300).optional().default(""),
  topic: z.string().trim().min(3).max(1200),
  subject: z.string().trim().max(200).optional().default("Not specified"),
  degree: z.string().trim().max(200).optional().default("Not specified"),
  academicField: z.string().trim().max(200).optional().default("Not specified"),
  university: z.string().trim().max(300).optional().default("Not specified"),
  country: z.string().trim().max(100).optional().default("Not specified"),
  language: z.enum(["English", "Hindi"]).optional().default("English"),
  targetPages: z.number().int().min(30).max(300),
  citationStyle: z.enum(["APA 7", "APA", "MLA", "Harvard", "IEEE"]).optional().default("APA 7"),
  researchType: z.enum(["Qualitative", "Quantitative", "Mixed methods", "Literature-based", "Not sure"]).optional().default("Not sure"),
  objectives: z.array(z.string().trim().min(2).max(500)).max(20).optional().default([]),
  questions: z.array(z.string().trim().min(2).max(500)).max(30).optional().default([]),
  hypothesis: z.string().trim().max(3000).optional().default(""),
  instructions: z.string().trim().max(12000).optional().default(""),
  studentName: z.string().trim().max(200).optional().default(""),
  orderId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
}).strict();

const datasetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extension = file.originalname.toLowerCase().split(".").pop();
    if (!["csv", "xls", "xlsx"].includes(extension)) {
      const error = new Error("Only CSV, XLS, and XLSX datasets are accepted");
      error.code = "INVALID_FILE_TYPE";
      return callback(error);
    }
    callback(null, true);
  },
});

router.use(authenticate);

async function loadOwnedProject(req, res, next) {
  const project = await ThesisProject.findOne({
    _id: req.params.projectId,
    student: req.user._id,
  });
  if (!project) return res.status(404).json({ error: "Thesis project not found" });
  req.thesisProject = project;
  next();
}

router.post("/", requireRole("student"), asyncHandler(async (req, res) => {
  const input = projectInputSchema.parse(req.body);
  const deliveredOrders = await Order.find({ student: req.user._id, status: "delivered" })
    .populate("payment", "status")
    .select("payment")
    .lean();
  if (!deliveredOrders.some((order) => order.payment?.status === "paid")) {
    return res.status(403).json({ error: "Complete thesis generation unlocks after a paid order has been approved by an admin." });
  }
  const project = await ThesisProject.create({
    ...input,
    order: input.orderId || null,
    student: req.user._id,
  });
  startThesisProject(project._id);
  res.status(202).json({ project: publicProject(project) });
}));

router.get("/", asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { student: req.user._id };
  const projects = await ThesisProject.find(filter).sort({ createdAt: -1 }).limit(100);
  res.json({ items: projects.map(publicProject), total: projects.length });
}));

router.get("/:projectId", loadOwnedProject, asyncHandler(async (req, res) => {
  res.json({ project: publicProject(req.thesisProject) });
}));

router.post("/:projectId/dataset", loadOwnedProject, datasetUpload.single("dataset"), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a CSV, XLS, or XLSX dataset" });
  const analysis = await analyzeDatasetBuffer(req.file.buffer, req.file.originalname);
  req.thesisProject.dataset = {
    name: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    analysis,
  };
  await req.thesisProject.save();
  res.status(200).json({ dataset: req.thesisProject.dataset });
}));

router.post("/:projectId/regenerate/:chapterKey", loadOwnedProject, asyncHandler(async (req, res) => {
  const chapter = req.thesisProject.chapters.find((item) => item.key === req.params.chapterKey);
  if (!chapter) return res.status(404).json({ error: "Chapter not found" });
  chapter.status = "pending";
  chapter.content = "";
  chapter.wordCount = 0;
  chapter.error = "";
  req.thesisProject.status = "queued";
  req.thesisProject.stage = "chapters";
  req.thesisProject.cancellationRequested = false;
  await req.thesisProject.save();
  startThesisProject(req.thesisProject._id);
  res.status(202).json({ project: publicProject(req.thesisProject) });
}));

router.post("/:projectId/cancel", loadOwnedProject, asyncHandler(async (req, res) => {
  req.thesisProject.cancellationRequested = true;
  await req.thesisProject.save();
  res.json({ project: publicProject(req.thesisProject) });
}));

router.get("/:projectId/download/:format", loadOwnedProject, asyncHandler(async (req, res) => {
  if (!["docx", "pdf"].includes(req.params.format)) return res.status(400).json({ error: "Format must be docx or pdf" });
  const url = await getProjectDownload(req.thesisProject, req.params.format);
  res.json({ url });
}));

function publicProject(project) {
  const value = project.toObject();
  return {
    id: String(value._id),
    title: value.title,
    topic: value.topic,
    subject: value.subject,
    degree: value.degree,
    academicField: value.academicField,
    university: value.university,
    country: value.country,
    language: value.language,
    targetPages: value.targetPages,
    citationStyle: value.citationStyle,
    researchType: value.researchType,
    objectives: value.objectives,
    questions: value.questions,
    hypothesis: value.hypothesis,
    instructions: value.instructions,
    studentName: value.studentName,
    outline: value.outline,
    chapters: value.chapters,
    sources: value.sources,
    dataset: value.dataset,
    status: value.status,
    stage: value.stage,
    currentChapter: value.currentChapter,
    progress: value.progress,
    generatedWordCount: value.generatedWordCount,
    usage: value.usage,
    error: value.error,
    documents: value.documents ? {
      docx: value.documents.docx ? { name: value.documents.docx.name, size: value.documents.docx.size } : null,
      pdf: value.documents.pdf ? { name: value.documents.pdf.name, size: value.documents.pdf.size } : null,
    } : null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

module.exports = router;
