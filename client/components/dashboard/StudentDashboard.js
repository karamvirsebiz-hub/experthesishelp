"use client";

import { useEffect, useMemo, useState } from "react";
import { createServiceOrder, getInquiries, getOrders, getServices } from "@/lib/api";
import { launchCashfreeCheckout } from "@/lib/cashfree";
import OrderCard from "./OrderCard";
import AIStudio from "./AIStudio";
import ResearchPlanDownloads from "./ResearchPlanDownloads";
import ThesisProjects from "./ThesisProjects";

const money = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(amount);

export default function StudentDashboard({ user }) {
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [serviceId, setServiceId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [researchTopic, setResearchTopic] = useState("");
  const [targetPages, setTargetPages] = useState(100);
  const [notes, setNotes] = useState("");
  const [deadline, setDeadline] = useState("");
  const [phone, setPhone] = useState(user.phone || "");
  const [integrityConsent, setIntegrityConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedService = services.find((service) => service._id === serviceId);
  const selectedPackage = selectedService?.packages.find((item) => item._id === packageId);
  const hasApprovedPaidOrder = orders.some(
    (order) => order.status === "delivered" && order.payment?.status === "paid"
  );
  const availableServices = useMemo(
    () => services.filter((service) => service.packages.some((item) => item.price >= 1)),
    [services]
  );

  async function loadOrders() {
    const [orderResult, inquiryResult] = await Promise.all([
      getOrders({ limit: 50 }),
      getInquiries(),
    ]);
    setOrders(orderResult.items);
    setInquiries(inquiryResult.items);
  }

  async function loadInquiries() {
    const result = await getInquiries();
    setInquiries(result.items);
  }

  useEffect(() => {
    Promise.all([getServices(), getOrders({ limit: 50 }), getInquiries()])
      .then(([serviceData, orderData, inquiryData]) => {
        const available = serviceData.items.filter((service) => service.packages.some((item) => item.price >= 1));
        setServices(serviceData.items);
        setOrders(orderData.items);
        setInquiries(inquiryData.items);
        if (available[0]) {
          setServiceId(available[0]._id);
          setPackageId(available[0].packages.find((item) => item.price >= 1)?._id || "");
        }
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadOrders().catch((requestError) => setError(requestError.message));
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  function changeService(id) {
    const service = services.find((item) => item._id === id);
    setServiceId(id);
    setPackageId(service?.packages.find((item) => item.price >= 1)?._id || "");
  }

  async function bookService(event) {
    event.preventDefault();
    setError("");
    if (!selectedService || !selectedPackage) {
      setError("Select an available service package.");
      return;
    }
    if (!integrityConsent) {
      setError("Confirm the academic integrity statement before checkout.");
      return;
    }
    setBusy(true);
    try {
      const checkout = await createServiceOrder({
        serviceId,
        packageId,
        researchTopic,
        targetPages,
        notes,
        phone,
        deadline: deadline || undefined,
        integrityConsent: true,
      });
      await launchCashfreeCheckout(checkout.paymentSessionId, checkout.mode);
      setBusy(false);
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-body">
      <section className="dashboard-welcome">
        <div>
          <p className="dashboard-eyebrow">Scholar workspace</p>
          <h2>Welcome, {user.name.split(" ")[0]}</h2>
          <p>Book ethical academic support, share your own draft, and follow your order progress.</p>
        </div>
        <div className="dashboard-count"><strong>{orders.length}</strong><span>Your orders</span></div>
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Get started</p><h2>Book a service</h2></div>
          <span>All prices in INR</span>
        </div>
        {error && <div className="dashboard-error" role="alert">{error}</div>}
        {loading ? <p className="dashboard-muted">Loading services...</p> : availableServices.length ? (
          <form className="dashboard-booking" onSubmit={bookService}>
            <label className="dashboard-field">
              Service
              <select value={serviceId} onChange={(event) => changeService(event.target.value)} required>
                {availableServices.map((service) => <option key={service._id} value={service._id}>{service.title}</option>)}
              </select>
            </label>
            {selectedService && <p className="dashboard-service-description">{selectedService.description}</p>}
            <div className="dashboard-package-options">
              {selectedService?.packages.filter((item) => item.price >= 1).map((item) => (
                <button
                  type="button"
                  className={`dashboard-package ${packageId === item._id ? "selected" : ""}`}
                  key={item._id}
                  onClick={() => setPackageId(item._id)}
                >
                  <strong>{item.name}</strong><b>{money(item.price)}</b><span>{item.turnaround}</span>
                  {item.description && <small>{item.description}</small>}
                </button>
              ))}
            </div>
            <div className="dashboard-booking-fields">
              <label className="dashboard-field">
                Research topic for your outline
                <textarea value={researchTopic} onChange={(event) => setResearchTopic(event.target.value)} minLength={3} maxLength={1000} placeholder="Enter your research subject or question." required />
              </label>
              <label className="dashboard-field">
                Target outline length
                <select value={targetPages} onChange={(event) => setTargetPages(Number(event.target.value))}>
                  <option value={30}>30 pages</option>
                  <option value={50}>50 pages</option>
                  <option value={100}>100 pages</option>
                  <option value={200}>200 pages</option>
                  <option value={300}>300 pages</option>
                </select>
              </label>
              <label className="dashboard-field">
                Phone number for Cashfree
                <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} autoComplete="tel" required />
              </label>
              <label className="dashboard-field">
                Notes for your expert
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={3000} placeholder="Describe what kind of coaching, editing, or feedback you need." />
              </label>
              <label className="dashboard-field">
                Requested deadline
                <input type="date" min={new Date().toISOString().slice(0, 10)} value={deadline} onChange={(event) => setDeadline(event.target.value)} />
              </label>
            </div>
            <label className="dashboard-consent">
              <input type="checkbox" checked={integrityConsent} onChange={(event) => setIntegrityConsent(event.target.checked)} required />
              <span>I will submit only my own work and follow my university&apos;s academic integrity and AI-use policy.</span>
            </label>
            <button className="btn dashboard-checkout" type="submit" disabled={busy || !selectedPackage}>
              {busy ? "Processing..." : selectedPackage ? `Continue to payment · ${money(selectedPackage.price)}` : "Choose a package"}
            </button>
            <p className="dashboard-muted">After payment, your research guide appears automatically in the order card. It tells you what to research and write; we do not write full theses for submission.</p>
          </form>
        ) : (
          <div className="dashboard-empty">No purchasable packages are available yet. Please check back soon.</div>
        )}
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Progress</p><h2>Your orders</h2></div>
          <button className="dashboard-secondary-button" onClick={() => loadOrders().catch((loadError) => setError(loadError.message))}>Refresh</button>
        </div>
        {loading ? <p className="dashboard-muted">Loading orders...</p> : orders.length ? (
          <div className="dashboard-order-list">
            {orders.map((order) => <OrderCard key={order._id} order={order} user={user} onRefresh={loadOrders} />)}
          </div>
        ) : <div className="dashboard-empty">Your bookings and order updates will appear here.</div>}
      </section>
      <ThesisProjects />
      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Support</p><h2>Your inquiries and replies</h2></div>
          <button className="dashboard-secondary-button" onClick={() => loadInquiries().catch((loadError) => setError(loadError.message))}>Refresh</button>
        </div>
        {inquiries.length ? (
          <div className="dashboard-inquiry-list">
            {inquiries.map((inquiry) => (
              <article className="dashboard-inquiry-card" key={inquiry._id}>
                <div className="dashboard-inquiry-heading">
                  <strong>{inquiry.subject} · {inquiry.service}</strong>
                  <span className={`dashboard-badge ${inquiry.status}`}>{inquiry.status.replace("_", " ")}</span>
                </div>
                <span className="dashboard-muted">Received {new Date(inquiry.createdAt).toLocaleDateString()}</span>
                {inquiry.replies?.length ? (
                  <div className="dashboard-inquiry-replies">
                    {inquiry.replies.map((reply, index) => (
                      <div className="dashboard-inquiry-reply" key={`${inquiry._id}-${reply.createdAt}-${index}`}>
                        <div><strong>{reply.sender?.name || reply.senderName}</strong><time>{new Date(reply.createdAt).toLocaleString()}</time></div>
                        <p>{reply.text}</p>
                      </div>
                    ))}
                  </div>
                ) : <p className="dashboard-muted">No reply yet. We will post the response here.</p>}
                {inquiry.researchPlan && (
                  <div className="thesis-page-plan">
                    <h4>Your research outline · {inquiry.researchPlan.targetPages} pages</h4>
                    <div className="thesis-page-plan-table-wrap">
                      <table>
                        <thead><tr><th>Section</th><th>Pages</th></tr></thead>
                        <tbody>
                          {inquiry.researchPlan.sections.map((section) => (
                            <tr key={section.key}><td>{section.label}</td><td>{section.pages}</td></tr>
                          ))}
                          <tr><th>Total</th><th>{inquiry.researchPlan.targetPages}</th></tr>
                        </tbody>
                      </table>
                    </div>
                    <p className="order-research-outline">{inquiry.researchPlan.output}</p>
                    <p className="dashboard-muted">Planning guidance only, not a submission-ready thesis.</p>
                    <ResearchPlanDownloads plan={inquiry.researchPlan} />
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : <div className="dashboard-empty">Your support inquiries and admin replies will appear here.</div>}
      </section>
      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Order delivery</p><h2>Private thesis files</h2></div>
        </div>
        <p className="dashboard-muted">Your paid research outline can be downloaded from its inquiry or order card. Full thesis files are not generated automatically; approved feedback files appear in the order card after your expert uploads them.</p>
      </section>
      <AIStudio hasApprovedPaidOrder={hasApprovedPaidOrder} />
    </div>
  );
}
