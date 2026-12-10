const Service = require("../models/Service");
const { DEFAULT_SERVICES } = require("../config/services");

async function ensureDefaultServices() {
  await Service.bulkWrite(DEFAULT_SERVICES.map((service) => ({
    updateOne: {
      filter: { title: service.title },
      update: { $setOnInsert: service },
      upsert: true,
    },
  })));
  await Service.updateMany(
    { "packages.name": "Complete" },
    { $set: { "packages.$[package].name": "Final" } },
    { arrayFilters: [{ "package.name": "Complete" }] }
  );
  return Service.find().sort({ title: 1 });
}

module.exports = { ensureDefaultServices };
