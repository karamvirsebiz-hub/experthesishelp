"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getAdminOrderFileDownload,
  getAdminOrderMessages,
  sendAdminOrderMessage,
} from "@/lib/api";

function FileGroup({ files = [], apiKey, orderId, label, onError }) {
  async function download(file) {
    try {
      const { url } = await getAdminOrderFileDownload(apiKey, orderId, file._id);
      window.location.assign(url);
    } catch (error) {
      onError(error.message);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <h3 className="mb-2 text-sm font-semibold text-slate-700">{label}</h3>
      {files.length ? (
        <ul className="grid gap-1">
          {files.map((file) => (
            <li key={file._id}>
              <button
                type="button"
                className="text-left text-sm text-blue-700 underline"
                onClick={() => download(file)}
              >
                {file.name}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="m-0 text-sm text-slate-400">No files uploaded</p>}
    </div>
  );
}

export default function AdminOrderCard({ order, apiKey }) {
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [conversationOpen, setConversationOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadMessages = useCallback(async () => {
    try {
      const result = await getAdminOrderMessages(apiKey, order._id);
      setMessages(result.items);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [apiKey, order._id]);

  useEffect(() => {
    if (!conversationOpen) return undefined;
    loadMessages();
    const timer = window.setInterval(loadMessages, 10000);
    return () => window.clearInterval(timer);
  }, [conversationOpen, loadMessages]);

  async function send(event) {
    event.preventDefault();
    if (!messageText.trim()) return;
    setBusy(true);
    setError("");
    try {
      await sendAdminOrderMessage(apiKey, order._id, messageText);
      setMessageText("");
      await loadMessages();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="grid gap-4 border-t border-slate-100 px-5 py-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-bold uppercase tracking-wide text-slate-400">
            {order.service?.category || "Service"} · {order.package?.name}
          </p>
          <h3 className="mb-1 mt-1 text-lg font-bold text-slate-800">
            {order.service?.title || "Scholar support order"}
          </h3>
          <p className="m-0 text-sm text-slate-500">
            Created {new Date(order.createdAt).toLocaleDateString()} · {order.package?.turnaround}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{order.status.replace("_", " ")}</span>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">{order.payment?.status || "payment pending"}</span>
        </div>
      </header>

      {order.researchTopic && (
        <p className="m-0 whitespace-pre-wrap text-sm text-slate-600">
          <strong>Research topic ({order.targetPages || 100} pages):</strong> {order.researchTopic}
        </p>
      )}
      {order.notes && <p className="m-0 whitespace-pre-wrap text-sm text-slate-600">{order.notes}</p>}
      {order.deadline && (
        <p className="m-0 text-sm text-slate-500">
          Requested deadline: {new Date(order.deadline).toLocaleDateString()}
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <FileGroup files={order.uploadedFiles} apiKey={apiKey} orderId={order._id} label="Scholar draft" onError={setError} />
        <FileGroup files={order.deliverables} apiKey={apiKey} orderId={order._id} label="Expert feedback" onError={setError} />
      </div>

      <button
        type="button"
        className="justify-self-start rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
        onClick={() => setConversationOpen((open) => !open)}
      >
        {conversationOpen ? "Close conversation" : "Open conversation"}
      </button>

      {conversationOpen && (
        <section className="grid gap-3 rounded-lg bg-slate-50 p-4">
          <h4 className="m-0 font-semibold text-slate-800">Order conversation</h4>
          <div className="grid max-h-72 gap-2 overflow-y-auto" aria-live="polite">
            {messages.length ? messages.map((message) => (
              <article className="rounded-lg bg-white p-3" key={message._id}>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <strong>{message.sender?.name || message.senderName || "ScholarEdge Admin"}</strong>
                  <time>{new Date(message.createdAt).toLocaleString()}</time>
                </div>
                <p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-slate-700">{message.text}</p>
              </article>
            )) : <p className="m-0 text-sm text-slate-500">No messages yet.</p>}
          </div>
          <form className="grid gap-2" onSubmit={send}>
            <textarea
              value={messageText}
              onChange={(event) => setMessageText(event.target.value)}
              maxLength={3000}
              placeholder="Write a message..."
              required
            />
            <button className="btn justify-self-start px-4 py-2 shadow-none" type="submit" disabled={busy || !messageText.trim()}>
              {busy ? "Sending..." : "Send message"}
            </button>
          </form>
        </section>
      )}
      {error && <p className="m-0 text-sm text-red-700" role="alert">{error}</p>}
    </article>
  );
}
