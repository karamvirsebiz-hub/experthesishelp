"use client";

import { useEffect, useState } from "react";
import { createThesisProject, getAIUsage, runAIFeature } from "@/lib/api";
import ResearchPlanDownloads from "./ResearchPlanDownloads";

const features = [
  { id: "draft-feedback", name: "Draft feedback", placeholder: "Paste your own draft or a section for coaching feedback..." },
  { id: "research-planner", name: "Research planner", placeholder: "Enter your research topic..." },
  { id: "thesis-project", name: "Automated thesis project", placeholder: "Enter your research topic..." },
  { id: "citation-formatter", name: "Citation formatter", placeholder: "Paste one or more references..." },
];

export default function AIStudio({ hasApprovedPaidOrder }) {
  const [feature, setFeature] = useState("draft-feedback");
  const [style, setStyle] = useState("APA");
  const [targetPages, setTargetPages] = useState(100);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [academicField, setAcademicField] = useState("");
  const [country, setCountry] = useState("");
  const [degree, setDegree] = useState("");
  const [university, setUniversity] = useState("");
  const [language, setLanguage] = useState("English");
  const [citationStyle, setCitationStyle] = useState("APA");
  const [methodology, setMethodology] = useState("Not sure");
  const [studentNotes, setStudentNotes] = useState("");
  const [sources, setSources] = useState("");
  const [objectives, setObjectives] = useState("");
  const [questions, setQuestions] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [pagePlan, setPagePlan] = useState(null);
  const [provider, setProvider] = useState("");
  const [usage, setUsage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadUsage() {
    try {
      setUsage(await getAIUsage());
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    loadUsage();
  }, []);

  const selectedFeature = features.find((item) => item.id === feature);

  async function submit(event) {
    event.preventDefault();
    if ((feature === "research-planner" || feature === "thesis-project") && !hasApprovedPaidOrder) {
      setError("AI thesis planning unlocks after a paid order has been approved by an admin.");
      return;
    }
    setBusy(true);
    setError("");
    setOutput("");
    setPagePlan(null);
    try {
      if (feature === "thesis-project") {
        const result = await createThesisProject({
          title: title || input,
          topic: input,
          subject,
          degree,
          academicField,
          university,
          country,
          language,
          targetPages,
          citationStyle,
          researchType: methodology,
          objectives: objectives.split("\n").map((item) => item.trim()).filter(Boolean),
          questions: questions.split("\n").map((item) => item.trim()).filter(Boolean),
          hypothesis,
          instructions: `${studentNotes}\n\nSource inventory:\n${sources}`,
        });
        setOutput("Your complete thesis generation job was queued. Chapter content, progress, and final DOCX/PDF downloads will appear under Your thesis projects.");
        setProvider("Google Gemini");
        setPagePlan({
          totalPages: targetPages,
          sections: [],
        });
        return;
      }
      const payload = feature === "draft-feedback"
        ? { text: input }
        : feature === "research-planner"
          ? { topic: input, targetPages }
          : feature === "thesis-project"
            ? {
              topic: input,
              targetPages,
              degree,
              university,
              language,
              citationStyle,
              methodology,
              studentNotes,
              sources,
            }
            : { references: input, style };
      const result = await runAIFeature(feature, payload);
      setOutput(result.output);
      setPagePlan(result.pagePlan || null);
      setProvider(result.provider || "");
      await loadUsage();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-section ai-studio">
      <div className="dashboard-section-heading">
        <div>
          <p className="dashboard-eyebrow">Responsible AI</p>
          <h2>ScholarEdge AI studio</h2>
        </div>
        {usage && <span>{usage.remaining} of {usage.limit} requests left today</span>}
      </div>
      {error && <div className="dashboard-error" role="alert">{error}</div>}
      <form className="ai-studio-form" onSubmit={submit}>
        <label className="dashboard-field">
          AI tool
          <select value={feature} onChange={(event) => { setFeature(event.target.value); setOutput(""); setPagePlan(null); setError(""); }}>
            {features.map((item) => (
              <option key={item.id} value={item.id} disabled={["research-planner", "thesis-project"].includes(item.id) && !hasApprovedPaidOrder}>
              {item.name}{["research-planner", "thesis-project"].includes(item.id) && !hasApprovedPaidOrder ? " (locked)" : ""}
              </option>
            ))}
          </select>
        </label>
        {!hasApprovedPaidOrder && (
          <p className="dashboard-muted ai-studio-lock-notice">
            Thesis planning unlocks only after payment and admin approval of your order.
          </p>
        )}
        {(feature === "research-planner" || feature === "thesis-project") && (
          <label className="dashboard-field">
            Target thesis length
            <select value={targetPages} onChange={(event) => setTargetPages(Number(event.target.value))}>
              <option value={30}>30 pages</option>
              <option value={50}>50 pages</option>
              <option value={100}>100 pages (Demo plan)</option>
              <option value={200}>200 pages (Basic plan)</option>
              <option value={300}>300 pages (Final plan)</option>
            </select>
          </label>
        )}
        {feature === "thesis-project" && (
          <>
            <label className="dashboard-field">
              Proposed thesis title
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={300} placeholder="Optional; the research topic can be used as a working title." />
            </label>
            <label className="dashboard-field">
              Subject / department
              <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} />
            </label>
            <label className="dashboard-field">
              Academic field
              <input value={academicField} onChange={(event) => setAcademicField(event.target.value)} maxLength={200} />
            </label>
            <label className="dashboard-field">
              Country
              <input value={country} onChange={(event) => setCountry(event.target.value)} maxLength={100} />
            </label>
            <label className="dashboard-field">
              Degree / course
              <input value={degree} onChange={(event) => setDegree(event.target.value)} minLength={2} maxLength={200} required />
            </label>
            <label className="dashboard-field">
              University / institute
              <input value={university} onChange={(event) => setUniversity(event.target.value)} minLength={2} maxLength={200} required />
            </label>
            <label className="dashboard-field">
              Language
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option>English</option>
                <option>Hindi</option>
              </select>
            </label>
            <label className="dashboard-field">
              Research method
              <select value={methodology} onChange={(event) => setMethodology(event.target.value)}>
                <option>Not sure</option>
                <option>Qualitative</option>
                <option>Quantitative</option>
                <option>Mixed methods</option>
              </select>
            </label>
            <label className="dashboard-field">
              Citation style
              <select value={citationStyle} onChange={(event) => setCitationStyle(event.target.value)}>
                <option>APA</option>
                <option>MLA</option>
                <option>IEEE</option>
                <option>Harvard</option>
              </select>
            </label>
          </>
        )}
        {feature === "citation-formatter" && (
          <label className="dashboard-field">
            Citation style
            <select value={style} onChange={(event) => setStyle(event.target.value)}>
              <option>APA</option>
              <option>MLA</option>
              <option>IEEE</option>
              <option>Harvard</option>
            </select>
          </label>
        )}
        <label className="dashboard-field">
          {feature === "thesis-project" ? "Research topic" : "Your content"}
          <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder={selectedFeature.placeholder} required minLength={feature === "draft-feedback" ? 20 : 3} maxLength={12000} />
        </label>
        {feature === "thesis-project" && (
          <>
            <label className="dashboard-field">
              Student notes and data
              <textarea value={studentNotes} onChange={(event) => setStudentNotes(event.target.value)} placeholder="Paste your own notes, survey data, and completed work." required minLength={20} maxLength={12000} />
            </label>
            <label className="dashboard-field">
              Research objectives
              <textarea value={objectives} onChange={(event) => setObjectives(event.target.value)} placeholder="Enter one objective per line." maxLength={12000} />
            </label>
            <label className="dashboard-field">
              Research questions
              <textarea value={questions} onChange={(event) => setQuestions(event.target.value)} placeholder="Enter one research question per line." maxLength={12000} />
            </label>
            <label className="dashboard-field">
              Hypothesis, if applicable
              <textarea value={hypothesis} onChange={(event) => setHypothesis(event.target.value)} maxLength={3000} />
            </label>
            <label className="dashboard-field">
              Source inventory
              <textarea value={sources} onChange={(event) => setSources(event.target.value)} placeholder="Paste verified titles, DOI links, and source details. The system will mark missing verification." required minLength={3} maxLength={12000} />
            </label>
          </>
        )}
        <button className="btn ai-studio-submit" type="submit" disabled={busy}>
          {busy ? "Generating..." : "Generate guidance"}
        </button>
      </form>
      {output && (
        <article className="ai-studio-output">
          <h3>AI guidance</h3>
          {provider && <p className="dashboard-muted">Generated with {provider}</p>}
          {pagePlan && (
            <div className="thesis-page-plan">
              <h4>{pagePlan.totalPages}-page allocation</h4>
              <div className="thesis-page-plan-table-wrap">
                <table>
                  <thead><tr><th>Section</th><th>Pages</th></tr></thead>
                  <tbody>
                    {pagePlan.sections.map((section) => (
                      <tr key={section.key}><td>{section.label}</td><td>{section.pages}</td></tr>
                    ))}
                    <tr><th>Total</th><th>{pagePlan.totalPages}</th></tr>
                  </tbody>
                </table>
              </div>
              <p className="dashboard-muted">Planning template only; follow your university&apos;s thesis and page-count rules.</p>
              <ResearchPlanDownloads plan={{
                topic: input,
                targetPages: pagePlan.totalPages,
                output,
                sections: pagePlan.sections,
              }} />
            </div>
          )}
          <p>{output}</p>
        </article>
      )}
      <p className="dashboard-muted ai-studio-policy">
        ScholarEdge AI provides guidance and suggestions only. Gemini is the primary provider, with OpenAI or Anthropic fallback where configured; do not include sensitive information. It does not write a thesis, chapter, or assignment for submission.
      </p>
    </section>
  );
}
