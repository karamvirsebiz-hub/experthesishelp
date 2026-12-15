const Anthropic = require("@anthropic-ai/sdk");
const { z } = require("zod");

const guideSchema = z.object({
  chapters: z.array(z.object({
    title: z.string().trim().min(2).max(160),
    topics: z.array(z.object({
      name: z.string().trim().min(2).max(180),
      brief: z.string().trim().min(1).max(900).refine((value) => {
        const words = value.split(/\s+/).filter(Boolean).length;
        return words >= 60 && words <= 80;
      }, "Each topic brief must contain 60-80 words."),
      keywords: z.array(z.string().trim().min(2).max(100)).min(2).max(3),
      write_yourself: z.string().trim().min(10).max(300).refine(
        (value) => !/[.!?]\s*\S/.test(value),
        "write_yourself must be one sentence."
      ),
    })).min(1).max(8),
  })).min(1).max(12),
}).strict();

const SYSTEM_PROMPT =
  "You are a research mentor. Never write any thesis chapter, paragraph, abstract, or submit-ready text. " +
  "For every topic, give a brief of 60-80 words explaining what it is, why it matters, and which questions the student should answer. " +
  "Give 2-3 search keywords per topic and one sentence in write_yourself explaining what the student must write in their own words. " +
  "Never invent papers, authors, statistics, or references. Return valid JSON only with this exact shape: " +
  '{"chapters":[{"title":"","topics":[{"name":"","brief":"","keywords":["",""],"write_yourself":""}]}]}';

function stripCodeFences(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function parseGuide(text) {
  return guideSchema.parse(JSON.parse(stripCodeFences(text)));
}

function getAnthropicClient() {
  const apiKey = (process.env.ANTHROPIC_API_KEY || "").trim();
  if (!apiKey || /^(?:replace-me|replace_me|your-api-key)$/i.test(apiKey)) {
    const error = new Error("ANTHROPIC_API_KEY is not configured.");
    error.status = 503;
    throw error;
  }
  return new Anthropic({ apiKey });
}

async function generateWithGemini(topic, degree, pages) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || /^(?:replace-me|replace_me|your-api-key)$/i.test(apiKey)) {
    const error = new Error("GEMINI_API_KEY is not configured.");
    error.status = 503;
    throw error;
  }

  const model = (process.env.GEMINI_GUIDE_MODEL || "gemini-3.5-flash").trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt =
    `Create a research guide for this student project.\n` +
    `Degree: ${degree}\nTarget length: ${pages} pages\nTopic: ${topic}\n\n` +
    "Use 4-6 chapters and 2-4 topics per chapter. Write every brief as exactly 70 words, " +
    "which is within the required 60-80 word range. Count the words before returning JSON.";
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 8000,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(60000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = data?.error?.message || `Gemini returned ${response.status}`;
        const error = new Error(detail);
        error.status = response.status;
        throw error;
      }
      const text = data?.candidates?.[0]?.content?.parts
        ?.filter((part) => typeof part?.text === "string")
        .map((part) => part.text)
        .join("\n");
      if (!text) throw new Error("Gemini returned an empty guide response.");
      return parseGuide(text);
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw lastError;
}

async function generateWithAnthropic(topic, degree, pages) {
  const client = getAnthropicClient();
  const model = (process.env.ANTHROPIC_GUIDE_MODEL || "claude-sonnet-5-5").trim();
  const prompt =
    `Create a research guide for this student project.\n` +
    `Degree: ${degree}\nTarget length: ${pages} pages\nTopic: ${topic}\n\n` +
    "Use 4-6 chapters and 2-4 topics per chapter. Write every brief as exactly 70 words, " +
    "which is within the required 60-80 word range. Count the words before returning JSON.";

  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await client.messages.create({
        model,
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: prompt }],
      });
      const text = response.content
        .filter((item) => item.type === "text")
        .map((item) => item.text)
        .join("\n");
      return parseGuide(text);
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw lastError;
}

async function generateGuideJson(topic, degree, pages) {
  try {
    return await generateWithGemini(topic, degree, pages);
  } catch (geminiError) {
    console.warn(`Gemini guide generation failed; trying Anthropic: ${geminiError.message}`);
    return generateWithAnthropic(topic, degree, pages);
  }
}

async function searchSemanticScholar(keywords) {
  const query = keywords.join(" ").trim();
  if (!query) return [];
  const url = new URL("https://api.semanticscholar.org/graph/v1/paper/search");
  url.searchParams.set("query", query);
  url.searchParams.set("limit", "3");
  url.searchParams.set("fields", "title,year,authors,url");

  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  } catch (error) {
    console.warn("Semantic Scholar request failed:", error.message);
    return [];
  }
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    } catch {
      return [];
    }
  }
  if (!response.ok) {
    console.warn(`Semantic Scholar returned ${response.status}; papers skipped.`);
    return [];
  }

  const data = await response.json().catch(() => null);
  return (Array.isArray(data?.data) ? data.data : [])
    .filter((paper) => typeof paper?.title === "string" && paper.title.trim())
    .map((paper) => ({
      title: paper.title.trim(),
      year: Number.isInteger(paper.year) ? paper.year : null,
      authors: Array.isArray(paper.authors)
        ? paper.authors.map((author) => author?.name).filter(Boolean)
        : [],
      url: typeof paper.url === "string" ? paper.url : "",
    }));
}

async function generateResearchGuide({ topic, degree, pages }) {
  const guide = await generateGuideJson(topic, degree, pages);
  for (const chapter of guide.chapters) {
    for (const topicItem of chapter.topics) {
      topicItem.papers = await searchSemanticScholar(topicItem.keywords);
    }
  }
  return guide;
}

module.exports = {
  generateResearchGuide,
  parseGuide,
  searchSemanticScholar,
  stripCodeFences,
};
