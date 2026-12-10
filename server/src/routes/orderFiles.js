const router = require("express").Router();
const multer = require("multer");
const { authenticate } = require("../middleware/auth");
const { asyncHandler } = require("../middleware/common");
const { loadAccessibleOrder } = require("../middleware/orderAccess");
const { uploadPrivateFile, getPrivateDownloadUrl, removePrivateFile } = require("../services/privateFiles");
const { hasPdfAndDocx, canReleaseDeliverables } = require("../utils/deliverableFiles");

const allowedTypes = new Map([
  [".pdf", "application/pdf"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 2 },
  fileFilter(req, file, callback) {
    const extension = file.originalname.slice(file.originalname.lastIndexOf(".")).toLowerCase();
    if (allowedTypes.get(extension) !== file.mimetype) {
      const error = new Error("Only PDF and DOCX files are accepted");
      error.code = "INVALID_FILE_TYPE";
      return callback(error);
    }
    callback(null, true);
  },
});

function validFileSignature(file) {
  if (file.mimetype === "application/pdf") return file.buffer.subarray(0, 5).toString() === "%PDF-";
  return file.buffer.length >= 4 &&
    file.buffer[0] === 0x50 && file.buffer[1] === 0x4b &&
    file.buffer[2] === 0x03 && file.buffer[3] === 0x04;
}

function publicFile(file, orderId) {
  return {
    id: String(file._id),
    name: file.name,
    mimeType: file.mimeType,
    size: file.size,
    uploadedAt: file.uploadedAt,
    downloadPath: `/api/orders/${orderId}/files/${file._id}`,
  };
}

function requireOrderStudent(req, res, next) {
  if (req.user.role !== "student" || String(req.order.student) !== String(req.user._id)) {
    return res.status(403).json({ error: "Only the scholar can upload their draft" });
  }
  next();
}

function requireDeliverableUploader(req, res, next) {
  const isAssignedExpert = req.user.role === "expert" &&
    String(req.order.assignedExpert || "") === String(req.user._id);
  if (!isAssignedExpert && req.user.role !== "admin") {
    return res.status(403).json({ error: "Only the assigned expert can upload feedback" });
  }
  next();
}

router.use(authenticate);
router.post("/:id/files", loadAccessibleOrder(), requireOrderStudent, upload.single("file"), asyncHandler(async (req, res) => {
  await req.order.populate("payment");
  if (req.order.payment?.status !== "paid") {
    return res.status(402).json({ error: "Complete payment before uploading a draft" });
  }
  if (["delivered", "cancelled"].includes(req.order.status)) {
    return res.status(409).json({ error: "This order is no longer accepting draft files" });
  }
  if (!req.file) return res.status(400).json({ error: "Choose a PDF or DOCX file" });
  if (!validFileSignature(req.file)) return res.status(400).json({ error: "The file content does not match its type" });

  const stored = await uploadPrivateFile(req.file, `scholaredge/orders/${req.order._id}/drafts`);
  try {
    req.order.uploadedFiles.push(stored);
    await req.order.save();
  } catch (error) {
    await removePrivateFile(stored);
    throw error;
  }
  res.status(201).json({ file: publicFile(req.order.uploadedFiles.at(-1), req.order._id) });
}));

router.post("/:id/deliverables", loadAccessibleOrder(), requireDeliverableUploader, upload.array("files", 2), asyncHandler(async (req, res) => {
  await req.order.populate("payment");
  if (req.order.payment?.status !== "paid") {
    return res.status(402).json({ error: "The order must be paid before delivery" });
  }
  if (["delivered", "cancelled"].includes(req.order.status)) {
    return res.status(409).json({ error: "This order can no longer receive deliverables" });
  }
  if (!hasPdfAndDocx(req.files)) {
    return res.status(400).json({ error: "Upload exactly one PDF and one Word (.docx) feedback file together" });
  }
  if (req.files.some((file) => !validFileSignature(file))) {
    return res.status(400).json({ error: "A file's content does not match its type" });
  }

  const previousFiles = req.order.deliverables.map((file) => ({ publicId: file.publicId }));
  const storedFiles = [];
  try {
    for (const file of req.files) {
      storedFiles.push(await uploadPrivateFile(file, `scholaredge/orders/${req.order._id}/feedback`));
    }
    req.order.deliverables = storedFiles;
    req.order.status = "pending_approval";
    await req.order.save();
  } catch (error) {
    await Promise.all(storedFiles.map((file) => removePrivateFile(file)));
    throw error;
  }
  const cleanupResults = await Promise.allSettled(previousFiles.map((file) => removePrivateFile(file)));
  cleanupResults.forEach((result) => {
    if (result.status === "rejected") console.error("Could not remove replaced private feedback file", result.reason);
  });
  res.status(201).json({
    deliverables: req.order.deliverables.map((file) => publicFile(file, req.order._id)),
    status: req.order.status,
  });
}));

router.get("/:id/files/:fileId", loadAccessibleOrder(), asyncHandler(async (req, res) => {
  if (req.user.role === "student") {
    await req.order.populate("payment");
    if (!canReleaseDeliverables(req.order)) {
      const requestedDeliverable = req.order.deliverables.id(req.params.fileId);
      if (requestedDeliverable) return res.status(404).json({ error: "File not found" });
    }
  }
  const file = req.order.uploadedFiles.id(req.params.fileId) || req.order.deliverables.id(req.params.fileId);
  if (!file || !file.publicId) return res.status(404).json({ error: "File not found" });
  res.json({ url: getPrivateDownloadUrl(file) });
}));

module.exports = router;
