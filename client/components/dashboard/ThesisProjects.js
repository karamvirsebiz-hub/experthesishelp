"use client";

import { useEffect, useState } from "react";
import {
  cancelThesisProject,
  getThesisDownload,
  getThesisProjects,
  regenerateThesisChapter,
  uploadThesisDataset,
} from "@/lib/api";

export default function ThesisProjects() {
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    try {
      const result = await getThesisProjects();
      setProjects(result.items);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10000);
    return () => window.clearInterval(timer);
  }, []);

  async function uploadDataset(projectId, file) {
    if (!file) return;
    setBusy(`dataset:${projectId}`);
    setError("");
    try {
      await uploadThesisDataset(projectId, file);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function download(projectId, format) {
    setBusy(`download:${projectId}:${format}`);
    setError("");
    try {
      const result = await getThesisDownload(projectId, format);
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function regenerate(projectId, chapterKey) {
    setBusy(`chapter:${projectId}:${chapterKey}`);
    setError("");
    try {
      await regenerateThesisChapter(projectId, chapterKey);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function cancel(projectId) {
    setBusy(`cancel:${projectId}`);
    try {
      await cancelThesisProject(projectId);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  if (!projects.length) return null;
  return (
    <section className="dashboard-section">
      <div className="dashboard-section-heading">
        <div><p className="dashboard-eyebrow">Gemini thesis engine</p><h2>Your thesis projects</h2></div>
        <button className="dashboard-secondary-button" type="button" onClick={load}>Refresh</button>
      </div>
      {error && <div className="dashboard-error" role="alert">{error}</div>}
      {projects.map((project) => (
        <article className="dashboard-order-card" key={project.id}>
          <div className="dashboard-order-heading">
            <strong>{project.title || project.topic}</strong>
            <span className={`dashboard-badge ${project.status}`}>{project.stage.replace("_", " ")}</span>
          </div>
          <p className="dashboard-muted">{project.targetPages} pages · {project.citationStyle} · {project.researchType}</p>
          <div className="dashboard-progress" aria-label={`${project.progress}% complete`}>
            <div style={{ width: `${project.progress}%` }} />
          </div>
          <p>{project.progress}% complete · {project.generatedWordCount.toLocaleString()} words generated</p>
          {project.currentChapter && <p className="dashboard-muted">Current chapter: {project.currentChapter}</p>}
          {project.error && <p className="dashboard-error" role="alert">{project.error}</p>}
          <label className="dashboard-field">
            Upload actual research data (CSV/XLS/XLSX)
            <input
              type="file"
              accept=".csv,.xls,.xlsx"
              onChange={(event) => uploadDataset(project.id, event.target.files?.[0])}
              disabled={Boolean(busy)}
            />
          </label>
          {project.dataset?.analysis && (
            <p className="dashboard-muted">Dataset loaded: {project.dataset.name} · {project.dataset.analysis.sheets?.length || 0} sheet(s)</p>
          )}
          <div className="dashboard-actions">
            {["generating", "queued"].includes(project.status) && (
              <button className="dashboard-secondary-button" type="button" onClick={() => cancel(project.id)} disabled={Boolean(busy)}>
                Cancel safely
              </button>
            )}
            {project.documents?.docx && (
              <button className="dashboard-secondary-button" type="button" onClick={() => download(project.id, "docx")} disabled={Boolean(busy)}>
                Download DOCX
              </button>
            )}
            {project.documents?.pdf && (
              <button className="dashboard-secondary-button" type="button" onClick={() => download(project.id, "pdf")} disabled={Boolean(busy)}>
                Download PDF
              </button>
            )}
          </div>
          {project.chapters?.length > 0 && (
            <div className="thesis-page-plan">
              <h4>Chapter status</h4>
              {project.chapters.map((chapter) => (
                <div className="dashboard-order-heading" key={chapter.key}>
                  <div>
                    <strong>{chapter.title}</strong>
                    <p className="dashboard-muted">{chapter.status} · {chapter.wordCount.toLocaleString()} words</p>
                  </div>
                  <button
                    className="dashboard-secondary-button"
                    type="button"
                    onClick={() => regenerate(project.id, chapter.key)}
                    disabled={Boolean(busy)}
                  >
                    Regenerate
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
