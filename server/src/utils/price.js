const { SERVICES, LEVELS, TURNAROUND, ADDONS, SUBJECTS, CURRENCIES } = require("../config/pricing");
const { getSubjectPricing } = require("./subjectPricing");

// Price is ALWAYS computed on the server, never trusted from the browser.
async function calculate({ service, subject, packageId, level, amount, turnaround, addons = [], currency }) {
  if (packageId) {
    const catalog = await getSubjectPricing();
    const selectedSubject = catalog.subjects.find((item) => item.name === subject);
    const selectedPackage = selectedSubject?.packages.find((item) => item.key === packageId);
    if (!selectedPackage || !selectedPackage.active) {
      const error = new Error("This package is not currently available");
      error.status = 400;
      throw error;
    }
    const raw = selectedPackage.priceUsd * CURRENCIES[currency];
    const total = currency === "INR" ? Math.round(raw) : Math.round(raw * 100) / 100;
    return {
      units: 1,
      usd: selectedPackage.priceUsd,
      total,
      amountMinor: Math.round(total * 100),
      packageName: selectedPackage.name,
    };
  }

  const s = SERVICES[service];
  if (!s || !SUBJECTS[subject]) {
    const error = new Error("Choose a valid service and subject");
    error.status = 400;
    throw error;
  }
  const units = Math.min(Math.max(amount, s.min), s.max);
  const qty = s.unit === "words" ? units / 1000 : units;
  const addonsUsd = [...new Set(addons)].reduce((a, n) => a + ADDONS[n], 0);
  const usd = s.rate * qty * LEVELS[level] * SUBJECTS[subject] * TURNAROUND[turnaround] + addonsUsd;
  const raw = usd * CURRENCIES[currency];
  const total = currency === "INR" ? Math.round(raw) : Math.round(raw * 100) / 100;
  return { units, usd: Math.round(usd * 100) / 100, total, amountMinor: Math.round(total * 100) };
}
module.exports = { calculate };
