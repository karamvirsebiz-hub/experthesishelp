"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { getOrder } from "@/lib/api";

const money = (amountPaise) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(amountPaise / 100);

export default function InvoicePage({ params }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOrder(params.id)
      .then(setOrder)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [params.id]);

  return (
    <>
      <Header />
      <main className="dashboard-root invoice-page">
        <div className="invoice-page-actions">
          <a href="/dashboard">Back to dashboard</a>
          {order?.payment?.status === "paid" && <button type="button" onClick={() => window.print()}>Print / Save invoice</button>}
        </div>
        {loading ? (
          <p className="dashboard-muted invoice-message">Loading invoice...</p>
        ) : error ? (
          <p className="dashboard-error invoice-message" role="alert">{error}</p>
        ) : order?.payment?.status !== "paid" ? (
          <p className="dashboard-error invoice-message" role="alert">An invoice is available after payment is confirmed.</p>
        ) : (
          <article className="invoice-sheet">
            <div className="invoice-heading">
              <div>
                <p className="dashboard-eyebrow">ScholarEdge</p>
                <h1>Service invoice</h1>
              </div>
              <div className="invoice-reference">
                <strong>Order</strong>
                <span>{order._id}</span>
                <strong>Issued</strong>
                <span>{new Date(order.createdAt).toLocaleDateString("en-IN")}</span>
              </div>
            </div>
            <section className="invoice-billed-to">
              <h2>Billed to</h2>
              <p>{order.student?.name}</p>
              <p>{order.student?.email}</p>
            </section>
            <div className="invoice-table">
              <div className="invoice-table-heading"><span>Service</span><span>Amount</span></div>
              <div className="invoice-table-row">
                <div>
                  <strong>{order.service?.title}</strong>
                  <span>{order.package?.name} package · {order.package?.turnaround}</span>
                </div>
                <strong>{money(order.payment.amount)}</strong>
              </div>
            </div>
            <div className="invoice-total">
              <span>Payment status</span><strong>Paid</strong>
              <span>Total paid</span><strong>{money(order.payment.amount)}</strong>
            </div>
            <p className="invoice-note">This invoice confirms payment for academic coaching, editing, or feedback services. ScholarEdge does not write academic work for submission.</p>
          </article>
        )}
        <style jsx global>{`
        .invoice-page-actions { max-width: 820px; margin: 24px auto 0; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .invoice-page-actions a { color: #2b4c9b; font-weight: 650; text-decoration: none; }
        .invoice-page-actions a:hover { text-decoration: underline; }
        .invoice-page-actions button { border: 1px solid #c8932c; border-radius: 8px; padding: 8px 12px; background: #fff; color: #172033; font: inherit; cursor: pointer; }
        .invoice-message { margin: 48px auto; max-width: 760px; }
        .invoice-sheet { box-sizing: border-box; max-width: 820px; margin: 40px auto; padding: 48px; background: #fff; color: #172321; border: 1px solid #dfe7e5; border-radius: 16px; }
        .invoice-heading { display: flex; justify-content: space-between; gap: 24px; padding-bottom: 28px; border-bottom: 1px solid #dfe7e5; }
        .invoice-heading h1 { margin: 6px 0 0; font-size: 32px; }
        .invoice-reference { display: grid; grid-template-columns: auto; gap: 6px; text-align: right; overflow-wrap: anywhere; }
        .invoice-reference strong { margin-top: 6px; }
        .invoice-billed-to { padding: 28px 0; }
        .invoice-billed-to h2 { margin: 0 0 10px; font-size: 16px; }
        .invoice-billed-to p { margin: 4px 0; }
        .invoice-table { border-top: 1px solid #dfe7e5; }
        .invoice-table-heading, .invoice-table-row { display: flex; justify-content: space-between; gap: 18px; padding: 16px 0; }
        .invoice-table-heading { color: #63716e; font-size: 13px; }
        .invoice-table-row { border-top: 1px solid #edf1f0; }
        .invoice-table-row div { display: grid; gap: 6px; }
        .invoice-table-row span { color: #63716e; }
        .invoice-total { display: grid; grid-template-columns: 1fr auto; gap: 12px; max-width: 300px; margin: 20px 0 0 auto; }
        .invoice-note { margin-top: 40px; padding-top: 20px; border-top: 1px solid #dfe7e5; color: #63716e; font-size: 13px; line-height: 1.6; }
        @media (max-width: 600px) {
          .invoice-page-actions { margin: 20px 14px 0; }
          .invoice-sheet { margin: 20px 14px; padding: 24px; }
          .invoice-heading { flex-direction: column; }
          .invoice-reference { text-align: left; }
        }
        @media print {
          body { background: #fff !important; }
          .site-header, .invoice-page-actions { display: none !important; }
          .invoice-sheet { max-width: none; margin: 0; padding: 0; border: 0; border-radius: 0; }
        }
      `}</style>
      </main>
    </>
  );
}
