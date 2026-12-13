"use client";

import { useEffect, useState } from "react";
import { getPaymentStatus } from "@/lib/api";

export default function Success() {
  const [status, setStatus] = useState("checking");
  const [message, setMessage] = useState("Checking your payment securely...");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");
    if (!orderId) {
      setStatus("unknown");
      setMessage("We could not find a payment reference in this return URL.");
      return;
    }

    let active = true;
    let attempts = 0;
    let confirmed = false;
    async function check() {
      attempts += 1;
      try {
        const result = await getPaymentStatus(orderId);
        if (!active) return;
        confirmed = result.status === "paid" && result.delivered !== false;
        setStatus(result.status);
        setMessage(result.message);
      } catch (error) {
        if (!active) return;
        if (error.message === "Request failed" || attempts < 6) {
          setStatus("pending");
          setMessage("Payment confirmation is pending. We are still checking securely.");
        } else {
          setStatus("error");
          setMessage(error.message);
        }
      }
    }

    check();
    const timer = window.setInterval(() => {
      if (confirmed || attempts >= 12) {
        window.clearInterval(timer);
        return;
      }
      check();
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="w" style={{ padding: "80px 18px", textAlign: "center" }}>
      <div className="box">
        <div style={{ fontSize: "3rem" }}>{status === "paid" ? "✅" : status === "error" ? "⚠️" : "⏳"}</div>
        <h1 style={{ fontSize: "2rem" }}>
          {status === "paid" ? "Payment confirmed" : status === "error" ? "Payment status" : "Confirming payment"}
        </h1>
        <p className="sub">{message}</p>
        {status === "paid" && (
          <p className="sub">Payment received. Your research outline is generating now and should appear in your dashboard within 10-30 minutes. No manual admin approval is required.</p>
        )}
        <a href="/dashboard"><button className="btn">Go to dashboard</button></a>
      </div>
    </div>
  );
}
