const test = require("node:test");
const assert = require("node:assert/strict");
const { hasPdfAndDocx, canReleaseDeliverables } = require("../src/utils/deliverableFiles");

const pdf = { mimetype: "application/pdf" };
const docx = { mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };

test("accepts a PDF and Word document pair in either order", () => {
  assert.equal(hasPdfAndDocx([pdf, docx]), true);
  assert.equal(hasPdfAndDocx([docx, pdf]), true);
});

test("rejects incomplete, duplicate, or extra feedback files", () => {
  assert.equal(hasPdfAndDocx([pdf]), false);
  assert.equal(hasPdfAndDocx([pdf, pdf]), false);
  assert.equal(hasPdfAndDocx([docx, docx]), false);
  assert.equal(hasPdfAndDocx([pdf, docx, pdf]), false);
});

test("validates stored deliverables using their persisted MIME type", () => {
  assert.equal(hasPdfAndDocx([
    { mimeType: "application/pdf" },
    { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  ]), true);
});

test("releases deliverables only after a paid order is approved", () => {
  assert.equal(canReleaseDeliverables({ status: "pending_approval", payment: { status: "paid" } }), false);
  assert.equal(canReleaseDeliverables({ status: "delivered", payment: { status: "pending" } }), false);
  assert.equal(canReleaseDeliverables({ status: "delivered", payment: { status: "paid" } }), true);
});







