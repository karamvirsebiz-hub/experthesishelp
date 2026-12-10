"use client";

import { useEffect, useState } from "react";
import { getExpertEarnings, getExpertProfile, getOrders, saveExpertProfile } from "@/lib/api";
import OrderCard from "./OrderCard";

function splitList(value) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function formatRupees(paise) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export default function ExpertDashboard({ user }) {
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [earnings, setEarnings] = useState({ grossPaidAmountPaise: 0, paidOrderCount: 0 });
  const [qualifications, setQualifications] = useState("");
  const [subjects, setSubjects] = useState("");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadData() {
    const [profileData, orderData, earningsData] = await Promise.all([
      getExpertProfile(),
      getOrders({ limit: 50 }),
      getExpertEarnings(),
    ]);
    setProfile(profileData.profile);
    setOrders(orderData.items);
    setEarnings(earningsData);
    setQualifications((profileData.profile?.qualifications || []).join(", "));
    setSubjects((profileData.profile?.subjects || []).join(", "));
    setBio(profileData.profile?.bio || "");
  }

  useEffect(() => {
    loadData()
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveExpertProfile({
        qualifications: splitList(qualifications),
        subjects: splitList(subjects),
        bio,
      });
      setProfile(result.profile);
      setNotice("Profile submitted. An administrator must approve it before orders can be assigned.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-body">
      <section className="dashboard-welcome">
        <div>
          <p className="dashboard-eyebrow">Expert workspace</p>
          <h2>Welcome, {user.name.split(" ")[0]}</h2>
          <p>Review assigned work, communicate with scholars, and deliver feedback on their own drafts.</p>
        </div>
        <div className={`dashboard-approval ${profile?.approved ? "approved" : ""}`}>
          <span>{profile?.approved ? "Approved expert" : "Approval required"}</span>
          <strong>{orders.length} assigned orders</strong>
        </div>
        <div className="dashboard-count">
          <strong>{formatRupees(earnings.grossPaidAmountPaise)}</strong>
          <span>Gross paid value across {earnings.paidOrderCount} assigned orders</span>
        </div>
      </section>

      {error && <div className="dashboard-error" role="alert">{error}</div>}
      {notice && <div className="dashboard-success" role="status">{notice}</div>}

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Professional details</p><h2>Expert profile</h2></div>
        </div>
        <form className="dashboard-expert-profile" onSubmit={saveProfile}>
          <label className="dashboard-field">
            Qualifications <small>Separate entries with commas</small>
            <input value={qualifications} onChange={(event) => setQualifications(event.target.value)} maxLength={1200} placeholder="PhD in Economics, MSc Statistics" />
          </label>
          <label className="dashboard-field">
            Subjects <small>Separate entries with commas</small>
            <input value={subjects} onChange={(event) => setSubjects(event.target.value)} maxLength={1200} placeholder="Research methodology, APA formatting" />
          </label>
          <label className="dashboard-field">
            Short biography
            <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={2000} placeholder="Describe your academic background and areas of expertise." />
          </label>
          <button className="btn" type="submit" disabled={busy || loading}>{busy ? "Saving..." : "Submit profile for approval"}</button>
          {profile?.approved && <span className="dashboard-muted">Editing and resubmitting this profile requires a new admin review.</span>}
        </form>
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><p className="dashboard-eyebrow">Assigned work</p><h2>Orders to review</h2></div>
          <button className="dashboard-secondary-button" onClick={() => loadData().catch((loadError) => setError(loadError.message))}>Refresh</button>
        </div>
        {loading ? <p className="dashboard-muted">Loading orders...</p> : orders.length ? (
          <div className="dashboard-order-list">
            {orders.map((order) => <OrderCard key={order._id} order={order} user={user} onRefresh={loadData} />)}
          </div>
        ) : <div className="dashboard-empty">Paid orders assigned to you will appear here.</div>}
      </section>
    </div>
  );
}
