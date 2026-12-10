const router = require("express").Router();
const { asyncHandler } = require("../middleware/common");
const { ensureDefaultServices } = require("../utils/serviceCatalog");

router.get("/", asyncHandler(async (req, res) => {
  const services = await ensureDefaultServices();
  res.json({ items: services.filter((service) => service.isActive) });
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const services = await ensureDefaultServices();
  const service = services.find((item) => item.id === req.params.id && item.isActive);
  service ? res.json(service) : res.status(404).json({ error: "Service not found" });
}));

module.exports = router;
