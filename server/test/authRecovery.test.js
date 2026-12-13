const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");
const auth = require("../src/routes/auth");
const { hashToken } = require("../src/utils/authTokens");

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", auth);
const server = app.listen(0, "127.0.0.1");
const baseUrl = new Promise((resolve) => {
  server.once("listening", () => resolve(`http://127.0.0.1:${server.address().port}`));
});

async function post(path, body) {
  return fetch(`${await baseUrl}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test.after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("admin login rejects non-admin users and password reset requests do not reveal account existence", async (t) => {
  const originalFindOne = User.findOne;
  const originalFetch = global.fetch;
  t.after(() => {
    User.findOne = originalFindOne;
    global.fetch = originalFetch;
  });

  const passwordHash = await bcrypt.hash("valid-test-password", 4);
  User.findOne = () => ({
    select: async () => ({
      _id: "student-id",
      email: "student@example.com",
      name: "Student",
      role: "student",
      passwordHash,
    }),
  });
  const loginResponse = await post("admin/login", { email: "student@example.com", password: "valid-test-password" });
  assert.equal(loginResponse.status, 403);

  User.findOne = async () => null;
  const forgotResponse = await post("forgot-password", { email: "missing@example.com" });
  assert.equal(forgotResponse.status, 200);
  assert.match((await forgotResponse.json()).message, /If an account exists/);

  User.findOne = () => ({ select: async () => null });
  const resetResponse = await post("reset-password", { token: "a".repeat(64), password: "a-long-test-password" });
  assert.equal(resetResponse.status, 400);
});

test("Brevo recovery link resets the password and invalidates the refresh session", async (t) => {
  const previous = {
    findOne: User.findOne,
    fetch: global.fetch,
    apiKey: process.env.BREVO_API_KEY,
    from: process.env.EMAIL_FROM,
    clientUrl: process.env.CLIENT_URL,
  };
  t.after(() => {
    User.findOne = previous.findOne;
    global.fetch = previous.fetch;
    if (previous.apiKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = previous.apiKey;
    if (previous.from === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previous.from;
    if (previous.clientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = previous.clientUrl;
  });

  process.env.BREVO_API_KEY = "test-brevo-api-key";
  process.env.EMAIL_FROM = "ScholarEdge <verified@example.com>";
  process.env.CLIENT_URL = "https://client.example.com,https://admin.example.com";
  const user = {
    _id: "admin-id",
    email: "admin@example.com",
    role: "admin",
    passwordHash: "old-hash",
    refreshTokenHash: "old-refresh-hash",
    refreshTokenExpiresAt: new Date(Date.now() + 60000),
    save: async function save() { this.saved = true; },
  };
  User.findOne = (filter) => {
    if (filter.email) return Promise.resolve(user);
    assert.equal(filter.passwordResetExpiresAt.$gt instanceof Date, true);
    return { select: async () => user };
  };

  let emailPayload;
  global.fetch = async (url, options) => {
    if (!String(url).startsWith("https://api.brevo.com/")) {
      return previous.fetch(url, options);
    }
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(options.headers["api-key"], "test-brevo-api-key");
    emailPayload = JSON.parse(options.body);
    return { ok: true };
  };

  const forgotResponse = await post("forgot-password", { email: user.email });
  assert.equal(forgotResponse.status, 200);
  assert.equal(emailPayload.sender.email, "verified@example.com");
  assert.equal(emailPayload.to[0].email, user.email);
  const resetUrl = emailPayload.textContent.match(/https:\/\/client\.example\.com\/reset-password\?token=([a-f\d]+)/)[0];
  const token = new URL(resetUrl).searchParams.get("token");
  assert.equal(user.passwordResetTokenHash, hashToken(token));
  assert.equal(user.passwordResetExpiresAt > new Date(), true);

  const resetResponse = await post("reset-password", {
    token,
    password: "a-new-valid-password",
  });
  assert.equal(resetResponse.status, 200);
  assert.equal(await bcrypt.compare("a-new-valid-password", user.passwordHash), true);
  assert.equal(user.passwordResetTokenHash, undefined);
  assert.equal(user.refreshTokenHash, undefined);
  assert.equal(user.saved, true);
});
