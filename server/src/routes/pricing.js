const router = require("express").Router();
const { asyncHandler } = require("../middleware/common");
const { getSubjectPricing } = require("../utils/subjectPricing");

router.get("/", asyncHandler(async (req, res) => {
  const catalog = await getSubjectPricing();
  res.json({ subjects: catalog.subjects });
}));

module.exports = router;
