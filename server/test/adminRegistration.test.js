const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const User = require("../src/models/User");
const auth = require("../src/routes/auth");

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", auth);
const server = app.listen(0, "127.0.0.1");
const baseUrl = new Promise((resolve) => {
  server.once("listening", () => resolve(`http://127.0.0.1:${server.address().port}`));
});

async function request(path, options = {}) {
  return fetch(`${await baseUrl}/api/auth/${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

test.after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("first admin can register from the one-time setup endpoint", async (t) => {
  const previous = {
    exists: User.exists,
    create: User.create,
    findByIdAndUpdate: User.findByIdAndUpdate,
    jwtSecret: process.env.JWT_SECRET,
  };
  t.after(() => {
    User.exists = previous.exists;
    User.create = previous.create;
    User.findByIdAndUpdate = previous.findByIdAndUpdate;
    if (previous.jwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous.jwtSecret;
  });

  process.env.JWT_SECRET = "admin-registration-test-secret-at-least-32-characters";
  let adminExists = false;
  User.exists = async (query) => query.role === "admin" ? (adminExists ? { _id: "admin-id" } : null) : null;
  User.create = async (input) => {
    adminExists = true;
    return {
      _id: "admin-id",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      ...input,
    };
  };
  User.findByIdAndUpdate = () => ({
    select: async () => ({
      _id: "admin-id",
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
      phone: "",
      university: "",
      isVerified: true,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    }),
  });

  const setupResponse = await request("admin/setup");
  assert.equal(setupResponse.status, 200);
  assert.deepEqual(await setupResponse.json(), { available: true });

  const registerResponse = await request("admin/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Admin",
      email: "admin@example.com",
      password: "a-secure-admin-password",
    }),
  });
  assert.equal(registerResponse.status, 201);
  assert.equal((await registerResponse.json()).user.role, "admin");

  const secondSetupResponse = await request("admin/setup");
  assert.deepEqual(await secondSetupResponse.json(), { available: false });

  const secondRegisterResponse = await request("admin/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Another Admin",
      email: "another@example.com",
      password: "another-secure-password",
    }),
  });
  assert.equal(secondRegisterResponse.status, 409);
});
