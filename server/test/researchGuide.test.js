const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseGuide,
  searchSemanticScholar,
  stripCodeFences,
} = require("../src/services/researchGuide");
const Order = require("../src/models/Order");

const brief = [
  "This topic explores a focused research problem and explains why it matters to the selected field.",
  "Students should examine the current context, compare competing explanations, and identify gaps that their",
  "own evidence can address. The key questions are what is happening, why it matters, which groups are",
  "affected, and how the proposed study can contribute responsibly. Students should keep the investigation",
  "focused, ethical, and connected to available evidence.",
].join(" ");

test("research guide JSON accepts the expected coaching-only shape", () => {
  const guide = parseGuide(`\`\`\`json
${JSON.stringify({
  chapters: [{
    title: "Research context",
    topics: [{
      name: "Problem context",
      brief,
      keywords: ["research problem", "context"],
      write_yourself: "Write your own explanation of the problem and its importance.",
    }],
  }],
})}
\`\`\``);

  assert.equal(guide.chapters[0].topics[0].name, "Problem context");
  assert.equal(stripCodeFences("```json\n{}\n```"), "{}");
});

test("Semantic Scholar skips paper data after a rate limit", async (t) => {
  const previousFetch = global.fetch;
  t.after(() => {
    global.fetch = previousFetch;
  });

  let calls = 0;
  global.fetch = async () => {
    calls += 1;
    return {
      ok: false,
      status: 429,
    };
  };

  const papers = await searchSemanticScholar(["digital education"]);
  assert.deepEqual(papers, []);
  assert.equal(calls, 2);
});

test("guide endpoint scopes reads to the authenticated owner", async (t) => {
  const previousFindOne = Order.findOne;
  t.after(() => {
    Order.findOne = previousFindOne;
  });

  let filter;
  Order.findOne = (query) => {
    filter = query;
    return {
      select() {
        return Promise.resolve({
          paymentStatus: "paid",
          guideStatus: "ready",
          guide: { chapters: [] },
        });
      },
    };
  };

  const router = require("../src/routes/guide");
  const route = router.stack.find((layer) => layer.route?.path === "/:orderId");
  const handler = route.route.stack[0].handle;
  const response = {
    statusCode: 200,
    body: null,
    json(body) {
      this.body = body;
      return this;
    },
  };

  await handler({
    params: { orderId: "se_507f1f77bcf86cd799439011" },
    user: { _id: "507f1f77bcf86cd799439012" },
  }, response, (error) => {
    assert.equal(error, undefined);
  });

  assert.equal(filter.student, "507f1f77bcf86cd799439012");
  assert.deepEqual(filter.$or, [{ orderId: "se_507f1f77bcf86cd799439011" }]);
  assert.deepEqual(response.body, { status: "ready", guide: { chapters: [] } });
});
