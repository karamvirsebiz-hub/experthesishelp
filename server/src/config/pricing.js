// Single source of truth for prices. Keep names identical to the frontend (lib/data.js).
const SERVICES = {
  "Research Proposal Development": { rate: 40, unit: "words", min: 1000, max: 6000 },
  "Literature Review Support": { rate: 32, unit: "words", min: 2000, max: 15000 },
  "Manuscript Editing & Journal Formatting": { rate: 14, unit: "words", min: 3000, max: 25000 },
  "Thesis Chapter Review & Coaching": { rate: 22, unit: "words", min: 3000, max: 20000 },
  "Statistical Analysis (SPSS / R / Python)": { rate: 90, unit: "analyses", min: 1, max: 15 },
  "Viva & Presentation Coaching": { rate: 70, unit: "sessions / slides", min: 1, max: 20 },
  "Reference / Model Draft": { rate: 38, unit: "words", min: 1000, max: 10000 },
};
const LEVELS = { "Master's": 1, PhD: 1.3, Postdoc: 1.5 };
const TURNAROUND = { "14+ days": 1, "7 days": 1.25, "3 days": 1.6, "24 hours": 2.2 };
const ADDONS = {
  "Originality & AI-content report": 20,
  "Citation formatting (APA/Harvard/IEEE)": 30,
  "2 extra revision rounds": 25,
  "1-hour video consultation": 45,
  "Priority support": 30,
};
const SUBJECTS = {
  "Computer Science & IT": 1.2, Engineering: 1.2, "Management & Business": 1,
  "Commerce & Economics": 1, "Natural Sciences": 1.1, "Medical & Pharma": 1.25,
  Law: 1.2, Education: 1, "Social Sciences": 1, Humanities: 1,
};
const CURRENCIES = { INR: 83 }; // Cashfree checkout accepts INR only.
module.exports = { SERVICES, LEVELS, TURNAROUND, ADDONS, SUBJECTS, CURRENCIES };
