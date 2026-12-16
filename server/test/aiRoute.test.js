const test = require("node:test");
const assert = require("node:assert/strict");
const AIUsage = require("../src/models/AIUsage");
const Order = require("../src/models/Order");
const router = require("../src/routes/ai");

const featureHandler = router.stack.find((layer) => layer.route?.path === "/:feature").route.stack[0].handle;

function runFeature(feature, body) {
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      headers: {},
      status(code) {
        this.statusCode = code;
        return this;
      },
      set(name, value) {
        this.headers[name] = value;
        return this;
      },
      json(data) {
        resolve({ statusCode: this.statusCode, headers: this.headers, body: data });
      },
    };
    featureHandler(
      { params: { feature }, body, user: { _id: "test-user" } },
      response,
      reject
    );
  });
}

function restoreAfter(testContext) {
  const methods = ["init", "countDocuments", "create"];
  const originals = Object.fromEntries(methods.map((method) => [method, AIUsage[method]]));
  const originalOrderFind = Order.find;
  const originalFetch = global.fetch;
  const originalApiKey = process.env.ANTHROPIC_API_KEY;
  const originalOpenAIKey = process.env.OPENAI_API_KEY;
  const originalOpenAIModel = process.env.OPENAI_MODEL;
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGeminiModel = process.env.GEMINI_MODEL;
  const originalDailyLimit = process.env.AI_DAILY_LIMIT;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  testContext.after(() => {
    methods.forEach((method) => { AIUsage[method] = originals[method]; });
    Order.find = originalOrderFind;
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalApiKey;
    if (originalOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalOpenAIKey;
    if (originalOpenAIModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalOpenAIModel;
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
    if (originalGeminiModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalGeminiModel;
    if (originalDailyLimit === undefined) delete process.env.AI_DAILY_LIMIT;
    else process.env.AI_DAILY_LIMIT = originalDailyLimit;
  });
}

function stubApprovedPaidOrder() {
  Order.find = () => ({
    populate() { return this; },
    select() { return this; },
    lean: async () => [{ payment: { status: "paid" } }],
  });
}

test("refuses academic ghostwriting before checking AI configuration or reserving usage", async (testContext) => {
  restoreAfter(testContext);
  delete process.env.ANTHROPIC_API_KEY;
  AIUsage.init = async () => { throw new Error("Usage must not be reserved"); };

  const response = await runFeature("draft-feedback", {
    text: "Please write a full thesis for submission.",
  });

  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /does not produce a full thesis/);
  assert.match(response.body.disclaimer, /university/);
});

test("rejects missing AI providers before reserving daily usage", async (testContext) => {
  restoreAfter(testContext);
  stubApprovedPaidOrder();
  delete process.env.ANTHROPIC_API_KEY;
  AIUsage.init = async () => { throw new Error("Usage must not be reserved"); };

  await assert.rejects(
    runFeature("research-planner", { topic: "Rural education access in India" }),
    (error) => error.status === 503 && /GEMINI_API_KEY/.test(error.message) && /OPENAI_API_KEY/.test(error.message) && /ANTHROPIC_API_KEY/.test(error.message)
  );
});

test("requires a paid order with admin approval before running the thesis planner", async (testContext) => {
  restoreAfter(testContext);
  delete process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  AIUsage.init = async () => { throw new Error("Usage must not be reserved"); };
  let orderFilter;
  Order.find = (filter) => {
    orderFilter = filter;
    return {
      populate() { return this; },
      select() { return this; },
      lean: async () => [{ payment: { status: "pending" } }],
    };
  };

  const response = await runFeature("research-planner", { topic: "Rural education access in India" });

  assert.deepEqual(orderFilter, { student: "test-user", status: "delivered" });
  assert.equal(response.statusCode, 403);
  assert.match(response.body.error, /paid order has been approved by an admin/);
});

test("citation responses always include the reference warning and policy disclaimer", async (testContext) => {
  restoreAfter(testContext);
  process.env.ANTHROPIC_API_KEY = "unit-test-key";
  AIUsage.init = async () => {};
  AIUsage.countDocuments = async () => 0;
  let savedTokens = 0;
  AIUsage.create = async (usage) => ({
    ...usage,
    save: async function save() { savedTokens = this.tokensUsed; },
  });
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(options.headers["x-api-key"], "unit-test-key");
    return {
      ok: true,
      json: async () => ({
        content: [{ type: "text", text: "Formatted reference." }],
        usage: { input_tokens: 4, output_tokens: 6 },
      }),
    };
  };

  const response = await runFeature("citation-formatter", {
    references: "Author. (2022). A useful research article.",
    style: "APA",
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.provider, "Claude");
  assert.match(response.body.output, /Verify every reference on Google Scholar\./);
  assert.match(response.body.output, /follow your university's academic-integrity and AI-use policy/);
  assert.equal(response.body.tokensUsed, 10);
  assert.equal(savedTokens, 10);
});

test("uses OpenAI when configured and returns its provider and token usage", async (testContext) => {
  restoreAfter(testContext);
  stubApprovedPaidOrder();
  process.env.OPENAI_API_KEY = "openai-test-key";
  process.env.OPENAI_MODEL = "gpt-test";
  AIUsage.init = async () => {};
  AIUsage.countDocuments = async () => 0;
  AIUsage.create = async (usage) => ({ ...usage, save: async () => {} });
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(options.headers.authorization, "Bearer openai-test-key");
    const body = JSON.parse(options.body);
    assert.equal(body.model, "gpt-test");
    assert.match(body.instructions, /structured outline and planning guidance only/);
    assert.match(body.input, /200-page thesis plan/);
    assert.match(body.input, /Chapter 2 - Literature Review: 50 pages/);
    return {
      ok: true,
      json: async () => ({
        output: [{ content: [{ type: "output_text", text: "Research plan." }] }],
        usage: { input_tokens: 7, output_tokens: 9 },
      }),
    };
  };

  const response = await runFeature("research-planner", {
    topic: "Energy-efficient web applications",
    targetPages: 200,
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.provider, "OpenAI");
  assert.equal(response.body.tokensUsed, 16);
  assert.match(response.body.output, /^Research plan\./);
  assert.equal(response.body.pagePlan.totalPages, 200);
  assert.equal(response.body.pagePlan.sections.reduce((sum, section) => sum + section.pages, 0), 200);
});

test("creates an automated thesis project package without requesting chapter prose", async (testContext) => {
  restoreAfter(testContext);
  stubApprovedPaidOrder();
  process.env.OPENAI_API_KEY = "openai-test-key";
  AIUsage.init = async () => {};
  AIUsage.countDocuments = async () => 0;
  AIUsage.create = async (usage) => ({ ...usage, save: async () => {} });
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(options.body);
    assert.match(body.instructions, /Do not write full thesis chapters/);
    assert.match(body.input, /source traceability table/);
    assert.match(body.input, /notes and data/);
    return {
      ok: true,
      json: async () => ({
        output_text: "Automated project package.",
        usage: { input_tokens: 10, output_tokens: 12 },
      }),
    };
  };

  const response = await runFeature("thesis-project", {
    topic: "Rural education access in India",
    targetPages: 200,
    degree: "MSc Education",
    university: "Test University",
    language: "English",
    citationStyle: "APA",
    methodology: "Mixed methods",
    studentNotes: "The student collected survey responses from 120 participants.",
    sources: "Kumar (2024). Rural education access. DOI: 10.1000/example",
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.feature, "thesis-project");
  assert.equal(response.body.provider, "OpenAI");
  assert.equal(response.body.tokensUsed, 22);
  assert.match(response.body.output, /^Automated project package\./);
  assert.equal(response.body.pagePlan.totalPages, 200);
});

test("falls back to Claude when OpenAI is unavailable", async (testContext) => {
  restoreAfter(testContext);
  stubApprovedPaidOrder();
  process.env.OPENAI_API_KEY = "openai-test-key";
  process.env.ANTHROPIC_API_KEY = "anthropic-test-key";
  AIUsage.init = async () => {};
  AIUsage.countDocuments = async () => 0;
  AIUsage.create = async (usage) => ({ ...usage, save: async () => {} });
  const requestedUrls = [];
  global.fetch = async (url) => {
    requestedUrls.push(url);
    if (url === "https://api.openai.com/v1/responses") {
      return {
        ok: false,
        status: 402,
        json: async () => ({ error: { message: "OpenAI credits unavailable" } }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        content: [{ type: "text", text: "Fallback research plan." }],
        usage: { input_tokens: 3, output_tokens: 4 },
      }),
    };
  };

  const response = await runFeature("research-planner", { topic: "Energy-efficient web applications" });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.provider, "Claude");
  assert.equal(response.body.tokensUsed, 7);
  assert.deepEqual(requestedUrls, [
    "https://api.openai.com/v1/responses",
    "https://api.anthropic.com/v1/messages",
  ]);
});

test("daily AI limits prevent provider requests after the allowance is used", async (testContext) => {
  restoreAfter(testContext);
  stubApprovedPaidOrder();
  process.env.ANTHROPIC_API_KEY = "unit-test-key";
  process.env.AI_DAILY_LIMIT = "1";
  AIUsage.init = async () => {};
  AIUsage.countDocuments = async () => 1;
  AIUsage.create = async () => { throw new Error("Usage must not be reserved"); };
  global.fetch = async () => { throw new Error("Claude must not be called"); };

  const response = await runFeature("research-planner", { topic: "Rural education access in India" });

  assert.equal(response.statusCode, 429);
  assert.equal(response.body.limit, 1);
  assert.ok(Number(response.headers["Retry-After"]) > 0);
});
