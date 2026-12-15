function getFileName(subject, extension) {
  const slug = String(subject || "thesis")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${slug || "thesis"}-demo-project-package.${extension}`;
}

function getPackageContent(subject) {
  return {
    title: `${subject} - Demo Thesis Project Package`,
    subtitle: "75-100 page thesis planning template",
    scope: [
      "Use this package to define your research topic, scope, methodology, evidence plan, and chapter work items.",
      "Replace every bracketed placeholder with your own verified information.",
      "This document is a planning package, not a submission-ready thesis and does not contain invented findings or references.",
    ],
    titleOptions: [
      `A Study of [Specific Problem] in [Context]`,
      `Evaluating [Proposed Approach] for [Target Users or Organization]`,
      `An Investigation of [Research Problem] Using [Selected Method]`,
    ],
    objectives: [
      "Define the research problem and its relevance to the selected context.",
      "Review verified scholarly sources related to the problem.",
      "Select and justify an appropriate research design and data collection method.",
      "Analyze your own collected evidence and report limitations honestly.",
      "Evaluate outcomes against the stated research questions.",
    ],
    questions: [
      "What is the stated research problem and why is it important?",
      "What verified literature explains the problem and existing approaches?",
      "Which method can collect reliable evidence for this context?",
      "What do the collected results show, and what are their limitations?",
    ],
    methodology: [
      "Research approach: [Qualitative / Quantitative / Mixed methods]",
      "Population or sample: [Define and justify]",
      "Data source: [Survey / Interview / Experiment / Existing dataset]",
      "Data collection: [Instrument, procedure, and ethics approval]",
      "Analysis: [Method and tools]",
      "Validity and reliability: [Checks and limitations]",
    ],
    chapters: [
      ["Introduction", 8, "Problem, context, objectives, questions, scope, and significance"],
      ["Literature Review", 22, "Verified sources, themes, gaps, and conceptual framework"],
      ["Research Methodology", 14, "Design, participants, instruments, procedure, ethics, and analysis"],
      ["Implementation or Data Collection", 18, "Your actual work, artifacts, and evidence"],
      ["Results and Discussion", 20, "Your own results, interpretation, limitations, and implications"],
      ["Conclusion and Recommendations", 10, "Answers, contributions, limitations, and future work"],
      ["References and Appendices", 8, "Verified citations and supporting materials"],
    ],
    evidence: [
      "All sources have been verified and include complete citation details.",
      "Data and figures come from your own approved study.",
      "No result, participant response, or source is fabricated.",
      "Ethics, consent, privacy, and data-retention requirements are documented.",
      "Every limitation and unsupported claim is marked for review.",
    ],
    qualityGates: [
      "Topic and scope are approved by your supervisor.",
      "Research questions align with objectives and methodology.",
      "Source inventory is complete and current.",
      "Methods and instruments are suitable for the research questions.",
      "Results are traceable to the collected evidence.",
      "Final document follows your university's formatting and integrity rules.",
    ],
  };
}

function sectionHeading(text) {
  return { text, style: "heading", pageBreak: false };
}

async function downloadPdf(subject) {
  const pdfMakeModule = await import("pdfmake/build/pdfmake.js");
  const pdfFontsModule = await import("pdfmake/build/vfs_fonts.js");
  const pdfMake = pdfMakeModule.default || pdfMakeModule;
  const pdfFonts = pdfFontsModule.default || pdfFontsModule;
  pdfMake.vfs = pdfFonts.pdfMake?.vfs || pdfFonts.vfs || pdfFonts;

  const content = getPackageContent(subject);
  pdfMake.createPdf({
    content: [
      { text: content.title, style: "title" },
      { text: content.subtitle, style: "subtitle" },
      sectionHeading("Package scope"),
      ...content.scope.map((text) => ({ text, margin: [0, 0, 0, 5] })),
      sectionHeading("Suggested title options"),
      ...content.titleOptions.map((text) => ({ text: `• ${text}`, margin: [0, 0, 0, 4] })),
      sectionHeading("Research objectives"),
      ...content.objectives.map((text) => ({ text: `• ${text}`, margin: [0, 0, 0, 4] })),
      sectionHeading("Research questions"),
      ...content.questions.map((text) => ({ text: `• ${text}`, margin: [0, 0, 0, 4] })),
      sectionHeading("Methodology worksheet"),
      ...content.methodology.map((text) => ({ text: `• ${text}`, margin: [0, 0, 0, 4] })),
      sectionHeading("75-100 page chapter allocation"),
      {
        table: {
          headerRows: 1,
          widths: ["*", 45, "*"],
          body: [
            [{ text: "Chapter", bold: true }, { text: "Pages", bold: true }, { text: "Work item", bold: true }],
            ...content.chapters.map(([name, pages, work]) => [name, String(pages), work]),
            [{ text: "Total", bold: true }, { text: "100", bold: true }, ""],
          ],
        },
        layout: "lightHorizontalLines",
        margin: [0, 0, 0, 14],
      },
      sectionHeading("Evidence checklist"),
      ...content.evidence.map((text) => ({ text: `□ ${text}`, margin: [0, 0, 0, 4] })),
      sectionHeading("Quality gates"),
      ...content.qualityGates.map((text) => ({ text: `□ ${text}`, margin: [0, 0, 0, 4] })),
      {
        text: "Planning guidance only. Verify every fact and citation, and follow your university's academic-integrity and AI-use policy.",
        style: "note",
        margin: [0, 18, 0, 0],
      },
    ],
    styles: {
      title: { fontSize: 20, bold: true, margin: [0, 0, 0, 8] },
      subtitle: { fontSize: 11, color: "#566176", margin: [0, 0, 0, 18] },
      heading: { fontSize: 14, bold: true, margin: [0, 12, 0, 7] },
      note: { fontSize: 9, italics: true, color: "#566176" },
    },
    defaultStyle: { font: "Roboto", fontSize: 10 },
  }).download(getFileName(subject, "pdf"));
}

async function downloadWord(subject) {
  const {
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    TextRun,
  } = await import("docx");
  const content = getPackageContent(subject);
  const addBullets = (items) => items.map((text) => new Paragraph({
    text,
    bullet: { level: 0 },
  }));

  const document = new Document({
    sections: [{
      children: [
        new Paragraph({ text: content.title, heading: HeadingLevel.TITLE }),
        new Paragraph({ text: content.subtitle }),
        new Paragraph({ text: "Package scope", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.scope),
        new Paragraph({ text: "Suggested title options", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.titleOptions),
        new Paragraph({ text: "Research objectives", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.objectives),
        new Paragraph({ text: "Research questions", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.questions),
        new Paragraph({ text: "Methodology worksheet", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.methodology),
        new Paragraph({ text: "75-100 page chapter allocation", heading: HeadingLevel.HEADING_1 }),
        ...content.chapters.map(([name, pages, work]) => new Paragraph({
          children: [
            new TextRun({ text: `${name} (${pages} pages): `, bold: true }),
            new TextRun(work),
          ],
        })),
        new Paragraph({ children: [new TextRun({ text: "Total: ", bold: true }), new TextRun("100 pages")] }),
        new Paragraph({ text: "Evidence checklist", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.evidence.map((text) => `□ ${text}`)),
        new Paragraph({ text: "Quality gates", heading: HeadingLevel.HEADING_1 }),
        ...addBullets(content.qualityGates.map((text) => `□ ${text}`)),
        new Paragraph({
          text: "Planning guidance only. Verify every fact and citation, and follow your university's academic-integrity and AI-use policy.",
          spacing: { before: 240 },
        }),
      ],
    }],
  });

  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = getFileName(subject, "docx");
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { downloadPdf, downloadWord, getPackageContent };
