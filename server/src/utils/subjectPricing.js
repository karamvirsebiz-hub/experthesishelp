const SubjectPricing = require("../models/SubjectPricing");
const { SUBJECTS } = require("../config/pricing");

const PRICING_MIGRATION_VERSION = 2;
const PRICING_CACHE_TTL_MS = 60 * 1000;
let cachedCatalog;
let cachedAt = 0;
const COMPUTER_SCIENCE_PACKAGES = {
  demo: {
    name: "Demo",
    description: "75-100-page thesis template with project scope, methodology, diagrams, and evidence placeholders.",
    priceUsd: 5,
  },
  basic: {
    name: "Basic",
    description: "150-200-page thesis template with expanded literature review, design, implementation, and evaluation placeholders.",
    priceUsd: 10,
  },
  complete: {
    name: "Final",
    description: "250-300-page thesis template with full chapter structure, diagrams, appendices, and evidence placeholders.",
    priceUsd: 20,
  },
};
const PREVIOUS_COMPUTER_SCIENCE_DESCRIPTIONS = {
  demo: "Short topic and research-question planning worksheet.",
  basic: "Structured proposal planning and literature-search worksheet.",
  complete: "Research-plan review checklist and revision worksheet.",
};

const PACKAGE_DEFAULTS = [
  { key: "demo", name: "Demo", description: COMPUTER_SCIENCE_PACKAGES.demo.description, priceUsd: 0, active: false },
  { key: "basic", name: "Basic", description: COMPUTER_SCIENCE_PACKAGES.basic.description, priceUsd: 0, active: false },
  { key: "complete", name: "Final", description: COMPUTER_SCIENCE_PACKAGES.complete.description, priceUsd: 0, active: false },
];

function applyPricingMigration(catalog) {
  const migrationVersion = catalog.pricingMigrationVersion || 0;
  if (migrationVersion >= PRICING_MIGRATION_VERSION) return false;

  for (const subject of catalog.subjects) {
    for (const item of subject.packages) {
      if (migrationVersion < 1 && item.key === "complete" && item.name === "Complete") item.name = "Final";
      if (subject.name === "Computer Science & IT") {
        const defaults = COMPUTER_SCIENCE_PACKAGES[item.key];
        if (defaults) {
          item.name = defaults.name;
          if (migrationVersion < 1) {
            item.description = defaults.description;
            item.priceUsd = defaults.priceUsd;
            item.active = true;
          } else if (item.description === PREVIOUS_COMPUTER_SCIENCE_DESCRIPTIONS[item.key]) {
            item.description = defaults.description;
          }
        }
      }
    }
  }
  catalog.pricingMigrationVersion = PRICING_MIGRATION_VERSION;
  return true;
}

async function getSubjectPricing() {
  if (cachedCatalog && Date.now() - cachedAt < PRICING_CACHE_TTL_MS) {
    return cachedCatalog;
  }

  const defaultSubjects = Object.keys(SUBJECTS).map((name) => ({
    name,
    description: "",
    packages: PACKAGE_DEFAULTS,
  }));
  const catalog = await SubjectPricing.findOneAndUpdate(
    { key: "main" },
    { $setOnInsert: { subjects: defaultSubjects } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  if (applyPricingMigration(catalog)) await catalog.save();
  cachedCatalog = catalog;
  cachedAt = Date.now();
  return catalog;
}

function invalidateSubjectPricingCache() {
  cachedCatalog = undefined;
  cachedAt = 0;
}

module.exports = {
  PACKAGE_DEFAULTS,
  applyPricingMigration,
  getSubjectPricing,
  invalidateSubjectPricingCache,
};
