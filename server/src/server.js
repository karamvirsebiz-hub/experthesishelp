require("dotenv").config();
const mongoose = require("mongoose");
const app = require("./app");

["MONGODB_URI", "JWT_SECRET"].forEach((k) => {
  if (!process.env[k]) { console.error("Missing env var: " + k); process.exit(1); }
});

if (process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters");
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI).then(() => {
  const port = process.env.PORT || 5000;
  const host = process.env.HOST || (process.env.NODE_ENV === "production" ? "127.0.0.1" : "0.0.0.0");
  app.listen(port, host, () => console.log("API running on " + host + ":" + port));
}).catch((e) => { console.error("MongoDB connection failed:", e.message); process.exit(1); });
