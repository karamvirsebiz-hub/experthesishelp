"use client";

import { useEffect, useState } from "react";
import { getAIUsage, runAIFeature } from "@/lib/api";

const features = [
  { id: "draft-feedback", name: "Draft feedback", placeholder: "Paste your own draft or a section for coaching feedback..." },
  { id: "research-planner", name: "Research planner", placeholder: "Enter your research topic..." },
  { id: "citation-formatter", name: "Citation formatter", placeholder: "Paste one or more references..." },
];

export default function AIStudio({ hasApprovedPaidOrder }) {
  const [feature, setFeature] = useState("draft-feedback");
  const [style, setStyle] = useState("APA");
  const [targetPages, setTargetPages] = useState(100);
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
    if (feature === "research-planner" && !hasApprovedPaidOrder) {
      setError("The thesis planner unlocks after a paid order has been approved by an admin.");
      return;
    }
    setBusy(true);
    setError("");
    setOutput("");
    setPagePlan(null);
    try {
      const payload = feature === "draft-feedback"
        ? { text: input }
        : feature === "research-planner"
          ? { topic: input, targetPages }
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
              <option key={item.id} value={item.id} disabled={item.id === "research-planner" && !hasApprovedPaidOrder}>
                {item.name}{item.id === "research-planner" && !hasApprovedPaidOrder ? " (locked)" : ""}
              </option>
            ))}
          </select>
        </label>
        {!hasApprovedPaidOrder && (
          <p className="dashboard-muted ai-studio-lock-notice">
            Thesis planning unlocks only after payment and admin approval of your order.
          </p>
        )}
        {feature === "research-planner" && (
          <label className="dashboard-field">
            Target thesis length
            <select value={targetPages} onChange={(event) => setTargetPages(Number(event.target.value))}>
              <option value={100}>100 pages (Demo plan)</option>
              <option value={200}>200 pages (Basic plan)</option>
              <option value={300}>300 pages (Final plan)</option>
            </select>
          </label>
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
          Your content
          <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder={selectedFeature.placeholder} required minLength={feature === "draft-feedback" ? 20 : 3} maxLength={12000} />
        </label>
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
            </div>
          )}
          <p>{output}</p>
        </article>
      )}
      <p className="dashboard-muted ai-studio-policy">
        ScholarEdge AI provides guidance and suggestions only. Requests may be sent to OpenAI or Anthropic, depending on availability; do not include sensitive information. It does not write a thesis, chapter, or assignment for submission.
      </p>
    </section>
  );
}
