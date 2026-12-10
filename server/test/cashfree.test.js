const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const {
  createCashfreeOrder,
  normalizeCashfreePhone,
  verifyCashfreeWebhookSignature,
} = require("../src/services/cashfree");

test("Cashfree order creation uses sandbox credentials and API version", async (t) => {
  const previous = {
    appId: process.env.CASHFREE_APP_ID,
    secretKey: process.env.CASHFREE_SECRET_KEY,
    env: process.env.CASHFREE_ENV,
    fetch: global.fetch,
  };
  t.after(() => {
    if (previous.appId === undefined) delete process.env.CASHFREE_APP_ID;
    else process.env.CASHFREE_APP_ID = previous.appId;
    if (previous.secretKey === undefined) delete process.env.CASHFREE_SECRET_KEY;
    else process.env.CASHFREE_SECRET_KEY = previous.secretKey;
    if (previous.env === undefined) delete process.env.CASHFREE_ENV;
    else process.env.CASHFREE_ENV = previous.env;
    global.fetch = previous.fetch;
  });

  process.env.CASHFREE_APP_ID = "sandbox-app";
  process.env.CASHFREE_SECRET_KEY = "sandbox-secret";
  process.env.CASHFREE_ENV = "sandbox";
  global.fetch = async (url, options) => {
    assert.equal(url, "https://sandbox.cashfree.com/pg/orders");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["x-client-id"], "sandbox-app");
    assert.equal(options.headers["x-client-secret"], "sandbox-secret");
    assert.equal(options.headers["x-api-version"], "2026-01-01");
    assert.match(options.headers["x-idempotency-key"], /^[\da-f-]{36}$/i);
    assert.equal(JSON.parse(options.body).order_currency, "INR");
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ order_id: "se_example", payment_session_id: "session_example" }),
    };
  };

  const order = await createCashfreeOrder({ order_id: "se_example", order_currency: "INR" });
  assert.equal(order.payment_session_id, "session_example");
});

test("Cashfree webhook signatures are checked against the exact raw body", (t) => {
  const previousSecret = process.env.CASHFREE_SECRET_KEY;
  t.after(() => {
    if (previousSecret === undefined) delete process.env.CASHFREE_SECRET_KEY;
    else process.env.CASHFREE_SECRET_KEY = previousSecret;
  });

  const secret = "cashfree-test-secret";
  const timestamp = "1785401067911";
  const body = Buffer.from('{"type":"PAYMENT_SUCCESS_WEBHOOK"}');
  process.env.CASHFREE_SECRET_KEY = secret;
  const signature = crypto.createHmac("sha256", secret).update(timestamp).update(body).digest("base64");

  assert.equal(verifyCashfreeWebhookSignature(body, timestamp, signature), true);
  assert.equal(verifyCashfreeWebhookSignature(Buffer.from(`${body} `), timestamp, signature), false);
  assert.equal(verifyCashfreeWebhookSignature(body, timestamp, "invalid"), false);
});

test("Cashfree checkout phone accepts 10 digits and strips India's country code", () => {
  assert.equal(normalizeCashfreePhone("98765 43210"), "9876543210");
  assert.equal(normalizeCashfreePhone("+91 98765 43210"), "9876543210");
  assert.throws(() => normalizeCashfreePhone("12345"), /10-digit phone number/);
});
