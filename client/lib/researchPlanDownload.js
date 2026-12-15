function getFileName(topic, extension) {
  const slug = String(topic || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${slug || "research"}-outline.${extension}`;
}

function getSections(plan) {
  return Array.isArray(plan.sections) ? plan.sections : [];
}

async function downloadPdf(plan) {
  const pdfMakeModule = await import("pdfmake/build/pdfmake.js");
  const pdfFontsModule = await import("pdfmake/build/vfs_fonts.js");
  const pdfMake = pdfMakeModule.default || pdfMakeModule;
  const pdfFonts = pdfFontsModule.default || pdfFontsModule;
  pdfMake.vfs = pdfFonts.pdfMake?.vfs || pdfFonts.vfs || pdfFonts;

  const sections = getSections(plan);
  pdfMake.createPdf({
    content: [
      { text: "Research Outline", style: "title" },
      { text: `Topic: ${plan.topic}` },
      { text: `Target length: ${plan.targetPages} pages`, margin: [0, 0, 0, 16] },
      { text: "Page allocation", style: "heading" },
      {
        table: {
          headerRows: 1,
          widths: ["*", 70],
          body: [
            [{ text: "Section", bold: true }, { text: "Pages", bold: true }],
            ...sections.map((section) => [section.label, String(section.pages)]),
            [{ text: "Total", bold: true }, { text: String(plan.targetPages), bold: true }],
          ],
        },
        layout: "lightHorizontalLines",
        margin: [0, 0, 0, 18],
      },
      { text: "Research guidance", style: "heading" },
      { text: plan.output || "" },
      {
        text: "Planning guidance only; this is not a submission-ready thesis.",
        style: "note",
        margin: [0, 18, 0, 0],
      },
    ],
    styles: {
      title: { fontSize: 20, bold: true, margin: [0, 0, 0, 14] },
      heading: { fontSize: 14, bold: true, margin: [0, 0, 0, 8] },
      note: { fontSize: 9, italics: true, color: "#566176" },
    },
    defaultStyle: { font: "Roboto", fontSize: 10 },
  }).download(getFileName(plan.topic, "pdf"));
}

async function downloadWord(plan) {
  const {
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    TextRun,
  } = await import("docx");
  const sections = getSections(plan);
  const document = new Document({
    sections: [{
      children: [
        new Paragraph({ text: "Research Outline", heading: HeadingLevel.TITLE }),
        new Paragraph({ children: [new TextRun({ text: "Topic: ", bold: true }), new TextRun(plan.topic || "")] }),
        new Paragraph({ children: [new TextRun({ text: "Target length: ", bold: true }), new TextRun(`${plan.targetPages} pages`)] }),
        new Paragraph({ text: "Page allocation", heading: HeadingLevel.HEADING_1 }),
        ...sections.map((section) => new Paragraph({
          children: [
            new TextRun({ text: `${section.label}: `, bold: true }),
            new TextRun(`${section.pages} pages`),
          ],
        })),
        new Paragraph({
          children: [
            new TextRun({ text: "Total: ", bold: true }),
            new TextRun(`${plan.targetPages} pages`),
          ],
        }),
        new Paragraph({ text: "Research guidance", heading: HeadingLevel.HEADING_1 }),
        ...String(plan.output || "").split(/\r?\n/).map((line) => new Paragraph({ text: line || " " })),
        new Paragraph({
          text: "Planning guidance only; this is not a submission-ready thesis.",
          spacing: { before: 240 },
        }),
      ],
    }],
  });
  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = getFileName(plan.topic, "docx");
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { downloadPdf, downloadWord };
