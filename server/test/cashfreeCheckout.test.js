const test = require("node:test");
const assert = require("node:assert/strict");
const cashfree = require("../src/services/cashfree");
const Inquiry = require("../src/models/Inquiry");

test("Computer Science and IT Demo inquiry builds a sandbox Cashfree order request", async (t) => {
  const previous = {
    createOrder: cashfree.createCashfreeOrder,
    getMode: cashfree.getCashfreeMode,
    getClientUrl: cashfree.getClientUrl,
    findInquiry: Inquiry.findById,
  };
  t.after(() => {
    cashfree.createCashfreeOrder = previous.createOrder;
    cashfree.getCashfreeMode = previous.getMode;
    cashfree.getClientUrl = previous.getClientUrl;
    Inquiry.findById = previous.findInquiry;
  });

  const inquiryId = "507f1f77bcf86cd799439011";
  const studentId = "507f1f77bcf86cd799439012";
  const inquiry = {
    _id: inquiryId,
    user: studentId,
    email: "student@example.test",
    phone: "9876543210",
    subject: "Computer Science & IT",
    service: "Demo",
    packageName: "Demo",
    details: "Computer Science and IT research topic",
    currency: "INR",
    amountMinor: 41500,
    status: "new",
    async save() {},
  };
  let orderRequest;
  let savedInquiry;

  Inquiry.findById = async (id) => {
    assert.equal(id, inquiryId);
    return inquiry;
  };
  cashfree.createCashfreeOrder = async (order) => {
    orderRequest = order;
    return { order_id: order.order_id, payment_session_id: "sandbox-session-demo" };
  };
  cashfree.getCashfreeMode = () => "sandbox";
  cashfree.getClientUrl = (path) => `https://scholaredge.example${path}`;

  const { router } = require("../src/routes/payments");
  const checkoutRoute = router.stack.find((layer) => layer.route?.path === "/checkout");
  const checkoutHandler = checkoutRoute.route.stack[1].handle;
  const response = {
    statusCode: 200,
    body: null,
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextError;

  await checkoutHandler({
    body: { inquiryId, phone: "9876543210" },
    user: { _id: studentId, name: "Demo Student", email: inquiry.email, phone: inquiry.phone },
  }, response, (error) => {
    nextError = error;
  });
  savedInquiry = inquiry;

  assert.equal(nextError, undefined);
  assert.match(orderRequest.order_id, /^inq_507f1f77bcf86cd799439011_[a-f0-9]{12}$/);
  assert.equal(orderRequest.order_amount, 415);
  assert.equal(orderRequest.order_currency, "INR");
  assert.equal(orderRequest.customer_details.customer_phone, "9876543210");
  assert.equal(orderRequest.order_meta.return_url, `https://scholaredge.example/payment/success?order_id=${orderRequest.order_id}`);
  assert.equal(savedInquiry.cashfreeOrderId, orderRequest.order_id);
  assert.equal(savedInquiry.status, "awaiting_payment");
  assert.deepEqual(response.body, { paymentSessionId: "sandbox-session-demo", mode: "sandbox" });
});
