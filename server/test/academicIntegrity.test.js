const test = require("node:test");
const assert = require("node:assert/strict");
const { isProhibitedWritingPrompt } = require("../src/utils/academicIntegrity");

test("refuses requests to create complete academic work for submission", () => {
  assert.equal(isProhibitedWritingPrompt("Please write a full thesis for submission."), true);
  assert.equal(isProhibitedWritingPrompt("Could you generate a chapter to submit as my own?"), true);
  assert.equal(isProhibitedWritingPrompt("Can you write my assignment?"), true);
  assert.equal(isProhibitedWritingPrompt("Help me write an assignment."), true);
});

test("allows research planning and feedback requests", () => {
  assert.equal(isProhibitedWritingPrompt("Create an outline and research questions for a dissertation."), false);
  assert.equal(isProhibitedWritingPrompt("Give feedback on this chapter draft."), false);
  assert.equal(isProhibitedWritingPrompt("I want to write a thesis about rural education."), false);
});
