const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");

test("read-only API requests are not blocked by the mutation limiter", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (let index = 0; index < 105; index += 1) {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
  }
});

test("mutation requests still use the API limiter", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let lastStatus = 0;
  for (let index = 0; index < 101; index += 1) {
    const response = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
    lastStatus = response.status;
  }
  assert.equal(lastStatus, 429);
});
