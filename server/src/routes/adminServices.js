const router = require("express").Router();
const { z } = require("zod");
const Service = require("../models/Service");
const { adminOnly, asyncHandler } = require("../middleware/common");
const { ensureDefaultServices } = require("../utils/serviceCatalog");

router.use(adminOnly);

const serviceInput = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1200),
  category: z.enum(["coaching", "editing", "feedback", "templates"]),
  packages: z.array(z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).default(""),
    price: z.number().min(0).max(10000000),
    turnaround: z.string().trim().min(1).max(60),
  })).min(1).max(12),
  isActive: z.boolean(),
}).superRefine((service, context) => {
  const names = service.packages.map((item) => item.name.toLowerCase());
  if (new Set(names).size !== names.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["packages"], message: "Package names must be unique" });
  }
  if (service.isActive && !service.packages.some((item) => item.price >= 1)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["packages"], message: "Set at least one package price to ₹1 or more before activating the service" });
  }
});

router.get("/", asyncHandler(async (req, res) => {
  res.json({ items: await ensureDefaultServices() });
}));

router.post("/", asyncHandler(async (req, res) => {
  const input = serviceInput.parse(req.body);
  const service = await Service.create(input);
  res.status(201).json(service);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const input = serviceInput.parse(req.body);
  const service = await Service.findByIdAndUpdate(req.params.id, input, {
    new: true,
    runValidators: true,
  });
  service ? res.json(service) : res.status(404).json({ error: "Service not found" });
}));

module.exports = router;
