// ===== EDIT THESE =====
export const EMAIL = "hello@yourdomain.com";
export const WA = "910000000000"; // country code + number
export const RATES = { INR: [83, "₹"] }; // Cashfree checkout accepts INR only.
// name, USD rate per unit, unit, min, max, step, default, includes
export const SV = [
  ["Research Proposal Development", 40, "words", 1000, 6000, 500, 2500, "Topic framing, aims, methodology outline"],
  ["Literature Review Support", 32, "words", 2000, 15000, 1000, 5000, "Source mapping, gap analysis, references"],
  ["Manuscript Editing & Journal Formatting", 14, "words", 3000, 25000, 1000, 8000, "Language edit, structure, journal template"],
  ["Thesis Chapter Review & Coaching", 22, "words", 3000, 20000, 1000, 8000, "Detailed feedback and restructuring"],
  ["Statistical Analysis (SPSS / R / Python)", 90, "analyses", 1, 15, 1, 3, "Tests, tables, charts, interpretation"],
  ["Viva & Presentation Coaching", 70, "sessions / slides", 1, 20, 1, 5, "Slides, mock Q&A, feedback"],
  ["Reference / Model Draft", 38, "words", 1000, 10000, 500, 3000, "Sample draft for learning and guidance"],
];
export const LV = [["Master's", 1], ["PhD", 1.3], ["Postdoc", 1.5]];
export const DL = [["14+ days", 1], ["7 days", 1.25], ["3 days", 1.6], ["24 hours", 2.2]];
export const EX = [
  ["Originality & AI-content report", 20],
  ["Citation formatting (APA/Harvard/IEEE)", 30],
  ["2 extra revision rounds", 25],
  ["1-hour video consultation", 45],
  ["Priority support", 30],
];
export const SB = {
  "Computer Science & IT": ["💻", "AI/ML, cybersecurity, data science", 1.2],
  "Engineering": ["⚙️", "Civil, mechanical, electrical, chemical", 1.2],
  "Management & Business": ["📊", "Marketing, HR, finance, operations", 1],
  "Commerce & Economics": ["💹", "Accounting, econometrics, development", 1],
  "Natural Sciences": ["🔬", "Physics, chemistry, biology, environment", 1.1],
  "Medical & Pharma": ["🩺", "Clinical research, pharmacology, nursing", 1.25],
  "Law": ["⚖️", "Constitutional, IP, corporate, international", 1.2],
  "Education": ["🍎", "Curriculum, pedagogy, psychology", 1],
  "Social Sciences": ["🌍", "Sociology, politics, psychology, geography", 1],
  "Humanities": ["🏛️", "English, history, philosophy, linguistics", 1],
};
export const FAQS = [
  ["Which payment methods and currencies do you accept?", "Payments are processed securely through Cashfree in INR. Available payment methods depend on your location."],
  ["Is my information confidential?", "Yes. Your files and personal details are never shared with third parties."],
  ["What if I need changes?", "Every order includes revision rounds, and add-ons give you more if needed."],
  ["How should I use the delivered work?", "Our work is guidance and reference material to support your own research. Please follow your institution's academic integrity policy."],
];
export function fx(v, cur) {
  const r = RATES[cur], d = cur === "INR" ? 0 : 2;
  return r[1] + (v * r[0]).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
}
