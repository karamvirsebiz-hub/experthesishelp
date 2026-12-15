"use client";

import { useEffect, useState } from "react";
import { getGuide } from "@/lib/api";

const notice =
  "This guide is for your reading and for writing in your own words. Please follow your institution's academic integrity policy.";

export default function ResearchGuide({ orderId, initialStatus }) {
  const [status, setStatus] = useState(initialStatus || "not_started");
  const [guide, setGuide] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let timer;

    async function load() {
      try {
        const result = await getGuide(orderId);
        if (!active) return;
        setStatus(result.status);
        setGuide(result.guide);
        setError("");
        if (result.status === "generating") {
          timer = window.setTimeout(load, 10000);
        }
      } catch (requestError) {
        if (!active) return;
        setError(requestError.message);
        if (status === "generating") {
          timer = window.setTimeout(load, 10000);
        }
      }
    }

    load();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [orderId, status]);

  if (status === "failed") {
    return (
      <section className="research-guide research-guide-state" aria-live="polite">
        <h4>Research guide unavailable</h4>
        <p>We could not create your guide. Please contact support with your order reference.</p>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
      </section>
    );
  }

  if (status === "generating" || status === "not_started") {
    return (
      <section className="research-guide research-guide-state" aria-live="polite">
        <h4>{status === "generating" ? "Creating your research guide" : "Your research guide is pending"}</h4>
        <p>{status === "generating"
          ? "We are organizing topics and checking Semantic Scholar for real paper links. This page refreshes automatically."
          : "Your guide will begin after payment is confirmed."}</p>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
      </section>
    );
  }

  if (status !== "ready" || !guide) {
    return null;
  }

  return (
    <section className="research-guide">
      <div className="research-guide-heading">
        <div>
          <p className="dashboard-eyebrow">Personal research guide</p>
          <h4>What to research and write about</h4>
        </div>
        <span className="dashboard-badge ready">ready</span>
      </div>
      <p className="research-guide-notice">{notice}</p>
      <div className="research-guide-chapters">
        {guide.chapters.map((chapter, chapterIndex) => (
          <details className="research-guide-chapter" key={`${chapter.title}-${chapterIndex}`} open={chapterIndex === 0}>
            <summary>{chapter.title}</summary>
            <div className="research-guide-topics">
              {chapter.topics.map((topic, topicIndex) => (
                <details className="research-guide-topic" key={`${topic.name}-${topicIndex}`}>
                  <summary>{topic.name}</summary>
                  <div>
                    <p>{topic.brief}</p>
                    <div className="research-guide-keywords" aria-label="Search keywords">
                      {topic.keywords.map((keyword) => <span key={keyword}>{keyword}</span>)}
                    </div>
                    <p className="research-guide-write"><strong>Write yourself:</strong> {topic.write_yourself}</p>
                    {topic.papers?.length > 0 && (
                      <div className="research-guide-papers">
                        <strong>Real papers found on Semantic Scholar</strong>
                        <ul>
                          {topic.papers.map((paper, paperIndex) => (
                            <li key={`${paper.url || paper.title}-${paperIndex}`}>
                              {paper.url ? (
                                <a href={paper.url} target="_blank" rel="noreferrer">
                                  {paper.title}{paper.year ? ` (${paper.year})` : ""}
                                </a>
                              ) : <span>{paper.title}{paper.year ? ` (${paper.year})` : ""}</span>}
                              {paper.authors?.length > 0 && <small>{paper.authors.join(", ")}</small>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
