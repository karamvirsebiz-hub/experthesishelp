"use client";

import { useState } from "react";
import { downloadPdf, downloadWord } from "@/lib/researchPlanDownload";

export default function ResearchPlanDownloads({ plan }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function download(format) {
    setBusy(format);
    setError("");
    try {
      if (format === "pdf") await downloadPdf(plan);
      else await downloadWord(plan);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Could not create the download.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="research-plan-downloads">
      <button className="dashboard-secondary-button" type="button" onClick={() => download("pdf")} disabled={Boolean(busy)}>
        {busy === "pdf" ? "Preparing PDF..." : "Download PDF"}
      </button>
      <button className="dashboard-secondary-button" type="button" onClick={() => download("docx")} disabled={Boolean(busy)}>
        {busy === "docx" ? "Preparing Word file..." : "Download Word"}
      </button>
      {error && <p className="dashboard-error" role="alert">{error}</p>}
    </div>
  );
}
