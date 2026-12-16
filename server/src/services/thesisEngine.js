const crypto = require("crypto");
const { GoogleGenAI } = require("@google/genai");
const { Document, Packer, Paragraph, HeadingLevel, TextRun, Table, TableRow, TableCell, WidthType } = require("docx");
const PDFDocument = require("pdfkit");
const XLSX = require("xlsx");
const ThesisProject = require("../models/ThesisProject");
const { uploadPrivateBuffer, getPrivateDownloadUrl, removePrivateFile } = require("./privateFiles");

const running = new Set();

function cleanText(value) {
  return String(value || "").replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
}

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || /^(?:replace-me|replace_me|your-api-key)$/i.test(apiKey)) {
    const error = new Error("GEMINI_API_KEY is not configured.");
    error.status = 503;
    throw error;
  }
  return new GoogleGenAI({ apiKey });
}

function getModel() {
  return (process.env.GEMINI_MODEL || process.env.GEMINI_GUIDE_MODEL || "gemini-2.5-flash").trim();
}

function getMaxRetries() {
  const value = Number(process.env.GEMINI_MAX_RETRIES || "3");
  return Number.isInteger(value) && value >= 1 ? value : 3;
}

async function generateGemini(system, prompt, stage, options = {}) {
  const ai = getGeminiClient();
  const model = getModel();
  let lastError;
  for (let attempt = 1; attempt <= getMaxRetries(); attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: system,
          temperature: options.temperature ?? 0.2,
          maxOutputTokens: options.maxOutputTokens ?? 8000,
          responseMimeType: options.responseMimeType,
        },
      });
      const text = typeof response.text === "string"
        ? response.text
        : typeof response.text === "function"
          ? response.text()
          : "";
      if (!text?.trim()) throw new Error("Gemini returned an empty response");
      const usage = response.usageMetadata || {};
      return {
        text: text.trim(),
        usage: {
          model,
          stage,
          inputTokens: Number(usage.promptTokenCount || 0),
          outputTokens: Number(usage.candidatesTokenCount || 0),
          estimatedCostUsd: 0,
          createdAt: new Date(),
        },
      };
    } catch (error) {
      lastError = error;
      if (attempt < getMaxRetries()) {
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
      }
    }
  }
  throw lastError;
}

async function fetchJson(url, timeout = 12000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) return null;
  return response.json().catch(() => null);
}

async function collectSources(topic) {
  const query = encodeURIComponent(topic);
  const [openAlex, crossref, semantic] = await Promise.all([
    fetchJson(`https://api.openalex.org/works?search=${query}&per-page=8&select=title,publication_year,authorships,doi,primary_location`),
    fetchJson(`https://api.crossref.org/works?query=${query}&rows=8`),
    fetchJson(`https://api.semanticscholar.org/graph/v1/paper/search?query=${query}&limit=8&fields=title,year,authors,externalIds,url,venue`),
  ]);
  const sources = [];
  for (const work of openAlex?.results || []) {
    sources.push({
      title: work.title,
      authors: (work.authorships || []).map((item) => item.author?.display_name).filter(Boolean),
      year: work.publication_year || null,
      doi: work.doi?.replace("https://doi.org/", "") || "",
      url: work.doi || work.primary_location?.landing_page_url || "",
      provider: "OpenAlex",
      verified: Boolean(work.title),
    });
  }
  for (const item of crossref?.message?.items || []) {
    sources.push({
      title: (item.title || [])[0] || "",
      authors: (item.author || []).map((author) => [author.given, author.family].filter(Boolean).join(" ")).filter(Boolean),
      year: item.published?.["date-parts"]?.[0]?.[0] || null,
      doi: item.DOI || "",
      url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : ""),
      venue: (item["container-title"] || [])[0] || "",
      provider: "Crossref",
      verified: Boolean(item.DOI && item.title),
    });
  }
  for (const paper of semantic?.data || []) {
    sources.push({
      title: paper.title || "",
      authors: (paper.authors || []).map((author) => author.name).filter(Boolean),
      year: paper.year || null,
      doi: paper.externalIds?.DOI || "",
      url: paper.url || (paper.externalIds?.DOI ? `https://doi.org/${paper.externalIds.DOI}` : ""),
      venue: paper.venue || "",
      provider: "Semantic Scholar",
      verified: Boolean(paper.title),
    });
  }
  const unique = new Map();
  for (const source of sources) {
    if (!source.title) continue;
    const key = (source.doi || source.url || source.title).trim().toLowerCase();
    if (!unique.has(key)) unique.set(key, source);
  }
  return [...unique.values()].slice(0, 24);
}

function chapterTemplate(researchType) {
  const standard = [
    { key: "introduction", title: "Chapter 1 - Introduction", pages: 12 },
    { key: "literature", title: "Chapter 2 - Literature Review", pages: 25 },
    { key: "methodology", title: "Chapter 3 - Research Methodology", pages: 15 },
    { key: "analysis", title: "Chapter 4 - Data Analysis and Results", pages: 20 },
    { key: "discussion", title: "Chapter 5 - Discussion", pages: 18 },
    { key: "conclusion", title: "Chapter 6 - Conclusion and Recommendations", pages: 10 },
  ];
  if (researchType === "Literature-based") {
    return [
      { key: "introduction", title: "Chapter 1 - Introduction", pages: 12 },
      { key: "literature", title: "Chapter 2 - Literature Review and Synthesis", pages: 35 },
      { key: "methodology", title: "Chapter 3 - Research and Synthesis Methodology", pages: 12 },
      { key: "analysis", title: "Chapter 4 - Critical Analysis", pages: 21 },
      { key: "discussion", title: "Chapter 5 - Discussion", pages: 12 },
      { key: "conclusion", title: "Chapter 6 - Conclusion and Recommendations", pages: 8 },
    ];
  }
  return standard;
}

async function updateProgress(project, fields) {
  project.set(fields);
  await project.save();
  return project;
}

async function generateOutline(project, sources) {
  const template = chapterTemplate(project.researchType);
  const system = "You are an academic thesis planning assistant. Create an ethical research outline only. Never fabricate evidence, results, references, or citations. Output valid JSON.";
  const prompt = `Create a thesis outline JSON object.
Project: ${JSON.stringify({
    title: project.title || project.topic,
    topic: project.topic,
    subject: project.subject,
    degree: project.degree,
    academicField: project.academicField,
    university: project.university,
    country: project.country,
    language: project.language,
    targetPages: project.targetPages,
    citationStyle: project.citationStyle,
    researchType: project.researchType,
    objectives: project.objectives,
    questions: project.questions,
    hypothesis: project.hypothesis,
    instructions: project.instructions,
  })}
Verified and candidate sources: ${JSON.stringify(sources.map((source) => ({ title: source.title, authors: source.authors, year: source.year, doi: source.doi, url: source.url })))}
Template: ${JSON.stringify(template)}
Return {"chapters":[{"key":"","title":"","targetPages":0,"outline":"","subheadings":[],"objectives":[],"sources":[]}],"preliminary":["Title Page","Declaration","Acknowledgement","Abstract","Table of Contents","List of Tables","List of Figures"],"appendices":["Research instrument","Data availability statement"]}`;
  const result = await generateGemini(system, prompt, "outline", { responseMimeType: "application/json", maxOutputTokens: 12000 });
  const parsed = JSON.parse(cleanText(result.text));
  if (!Array.isArray(parsed.chapters) || parsed.chapters.length < 3) throw new Error("Gemini returned an invalid thesis outline");
  return { result, outline: parsed };
}

function wordCount(text) {
  return (String(text || "").match(/\S+/g) || []).length;
}

async function generateChapter(project, chapter, sources) {
  const targetWords = Math.max(600, Math.round(chapter.targetPages * 250));
  const sourceContext = sources
    .filter((source) => source.title)
    .slice(0, 12)
    .map((source) => `${source.title} | ${source.authors.join(", ")} | ${source.year || "n.d."} | ${source.doi || source.url || "No DOI"}`)
    .join("\n");
  const previousSummaries = project.chapters
    .filter((item) => item.status === "completed" && item.content)
    .map((item) => `${item.title}: ${item.content.slice(0, 1600)}`)
    .join("\n\n");
  const system = `You are an academic writing coach generating an AI-assisted research draft for human review. Never present invented findings as real. Use only supplied sources and clearly mark unsupported or missing evidence. Citation style: ${project.citationStyle}. Language: ${project.language}. Do not write a fraudulent submit-ready thesis.`;
  const prompt = `Generate a complete, detailed draft section for:
Chapter: ${chapter.title}
Chapter outline: ${chapter.outline || ""}
Subheadings: ${(chapter.subheadings || []).join(", ")}
Target: approximately ${targetWords} words
Research type: ${project.researchType}
Dataset status: ${project.dataset?.analysis ? "An uploaded dataset is available and must be accurately described." : "No real dataset supplied; present a proposed framework only."}
Dataset analysis: ${JSON.stringify(project.dataset?.analysis || null)}
Thesis context:
Title/topic: ${project.title || project.topic}
University: ${project.university}
Degree: ${project.degree}
Objectives: ${project.objectives.join("; ") || "To be proposed"}
Questions: ${project.questions.join("; ") || "To be proposed"}
Hypothesis: ${project.hypothesis || "Not applicable"}
Verified or candidate sources:
${sourceContext || "No verified sources supplied"}
Previously generated summaries:
${previousSummaries}
Instructions:
- Maintain academic tone and logical continuity.
- Divide the chapter with Markdown headings.
- Include in-text citations only where supported by the source list.
- Do not invent authors, papers, statistics, interviews, survey responses, or results.
- If evidence is missing, write an explicit "Evidence required" or "Data required" statement.
- End with a concise chapter synthesis.
Do not include a preface, sign-off, or duplicate the entire chapter outline.`;
  const result = await generateGemini(system, prompt, `chapter:${chapter.key}`, { maxOutputTokens: 12000 });
  return { content: result.text, usage: result.usage };
}

async function citationCheck(project) {
  const system = "You are a citation QA assistant. Return valid JSON only.";
  const prompt = `Review this thesis for citation and source consistency.
Citation style: ${project.citationStyle}
Sources: ${JSON.stringify(project.sources)}
Chapter snippets: ${JSON.stringify(project.chapters.map((chapter) => ({ title: chapter.title, text: chapter.content.slice(0, 6000) })))}
Return {"issues":[],"missingReferences":[],"duplicateReferences":[],"unsupportedStatements":[],"summary":""}`;
  try {
    const result = await generateGemini(system, prompt, "citation-check", { responseMimeType: "application/json", maxOutputTokens: 6000 });
    return { result, report: JSON.parse(cleanText(result.text)) };
  } catch (error) {
    return { report: { issues: ["Automatic citation review could not be completed"], missingReferences: [], duplicateReferences: [], unsupportedStatements: [], summary: error.message } };
  }
}

async function qualityCheck(project) {
  const system = "You are an academic quality-review assistant. Identify concrete problems without rewriting the full thesis. Return valid JSON.";
  const prompt = `Review this thesis draft and return JSON.
Project: ${project.topic}
Chapter headings and word counts: ${JSON.stringify(project.chapters.map((chapter) => ({ title: chapter.title, wordCount: chapter.wordCount })))}
Check missing sections, repetition, unsupported claims, contradictions, tone, and logical flow.
Return {"issues":[],"targetedRevisions":[],"summary":""}`;
  try {
    const result = await generateGemini(system, prompt, "quality-check", { responseMimeType: "application/json", maxOutputTokens: 6000 });
    return { result, report: JSON.parse(cleanText(result.text)) };
  } catch (error) {
    return { report: { issues: ["Automatic quality review could not be completed"], targetedRevisions: [], summary: error.message } };
  }
}

function paragraphLines(text) {
  return String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

async function createDocx(project) {
  const children = [
    new Paragraph({ text: project.title || project.topic, heading: HeadingLevel.TITLE, alignment: "center" }),
    new Paragraph({ text: project.university || "University name", alignment: "center" }),
    new Paragraph({ text: project.degree || "Degree", alignment: "center" }),
    new Paragraph({ text: `Student: ${project.studentName || "Student name"}`, alignment: "center" }),
    new Paragraph({ text: "AI-assisted academic research draft", alignment: "center" }),
  ];
  if (project.outline?.preliminary) {
    children.push(new Paragraph({ text: "Table of Contents", heading: HeadingLevel.HEADING_1 }));
    for (const chapter of project.chapters) children.push(new Paragraph({ text: chapter.title }));
  }
  for (const chapter of project.chapters) {
    children.push(new Paragraph({ text: chapter.title, heading: HeadingLevel.HEADING_1 }));
    for (const line of paragraphLines(chapter.content)) {
      if (/^#{1,6}\s/.test(line)) {
        const headingText = line.replace(/^#{1,6}\s*/, "");
        children.push(new Paragraph({ text: headingText, heading: HeadingLevel.HEADING_2 }));
      } else {
        children.push(new Paragraph({ text: line }));
      }
    }
  }
  children.push(new Paragraph({ text: "References", heading: HeadingLevel.HEADING_1 }));
  for (const source of project.sources) {
    const citation = [source.authors.join(", "), source.year, source.title, source.doi || source.url].filter(Boolean).join(". ");
    children.push(new Paragraph({ text: citation }));
  }
  children.push(new Paragraph({ text: "Academic Integrity Notice", heading: HeadingLevel.HEADING_1 }));
  children.push(new Paragraph({ text: "This is an AI-assisted draft requiring human review, source verification, and compliance with the institution's academic-integrity and AI-use policies." }));
  const doc = new Document({
    creator: "ScholarEdge",
    title: project.title || project.topic,
    sections: [{
      properties: {},
      headers: { default: { children: [new Paragraph({ text: project.title || project.topic })] } },
      footers: { default: { children: [new Paragraph({ text: "ScholarEdge AI-assisted draft" })] } },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}

async function createPdf(project) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 54, info: { Title: project.title || project.topic, Author: project.studentName || "Student" } });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.font("Helvetica");
    doc.fontSize(20).text(project.title || project.topic, { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(project.university || "University name", { align: "center" });
    doc.text(project.degree || "Degree", { align: "center" });
    doc.moveDown(2);
    doc.text("AI-assisted academic research draft", { align: "center" });
    doc.addPage();
    for (const chapter of project.chapters) {
      doc.addPage();
      doc.font("Helvetica-Bold").fontSize(16).text(chapter.title);
      doc.moveDown();
      doc.font("Helvetica").fontSize(11);
      for (const line of paragraphLines(chapter.content)) doc.text(line, { align: "justify" }).moveDown(0.35);
    }
    doc.addPage();
    doc.font("Helvetica-Bold").fontSize(16).text("References");
    doc.moveDown();
    doc.font("Helvetica").fontSize(10);
    for (const source of project.sources) {
      doc.text([source.authors.join(", "), source.year, source.title, source.doi || source.url].filter(Boolean).join(". "));
      doc.moveDown(0.3);
    }
    doc.addPage();
    doc.font("Helvetica-Bold").fontSize(16).text("Academic Integrity Notice");
    doc.moveDown();
    doc.font("Helvetica").fontSize(11).text("This is an AI-assisted draft requiring human review, source verification, and compliance with the institution's academic-integrity and AI-use policies.");
    doc.end();
  });
}

async function saveGeneratedDocuments(project) {
  const docxBuffer = await createDocx(project);
  const pdfBuffer = await createPdf(project);
  const baseName = String(project.title || project.topic).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "thesis";
  const folder = `scholaredge/theses/${project._id}`;
  const [docx, pdf] = await Promise.all([
    uploadPrivateBuffer(docxBuffer, `${baseName}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", folder),
    uploadPrivateBuffer(pdfBuffer, `${baseName}.pdf`, "application/pdf", folder),
  ]);
  project.documents = { docx, pdf };
}

async function processThesisProject(projectId) {
  if (running.has(String(projectId))) return;
  running.add(String(projectId));
  let project;
  try {
    project = await ThesisProject.findById(projectId);
    if (!project || ["completed", "cancelled"].includes(project.status)) return;
    project.status = "generating";
    project.error = "";
    project.startedAt = project.startedAt || new Date();
    await project.save();

    if (!project.sources.length) {
      await updateProgress(project, { stage: "research", progress: 8, currentChapter: "" });
      project.sources = await collectSources(`${project.topic} ${project.subject}`);
      await project.save();
    }

    if (!project.outline) {
      await updateProgress(project, { stage: "outline", progress: 18, currentChapter: "" });
      const outlined = await generateOutline(project, project.sources);
      project.usage.push(outlined.result.usage);
      project.outline = outlined.outline;
      const chapters = outlined.outline.chapters.map((item, index) => ({
        key: item.key || `chapter-${index + 1}`,
        title: item.title,
        outline: item.outline || "",
        targetPages: Number(item.targetPages || 10),
        status: project.chapters[index]?.status === "completed" ? "completed" : "pending",
        content: project.chapters[index]?.content || "",
        wordCount: project.chapters[index]?.wordCount || 0,
        updatedAt: project.chapters[index]?.updatedAt,
      }));
      project.chapters = chapters;
      await project.save();
    }

    await updateProgress(project, { stage: "chapters", progress: 25, currentChapter: "" });
    for (let index = 0; index < project.chapters.length; index += 1) {
      if (project.cancellationRequested) {
        project.status = "cancelled";
        project.stage = "cancelled";
        await project.save();
        return;
      }
      const chapter = project.chapters[index];
      if (chapter.status === "completed" && chapter.content) continue;
      chapter.status = "generating";
      chapter.error = "";
      project.currentChapter = chapter.title;
      project.progress = 25 + Math.round((index / project.chapters.length) * 55);
      await project.save();
      try {
        const generated = await generateChapter(project, chapter, project.sources);
        chapter.content = generated.content;
        chapter.wordCount = wordCount(generated.content);
        chapter.status = "completed";
        chapter.updatedAt = new Date();
        project.usage.push(generated.usage);
        project.generatedWordCount = project.chapters.reduce((sum, item) => sum + item.wordCount, 0);
        await project.save();
      } catch (error) {
        chapter.status = "failed";
        chapter.error = error.message;
        project.errorLogs.push({ stage: "chapter", chapter: chapter.title, error: error.message, at: new Date() });
        await project.save();
        throw error;
      }
    }

    await updateProgress(project, { stage: "citations", progress: 82, currentChapter: "" });
    const citation = await citationCheck(project);
    if (citation.result) project.usage.push(citation.result.usage);
    project.outline.citationReport = citation.report;
    await project.save();

    await updateProgress(project, { stage: "quality", progress: 90, currentChapter: "" });
    const quality = await qualityCheck(project);
    if (quality.result) project.usage.push(quality.result.usage);
    project.outline.qualityReport = quality.report;
    await project.save();

    await updateProgress(project, { stage: "documents", progress: 96, currentChapter: "" });
    await saveGeneratedDocuments(project);

    project.status = "completed";
    project.stage = "completed";
    project.progress = 100;
    project.currentChapter = "";
    project.completedAt = new Date();
    project.generatedWordCount = project.chapters.reduce((sum, item) => sum + item.wordCount, 0);
    await project.save();
  } catch (error) {
    if (project) {
      project.status = "failed";
      project.stage = "failed";
      project.error = error.message;
      project.errorLogs.push({ stage: project.stage, error: error.message, at: new Date() });
      await project.save();
    }
  } finally {
    running.delete(String(projectId));
  }
}

function startThesisProject(projectId) {
  setImmediate(() => processThesisProject(projectId));
}

async function analyzeDatasetBuffer(buffer, filename) {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheets = workbook.SheetNames.slice(0, 5).map((name) => {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: null });
    const columns = rows.length ? Object.keys(rows[0]) : [];
    return { name, rowCount: rows.length, columns, sample: rows.slice(0, 5) };
  });
  return { filename, sheetCount: workbook.SheetNames.length, sheets };
}

async function getProjectDownload(project, format) {
  const file = project.documents?.[format];
  if (!file?.publicId) {
    const error = new Error(`${format.toUpperCase()} document is not ready`);
    error.status = 404;
    throw error;
  }
  return getPrivateDownloadUrl(file);
}

module.exports = {
  collectSources,
  analyzeDatasetBuffer,
  generateGemini,
  startThesisProject,
  processThesisProject,
  getProjectDownload,
};
