"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getFileDownload,
  getOrderMessages,
  sendOrderMessage,
  updateOrderStatus,
  uploadOrderDeliverables,
  uploadOrderFile,
} from "@/lib/api";
import ResearchPlanDownloads from "./ResearchPlanDownloads";
import ResearchGuide from "./ResearchGuide";

function FileList({ files = [], orderId, label, onError }) {
  async function download(file) {
    try {
      const { url } = await getFileDownload(orderId, file._id || file.id);
      window.location.assign(url);
    } catch (error) {
      onError(error.message);
    }
  }

  return (
    <div className="dashboard-file-group">
      <strong>{label}</strong>
      {files.length ? files.map((file) => (
        <button className="dashboard-file-link" key={file._id || file.id} onClick={() => download(file)}>
          <span>↧</span>{file.name} <small>{(file.size / (1024 * 1024)).toFixed(1)} MB</small>
        </button>
      )) : <span className="dashboard-muted">No files yet</span>}
    </div>
  );
}

export default function OrderCard({ order, user, onRefresh }) {
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversationOpen, setConversationOpen] = useState(false);
  const orderId = order._id;
  const canUploadDraft = user.role === "student" && order.payment?.status === "paid";
  const canDeliver = user.role === "expert" && String(order.assignedExpert?._id || order.assignedExpert) === user.id;
  const pdfDeliverables = order.deliverables.filter((file) =>
    file.mimeType === "application/pdf" || /\.pdf$/i.test(file.name)
  );
  const wordDeliverables = order.deliverables.filter((file) =>
    file.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || /\.docx$/i.test(file.name)
  );

  const loadMessages = useCallback(async () => {
    try {
      const result = await getOrderMessages(orderId);
      setMessages(result.items);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [orderId]);

  useEffect(() => {
    if (!conversationOpen) return undefined;
    loadMessages();
    const timer = window.setInterval(loadMessages, 10000);
    return () => window.clearInterval(timer);
  }, [conversationOpen, loadMessages]);

  async function upload(event, deliverable = false) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      if (deliverable) await uploadOrderDeliverables(orderId, files);
      else await uploadOrderFile(orderId, files[0]);
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function send(event) {
    event.preventDefault();
    if (!messageText.trim()) return;
    setBusy(true);
    setError("");
    try {
      await sendOrderMessage(orderId, messageText);
      setMessageText("");
      await loadMessages();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function markInReview() {
    setBusy(true);
    setError("");
    try {
      await updateOrderStatus(orderId, "in_review");
      await onRefresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="dashboard-order-card">
      <div className="dashboard-order-heading">
        <div>
          <span className="dashboard-eyebrow">{order.service?.category || "Service"} · {order.package?.name}</span>
          <h3>{order.service?.title || "Scholar support order"}</h3>
          <p>Created {new Date(order.createdAt).toLocaleDateString()} · {order.package?.turnaround}</p>
        </div>
        <div className="dashboard-order-badges">
          <span className={`dashboard-badge ${order.status}`}>{order.status.replace("_", " ")}</span>
          <span className={`dashboard-badge ${order.payment?.status || "pending"}`}>{order.payment?.status || "payment pending"}</span>
        </div>
      </div>
      {user.role === "student" && order.payment?.status === "paid" && (
        <a className="dashboard-secondary-button" href={`/dashboard/invoices/${orderId}`}>View invoice</a>
      )}
      {order.notes && <p className="dashboard-order-notes">{order.notes}</p>}
      {order.deadline && <p className="dashboard-order-deadline">Requested deadline: {new Date(order.deadline).toLocaleDateString()}</p>}
      {order.researchPlan && (
        <div className="thesis-page-plan">
          <h4>Your research outline · {order.researchPlan.targetPages} pages</h4>
          <div className="thesis-page-plan-table-wrap">
            <table>
              <thead><tr><th>Section</th><th>Pages</th></tr></thead>
              <tbody>
                {order.researchPlan.sections.map((section) => (
                  <tr key={section.key}><td>{section.label}</td><td>{section.pages}</td></tr>
                ))}
                <tr><th>Total</th><th>{order.researchPlan.targetPages}</th></tr>
              </tbody>
            </table>
          </div>
          <p className="order-research-outline">{order.researchPlan.output}</p>
          <p className="dashboard-muted">Planning guidance only, not a submission-ready thesis.</p>
          <ResearchPlanDownloads plan={order.researchPlan} />
        </div>
      )}
      {order.payment?.status === "paid" && (
        <ResearchGuide orderId={order.orderId || orderId} initialStatus={order.guideStatus} />
      )}
      <div className="dashboard-files">
        <FileList files={order.uploadedFiles} orderId={orderId} label="Your draft" onError={setError} />
        <FileList files={pdfDeliverables} orderId={orderId} label="Feedback PDF" onError={setError} />
        <FileList files={wordDeliverables} orderId={orderId} label="Feedback Word (.docx)" onError={setError} />
      </div>
      {canUploadDraft && (
        <label className="dashboard-upload">
          Upload your own draft (PDF or DOCX, max 10 MB)
          <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => upload(event)} disabled={busy} />
        </label>
      )}
      {canDeliver && (
        <div className="dashboard-expert-actions">
          {order.status === "assigned" && <button className="dashboard-secondary-button" onClick={markInReview} disabled={busy}>Mark in review</button>}
          <label className="dashboard-upload">
            Upload both feedback files together (one PDF and one Word document, max 10 MB each)
            <input type="file" multiple accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => upload(event, true)} disabled={busy} />
          </label>
        </div>
      )}
      <button className="dashboard-secondary-button dashboard-conversation-toggle" onClick={() => setConversationOpen((open) => !open)}>
        {conversationOpen ? "Close conversation" : "Open conversation"}
      </button>
      {conversationOpen && (
        <section className="dashboard-conversation">
          <h4>Order conversation</h4>
          <div className="dashboard-messages" aria-live="polite">
            {messages.length ? messages.map((message) => (
              <div className={`dashboard-message ${String(message.sender?._id) === user.id ? "mine" : ""}`} key={message._id}>
                <div><strong>{message.sender?.name || "ScholarEdge"}</strong><time>{new Date(message.createdAt).toLocaleString()}</time></div>
                <p>{message.text}</p>
              </div>
            )) : <p className="dashboard-muted">No messages yet. Send a note to start the conversation.</p>}
          </div>
          <form className="dashboard-message-form" onSubmit={send}>
            <textarea value={messageText} onChange={(event) => setMessageText(event.target.value)} maxLength={3000} placeholder="Write a message..." required />
            <button className="btn" type="submit" disabled={busy || !messageText.trim()}>Send</button>
          </form>
        </section>
      )}
      {error && <div className="dashboard-error" role="alert">{error}</div>}
    </article>
  );
}
