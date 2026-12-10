const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Message = require("../src/models/Message");

test("admin messages can be attributed without a user account", () => {
  const message = new Message({
    order: new mongoose.Types.ObjectId(),
    senderName: "ScholarEdge Admin",
    text: "Please review the uploaded feedback.",
  });

  assert.equal(message.validateSync(), undefined);
  assert.equal(message.sender, undefined);
  assert.equal(message.senderName, "ScholarEdge Admin");
});
