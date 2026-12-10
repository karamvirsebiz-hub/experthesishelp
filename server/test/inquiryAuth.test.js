const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const inquiries = require("../src/routes/inquiries");
const { router: payments } = require("../src/routes/payments");

const app = express();
app.use(express.json());
app.use("/api/inquiries", inquiries);
app.use("/api/payments", payments);

const server = app.listen(0, "127.0.0.1");
const baseUrl = new Promise((resolve) => {
  server.once("listening", () => resolve(`http://127.0.0.1:${server.address().port}`));
});

test.after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("requires an account before saving an inquiry", async () => {
  const response = await fetch(`${await baseUrl}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 401);
});

test("requires an account before listing inquiry replies", async () => {
  const response = await fetch(`${await baseUrl}/api/inquiries`);

  assert.equal(response.status, 401);
});

test("requires an account before starting checkout", async () => {
  const response = await fetch(`${await baseUrl}/api/payments/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ inquiryId: "0123456789abcdef01234567" }),
  });

  assert.equal(response.status, 401);
});
