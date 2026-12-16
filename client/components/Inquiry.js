"use client";
import { useEffect, useState } from "react";
import { getSessionUser, restoreSession, saveInquiry, startCheckout } from "@/lib/api";
import { launchCashfreeCheckout } from "@/lib/cashfree";

export default function Inquiry({ quote }) {
  const [f, setF] = useState({ d: "", m: "" });
  const [msg, setMsg] = useState({ t: "", err: false });
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(null);
  const [phone, setPhone] = useState("");
  const [targetPages, setTargetPages] = useState(100);
  const [authReady, setAuthReady] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const set = (key) => (event) => setF((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    let active = true;
    const syncUser = () => {
      const sessionUser = getSessionUser();
      setUser(sessionUser);
      setPhone(sessionUser?.phone || "");
    };
    const cancelPendingAction = () => {
      setPendingAction(null);
      setMsg({ t: "", err: false });
    };
    syncUser();
    window.addEventListener("scholaredge-auth-change", syncUser);
    window.addEventListener("scholaredge-auth-cancel", cancelPendingAction);
    restoreSession()
      .then((sessionUser) => {
        if (active) {
          setUser(sessionUser);
          setPhone(sessionUser?.phone || "");
        }
      })
      .catch((error) => {
        if (active) setMsg({ t: error.message, err: true });
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
      window.removeEventListener("scholaredge-auth-change", syncUser);
      window.removeEventListener("scholaredge-auth-cancel", cancelPendingAction);
    };
  }, []);

  async function submit(pay) {
    if (!authReady) return;
    if (!user) {
      setPendingAction(pay ? "pay" : "inquiry");
      setMsg({ t: "Please sign in or create an account to continue.", err: false });
      window.dispatchEvent(new Event("scholaredge-auth-open"));
      return;
    }
    if (!quote.data) {
      setMsg({ t: "Please choose an available package first.", err: true });
      return;
    }
    if (pay && f.m.trim().length < 3) {
      setMsg({ t: "Enter your research topic before checkout.", err: true });
      return;
    }
    setBusy(true);
    setMsg({ t: "", err: false });
    try {
      const saved = await saveInquiry({
        ...quote.data,
        name: user.name,
        email: user.email,
        phone,
        deadline: f.d,
        details: f.m,
        targetPages,
      });
      if (pay) {
        setMsg({ t: "Opening Cashfree checkout…", err: false });
        const checkout = await startCheckout(saved.id, phone);
        await launchCashfreeCheckout(checkout.paymentSessionId, checkout.mode);
        setBusy(false);
        return;
      }
      setMsg({ t: "Thank you! Your inquiry is received. We will email you shortly.", err: false });
    } catch (e) {
      setMsg({ t: e.message, err: true });
    }
    setBusy(false);
  }

  useEffect(() => {
    if (!authReady || !user || !pendingAction || busy) return;
    const action = pendingAction;
    setPendingAction(null);
    submit(action === "pay");
  }, [authReady, user, pendingAction, busy]);

  return (
    <section>
      <h2 id="inq" className="rv">Send your inquiry</h2>
      <div className="box rv">
        <div className="f">
        <div><label className="l" htmlFor="inquiry-name">Full name</label><input id="inquiry-name" value={user?.name || ""} readOnly placeholder="Sign in to continue" /></div>
        <div><label className="l" htmlFor="inquiry-email">Email</label><input id="inquiry-email" type="email" value={user?.email || ""} readOnly placeholder="Sign in to continue" /></div>
        <div><label className="l" htmlFor="inquiry-phone">Phone number for Cashfree</label><input id="inquiry-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} autoComplete="tel" /></div>
        <div><label className="l" htmlFor="inquiry-deadline">Deadline date</label><input id="inquiry-deadline" type="date" value={f.d} onChange={set("d")} /></div>
        <div className="fu"><label className="l" htmlFor="inquiry-quote">Your quote summary</label><textarea id="inquiry-quote" rows={4} readOnly value={quote.summary} /></div>
        <div className="fu"><label className="l" htmlFor="inquiry-details">Research topic</label><textarea id="inquiry-details" rows={3} value={f.m} onChange={set("m")} maxLength={2000} placeholder="Enter your research subject or question." /></div>
        <div><label className="l" htmlFor="inquiry-pages">Target outline length</label><select id="inquiry-pages" value={targetPages} onChange={(event) => setTargetPages(Number(event.target.value))}><option value={30}>30 pages</option><option value={50}>50 pages</option><option value={100}>100 pages</option><option value={200}>200 pages</option><option value={300}>300 pages</option></select></div>
          <div className="fu">
            <button className="btn" type="button" disabled={busy || !authReady || !quote.data} onClick={() => submit(true)}>Pay securely now</button>{" "}
            <button className="btn o" type="button" disabled={busy || !authReady || !quote.data} onClick={() => submit(false)}>Send inquiry only</button>
            <p className="sub">Your research outline will start generating immediately after payment. It will usually be available in your dashboard within 10-30 minutes. No admin approval is required.</p>
            <div id="ms" role={msg.err ? "alert" : "status"} style={msg.err ? { color: "#d33" } : undefined}>{msg.t}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
