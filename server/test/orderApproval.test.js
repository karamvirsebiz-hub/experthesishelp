const test = require("node:test");
const assert = require("node:assert/strict");
const Order = require("../src/models/Order");
const router = require("../src/routes/admin");

const approveHandler = router.stack
  .find((layer) => layer.route?.path === "/orders/:id/status" && layer.route.methods.patch)
  .route.stack[0].handle;

function runApproval(order) {
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ statusCode: this.statusCode, body });
      },
    };
    approveHandler(
      { params: { id: "order-id" }, body: { status: "delivered" } },
      response,
      reject
    );
  });
}

test("admin approval generates and saves the paid order's outline before releasing it", async (testContext) => {
  const originalFindById = Order.findById;
  const originalFetch = global.fetch;
  const originalOpenAIKey = process.env.OPENAI_API_KEY;
  const originalOpenAIModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "test-openai-key";
  process.env.OPENAI_MODEL = "test-model";

  const order = {
    status: "pending_approval",
    payment: { status: "paid" },
    deliverables: [
      { mimeType: "application/pdf" },
      { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
    ],
    researchTopic: "Energy-efficient web applications",
    targetPages: 200,
    researchPlan: null,
    save: async function save() { this.saved = true; },
  };
  Order.findById = () => ({
    populate: async () => order,
  });
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(options.body);
    assert.match(body.input, /Energy-efficient web applications/);
    assert.match(body.input, /200-page thesis plan/);
    return {
      ok: true,
      json: async () => ({
        output: [{ content: [{ type: "output_text", text: "Research outline." }] }],
        usage: { input_tokens: 5, output_tokens: 7 },
      }),
    };
  };
  testContext.after(() => {
    Order.findById = originalFindById;
    global.fetch = originalFetch;
    if (originalOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalOpenAIKey;
    if (originalOpenAIModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalOpenAIModel;
  });

  const response = await runApproval(order);

  assert.equal(response.statusCode, 200);
  assert.equal(order.status, "delivered");
  assert.equal(order.saved, true);
  assert.equal(order.researchPlan.topic, "Energy-efficient web applications");
  assert.equal(order.researchPlan.targetPages, 200);
  assert.equal(order.researchPlan.output.startsWith("Research outline."), true);
  assert.equal(order.researchPlan.sections.reduce((sum, section) => sum + section.pages, 0), 200);
});

test("admin cannot approve an unpaid order or call an AI provider", async (testContext) => {
  const originalFindById = Order.findById;
  const originalFetch = global.fetch;
  let saved = false;
  const order = {
    status: "pending_approval",
    payment: { status: "pending" },
    deliverables: [
      { mimeType: "application/pdf" },
      { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
    ],
    researchTopic: "Energy-efficient web applications",
    targetPages: 100,
    save: async () => { saved = true; },
  };
  Order.findById = () => ({
    populate: async () => order,
  });
  global.fetch = async () => { throw new Error("AI provider must not be called"); };
  testContext.after(() => {
    Order.findById = originalFindById;
    global.fetch = originalFetch;
  });

  const response = await runApproval(order);

  assert.equal(response.statusCode, 409);
  assert.match(response.body.error, /Only paid orders/);
  assert.equal(saved, false);
});

test("admin can generate and deliver a paid order outline without waiting for feedback files", async (testContext) => {
  const originalFindById = Order.findById;
  const originalFetch = global.fetch;
  const originalOpenAIKey = process.env.OPENAI_API_KEY;
  const originalOpenAIModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = "test-openai-key";
  process.env.OPENAI_MODEL = "test-model";

  const outlineHandler = router.stack
    .find((layer) => layer.route?.path === "/orders/:id/outline" && layer.route.methods.post)
    .route.stack[0].handle;
  const order = {
    status: "submitted",
    payment: { status: "paid" },
    researchTopic: "Sustainable e-commerce platforms",
    targetPages: 150,
    researchPlan: null,
    save: async function save() { this.saved = true; },
  };
  Order.findById = () => ({
    populate: async () => order,
  });
  global.fetch = async (url) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    return {
      ok: true,
      json: async () => ({
        output: [{ content: [{ type: "output_text", text: "Paid order outline." }] }],
        usage: { input_tokens: 4, output_tokens: 6 },
      }),
    };
  };
  testContext.after(() => {
    Order.findById = originalFindById;
    global.fetch = originalFetch;
    if (originalOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalOpenAIKey;
    if (originalOpenAIModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalOpenAIModel;
  });

  const response = await new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(body) { resolve({ statusCode: this.statusCode, body }); },
    };
    outlineHandler({ params: { id: "order-id" } }, res, reject);
  });

  assert.equal(response.statusCode, 200);
  assert.equal(order.status, "delivered");
  assert.equal(order.saved, true);
  assert.equal(order.researchPlan.output.startsWith("Paid order outline."), true);
});
