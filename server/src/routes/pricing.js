const router = require("express").Router();
const { asyncHandler } = require("../middleware/common");
const { getSubjectPricing } = require("../utils/subjectPricing");

router.get("/", asyncHandler(async (req, res) => {
  const catalog = await getSubjectPricing();
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({ subjects: catalog.subjects });
}));

module.exports = router;
