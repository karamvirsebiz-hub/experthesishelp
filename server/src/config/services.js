const DEFAULT_SERVICES = [
  {
    title: "Thesis coaching",
    category: "coaching",
    description: "Topic selection, research-gap exploration, and synopsis planning through guided sessions.",
  },
  {
    title: "Editing and proofreading",
    category: "editing",
    description: "Language, clarity, and formatting feedback on the student's own draft.",
  },
  {
    title: "Literature review guidance",
    category: "coaching",
    description: "Search strategies, source evaluation, and organizing papers into a clear review.",
  },
  {
    title: "Citation and formatting",
    category: "editing",
    description: "Citation checks and formatting for APA, MLA, IEEE, Harvard, or university templates.",
  },
  {
    title: "Methodology and statistics guidance",
    category: "coaching",
    description: "Guidance on research methods and interpreting analysis in SPSS, R, or Python.",
  },
  {
    title: "Mock viva and draft feedback",
    category: "feedback",
    description: "Practice questions, presentation feedback, and constructive review of your own draft.",
  },
  {
    title: "Downloadable research templates",
    category: "templates",
    description: "Synopsis, proposal, and chapter-checklist templates for independent study.",
  },
].map((service) => ({
  ...service,
  packages: [
    { name: "Demo", description: "Introductory sample or short consultation.", price: 0, turnaround: "Set by admin" },
    { name: "Basic", description: "Focused support for one defined goal.", price: 0, turnaround: "Set by admin" },
    { name: "Final", description: "Extended coaching, editing, or feedback package.", price: 0, turnaround: "Set by admin" },
  ],
  isActive: false,
}));

module.exports = { DEFAULT_SERVICES };
