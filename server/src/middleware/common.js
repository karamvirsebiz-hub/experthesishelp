const crypto = require("crypto");
const { authenticate, requireRole } = require("./auth");

exports.asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

exports.adminOnly = (req, res, next) => {
  const key = Buffer.from(req.get("x-api-key") || "");
  const real = Buffer.from(process.env.ADMIN_API_KEY || "");
  if (real.length && key.length === real.length && crypto.timingSafeEqual(key, real)) return next();
  authenticate(req, res, (error) => {
    if (error) return next(error);
    requireRole("admin")(req, res, next);
  });
};

exports.notFound = (req, res) => res.status(404).json({ error: "Route not found" });

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  if (err.name === "ZodError") return res.status(400).json({ error: "Invalid data", issues: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })) });
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "File must be 10 MB or smaller" });
  if (err.code === "INVALID_FILE_TYPE") return res.status(400).json({ error: err.message });
  if (err.name === "MulterError") return res.status(400).json({ error: "The uploaded files do not match the expected file count or field" });
  if (err.name === "CastError") return res.status(400).json({ error: "Invalid id" });
  if (err.name === "ValidationError") return res.status(400).json({ error: "Invalid data" });
  if (err.code === 11000) return res.status(409).json({ error: "A record with this value already exists" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large" });
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : "Something went wrong" });
};
