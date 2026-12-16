const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const { router: payments, webhook } = require("./routes/payments");
const { notFound, errorHandler } = require("./middleware/common");

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
const allowedOrigins = (process.env.CLIENT_URL || "").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("Origin is not allowed by CORS");
    error.status = 403;
    return callback(error);
  },
  credentials: true,
}));

// Cashfree verifies the raw webhook body, so register this BEFORE express.json().
app.post("/api/webhook", express.raw({ type: "application/json" }), webhook);
app.post("/api/cashfree/webhook", express.raw({ type: "application/json" }), webhook);

app.use(express.json({ limit: "50kb" }));
app.use(cookieParser());
app.use(mongoSanitize());
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => ["GET", "HEAD", "OPTIONS"].includes(req.method),
}));

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/services", require("./routes/services"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/orders", require("./routes/orderFiles"));
app.use("/api/orders/:orderId/messages", require("./routes/messages"));
app.use("/api/expert/profile", require("./routes/expertProfile"));
app.use("/api/pricing", require("./routes/pricing"));
app.use("/api/inquiries", require("./routes/inquiries"));
app.use("/api/payments", payments);
app.use("/api/cashfree", payments);
app.use("/api/guide", require("./routes/guide"));
app.use("/api/admin/services", require("./routes/adminServices"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/ai", require("./routes/ai"));
app.use("/api/thesis-projects", require("./routes/thesisProjects"));

app.use(notFound);
app.use(errorHandler);
module.exports = app;
