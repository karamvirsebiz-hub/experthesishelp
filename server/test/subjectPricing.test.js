const test = require("node:test");
const assert = require("node:assert/strict");
const { PACKAGE_DEFAULTS, applyPricingMigration } = require("../src/utils/subjectPricing");

function makeCatalog(pricingMigrationVersion = 0) {
  return {
    pricingMigrationVersion,
    subjects: [
      {
        name: "Computer Science & IT",
        packages: PACKAGE_DEFAULTS.map((item) => ({ ...item, name: item.name === "Final" ? "Complete" : item.name })),
      },
      {
        name: "Engineering",
        packages: PACKAGE_DEFAULTS.map((item) => ({ ...item, name: item.name === "Final" ? "Complete" : item.name })),
      },
    ],
  };
}

test("migrates Computer Science & IT to published page-range thesis templates", () => {
  const catalog = makeCatalog();

  assert.equal(applyPricingMigration(catalog), true);
  assert.deepEqual(
    catalog.subjects[0].packages.map(({ name, priceUsd, active }) => ({ name, priceUsd, active })),
    [
      { name: "Demo", priceUsd: 5, active: true },
      { name: "Basic", priceUsd: 10, active: true },
      { name: "Final", priceUsd: 20, active: true },
    ]
  );
  assert.deepEqual(
    catalog.subjects[0].packages.map((item) => item.description),
    PACKAGE_DEFAULTS.map((item) => item.description)
  );
  assert.deepEqual(catalog.subjects[1].packages.map((item) => item.name), ["Demo", "Basic", "Final"]);
  assert.equal(catalog.pricingMigrationVersion, 2);
});

test("does not overwrite later admin pricing changes after migration", () => {
  const catalog = makeCatalog(2);
  catalog.subjects[0].packages[0].priceUsd = 7;

  assert.equal(applyPricingMigration(catalog), false);
  assert.equal(catalog.subjects[0].packages[0].priceUsd, 7);
});

test("updates legacy Computer Science descriptions without changing admin prices", () => {
  const catalog = makeCatalog(1);
  catalog.subjects[0].packages[0].priceUsd = 7;
  catalog.subjects[0].packages[0].active = false;
  catalog.subjects[0].packages[0].description = "Short topic and research-question planning worksheet.";
  catalog.subjects[0].packages[1].description = "Custom description set by an administrator.";

  assert.equal(applyPricingMigration(catalog), true);
  assert.equal(catalog.subjects[0].packages[0].description, PACKAGE_DEFAULTS[0].description);
  assert.equal(catalog.subjects[0].packages[0].priceUsd, 7);
  assert.equal(catalog.subjects[0].packages[0].active, false);
  assert.equal(catalog.subjects[0].packages[1].description, "Custom description set by an administrator.");
  assert.equal(catalog.pricingMigrationVersion, 2);
});
