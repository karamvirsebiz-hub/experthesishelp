const test = require("node:test");
const assert = require("node:assert/strict");
const { createThesisPagePlan } = require("../src/utils/thesisPagePlan");

test("allocates the supplied 100-page example across all thesis sections", () => {
  const plan = createThesisPagePlan(100);

  assert.deepEqual(plan.sections.map(({ pages }) => pages), [8, 12, 25, 15, 20, 8, 5, 5, 2]);
  assert.equal(plan.sections.reduce((sum, section) => sum + section.pages, 0), 100);
});

test("scales the same chapter proportions to 200 and 300 pages", () => {
  for (const totalPages of [200, 300]) {
    const plan = createThesisPagePlan(totalPages);
    assert.equal(plan.totalPages, totalPages);
    assert.equal(plan.sections.reduce((sum, section) => sum + section.pages, 0), totalPages);
  }

  assert.deepEqual(
    createThesisPagePlan(200).sections.map(({ pages }) => pages),
    [16, 24, 50, 30, 40, 16, 10, 10, 4]
  );
  assert.deepEqual(
    createThesisPagePlan(300).sections.map(({ pages }) => pages),
    [24, 36, 75, 45, 60, 24, 15, 15, 6]
  );
});

test("rounds custom page lengths without losing or adding pages", () => {
  assert.equal(createThesisPagePlan(30).sections.reduce((sum, section) => sum + section.pages, 0), 30);
  const plan = createThesisPagePlan(175);

  assert.equal(plan.sections.reduce((sum, section) => sum + section.pages, 0), 175);
  assert.ok(plan.sections.every((section) => Number.isInteger(section.pages) && section.pages > 0));
});

test("rejects page lengths outside the supported thesis package range", () => {
  assert.throws(() => createThesisPagePlan(29), RangeError);
  assert.throws(() => createThesisPagePlan(301), RangeError);
  assert.throws(() => createThesisPagePlan(100.5), RangeError);
});
