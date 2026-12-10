const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const cashfree = require("../src/services/cashfree");
const Inquiry = require("../src/models/Inquiry");
const Payment = require("../src/models/Payment");

test("Cashfree success webhook confirms a matching inquiry after fetching the paid order", async (t) => {
  const previous = {
    secretKey: process.env.CASHFREE_SECRET_KEY,
    fetchOrder: cashfree.fetchCashfreeOrder,
    paymentFindOne: Payment.findOne,
    inquiryFindOne: Inquiry.findOne,
    inquiryUpdateOne: Inquiry.updateOne,
  };
  t.after(() => {
    if (previous.secretKey === undefined) delete process.env.CASHFREE_SECRET_KEY;
    else process.env.CASHFREE_SECRET_KEY = previous.secretKey;
    cashfree.fetchCashfreeOrder = previous.fetchOrder;
    Payment.findOne = previous.paymentFindOne;
    Inquiry.findOne = previous.inquiryFindOne;
    Inquiry.updateOne = previous.inquiryUpdateOne;
  });

  const secret = "cashfree-webhook-test-secret";
  const timestamp = "1785401067911";
  const rawBody = Buffer.from(JSON.stringify({
    type: "PAYMENT_SUCCESS_WEBHOOK",
    data: {
      order: { order_id: "inq_example" },
      payment: { cf_payment_id: "cf-payment-1", payment_status: "SUCCESS", payment_currency: "INR" },
    },
  }));
  const signature = crypto.createHmac("sha256", secret).update(timestamp).update(rawBody).digest("base64");
  let updatedInquiry;

  process.env.CASHFREE_SECRET_KEY = secret;
  cashfree.fetchCashfreeOrder = async (orderId) => ({
    order_id: orderId,
    order_status: "PAID",
    order_currency: "INR",
    order_amount: 125,
  });
  Payment.findOne = async () => null;
  Inquiry.findOne = async ({ cashfreeOrderId }) => {
    assert.equal(cashfreeOrderId, "inq_example");
    return { _id: "inquiry-id", amountMinor: 12500, currency: "INR" };
  };
  Inquiry.updateOne = async (filter, update) => {
    updatedInquiry = { filter, update };
    return { matchedCount: 1 };
  };

  const { webhook } = require("../src/routes/payments");
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextError;
  await webhook({
    body: rawBody,
    get(name) {
      return {
        "x-webhook-signature": signature,
        "x-webhook-timestamp": timestamp,
      }[name];
    },
  }, response, (error) => {
    nextError = error;
  });

  assert.equal(nextError, undefined);
  assert.deepEqual(response.body, { received: true });
  assert.equal(updatedInquiry.filter.cashfreeOrderId, "inq_example");
  assert.equal(updatedInquiry.update.$set.status, "paid");
  assert.equal(updatedInquiry.update.$set.cashfreePaymentId, "cf-payment-1");
});
