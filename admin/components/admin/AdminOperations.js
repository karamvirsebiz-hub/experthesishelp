"use client";

import { useCallback, useEffect, useState } from "react";
import {
  approveAdminExpert,
  assignAdminOrder,
  getAdminExperts,
  getAdminOrders,
  getAdminOrderAnalytics,
  getAdminRegisteredUsers,
  getAdminInquiries,
  generateAdminOrderOutline,
  setAdminOrderStatus,
  updateAdminUserRole,
} from "@/lib/api";
import AdminOrderCard from "@/components/admin/AdminOrderCard";

function dateRangeFor(days) {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

function formatRupees(paise = 0) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function formatTimestamp(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function PaymentTrend({ trend }) {
  const width = 780;
  const height = 220;
  const left = 54;
  const top = 14;
  const plotWidth = width - left - 18;
  const plotHeight = height - top - 34;
  const max = Math.max(...trend.flatMap((day) => [day.receivedPaise, day.pendingPaise]), 1);
  const pointsFor = (key) => trend.map((day, index) => {
    const x = trend.length < 2 ? left + plotWidth / 2 : left + index / (trend.length - 1) * plotWidth;
    const y = top + plotHeight - day[key] / max * plotHeight;
    return `${x},${y}`;
  }).join(" ");
  const labelStep = Math.max(1, Math.ceil(trend.length / 6));

  return (
    <div className="admin-chart-scroll">
      <svg className="admin-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily Cashfree received and pending amounts">
        {[0, 0.5, 1].map((fraction) => {
          const y = top + plotHeight * fraction;
          return (
            <g key={fraction}>
              <line x1={left} x2={width - 18} y1={y} y2={y} className="admin-chart-grid" />
              <text x={left - 7} y={y + 4} textAnchor="end" className="admin-chart-label">
                {formatRupees(max * (1 - fraction))}
              </text>
            </g>
          );
        })}
        <polyline points={pointsFor("receivedPaise")} className="admin-chart-line received" />
        <polyline points={pointsFor("pendingPaise")} className="admin-chart-line pending" />
        {trend.map((day, index) => {
          if (index % labelStep !== 0 && index !== trend.length - 1) return null;
          const x = trend.length < 2 ? left + plotWidth / 2 : left + index / (trend.length - 1) * plotWidth;
          return (
            <text key={day.date} x={x} y={height - 8} textAnchor="middle" className="admin-chart-label">
              {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                timeZone: "UTC",
              })}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function AdminOperations({ apiKey, mode = "operations" }) {
  const [orders, setOrders] = useState([]);
  const [paidInquiries, setPaidInquiries] = useState([]);
  const [experts, setExperts] = useState([]);
  const [users, setUsers] = useState({ items: [], total: 0, pages: 1, summary: null });
  const [userQuery, setUserQuery] = useState("");
  const [userRole, setUserRole] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [usersLoading, setUsersLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [range, setRange] = useState(() => dateRangeFor(30));
  const [rangePreset, setRangePreset] = useState("30");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [orderQuery, setOrderQuery] = useState("");

  const loadMarketplace = useCallback(async () => {
    const [orderData, expertData, inquiryData] = await Promise.all([
      getAdminOrders(apiKey, { limit: 100 }),
      getAdminExperts(apiKey),
      getAdminInquiries(apiKey, { limit: 100, status: "paid" }),
    ]);
    setOrders(orderData.items);
    setExperts(expertData.items);
    setPaidInquiries(inquiryData.items);
  }, [apiKey]);

  useEffect(() => {
    loadMarketplace()
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [loadMarketplace]);

  useEffect(() => {
    let active = true;
    setAnalyticsLoading(true);
    getAdminOrderAnalytics(apiKey, range)
      .then((result) => { if (active) setAnalytics(result); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setAnalyticsLoading(false); });
    return () => { active = false; };
  }, [apiKey, range]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setUsersLoading(true);
      getAdminRegisteredUsers(apiKey, {
        page: userPage,
        limit: 10,
        q: userQuery,
        role: userRole,
      })
        .then((result) => { if (active) setUsers(result); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setUsersLoading(false); });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [apiKey, userPage, userQuery, userRole]);

  async function runAction(id, action, successMessage) {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      await action();
      await loadMarketplace();
      if (successMessage) setNotice(successMessage);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  async function approve(profile, approved) {
    await runAction(
      profile._id,
      () => approveAdminExpert(apiKey, profile._id, approved),
      `${profile.user.name}'s profile ${approved ? "approved" : "approval revoked"}.`
    );
  }

  async function assign(orderId, expertId) {
    await runAction(orderId, () => assignAdminOrder(apiKey, orderId, expertId));
  }

  async function changeStatus(orderId, status) {
    await runAction(
      orderId,
      () => setAdminOrderStatus(apiKey, orderId, status),
      status === "delivered" ? "Feedback approved and released with the research outline." : "Revision requested from the expert."
    );
  }

  async function generateOutline(orderId) {
    await runAction(
      orderId,
      () => generateAdminOrderOutline(apiKey, orderId),
      "Research outline generated and released to the student."
    );
  }

  async function changeUserRole(account, role) {
    setBusyId(account._id);
    setError("");
    setNotice("");
    try {
      await updateAdminUserRole(apiKey, account._id, role);
      setNotice(`${account.name}'s role changed to ${role}.`);
      const result = await getAdminRegisteredUsers(apiKey, {
        page: userPage,
        limit: 10,
        q: userQuery,
        role: userRole,
      });
      setUsers(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  function chooseRange(days) {
    setRangePreset(String(days));
    setRange(dateRangeFor(days));
  }

  function updateRange(field, value) {
    if (!value) return;
    setRangePreset("custom");
    setRange((current) => ({ ...current, [field]: value }));
  }

  const summary = analytics?.summary;
  const accountSummary = users.summary;

  return (
    <div className="mt-6 grid gap-3.5">
      {mode !== "orders" && (
      <>
      <section className="admin-panel">
        <h2>Marketplace operations</h2>
        <p className="mb-0 mt-1 text-sm text-slate-500">
          Review experts, assign paid orders, manage account roles, and release completed feedback.
        </p>
      </section>
      {error && <div className="admin-error" role="alert">{error}</div>}
      {notice && <div className="admin-success" role="status">{notice}</div>}

      <div className="admin-range-bar">
        <div className="admin-range-presets" aria-label="Select date range">
          {[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]].map(([days, label]) => (
            <button type="button" className={rangePreset === days ? "active" : ""} key={days} onClick={() => chooseRange(Number(days))}>
              {label}
            </button>
          ))}
        </div>
        <label>From <input type="date" value={range.from} max={range.to} onChange={(event) => updateRange("from", event.target.value)} /></label>
        <label>To <input type="date" value={range.to} min={range.from} onChange={(event) => updateRange("to", event.target.value)} /></label>
      </div>

      <div className="admin-stat-grid admin-payment-stats">
        <article><span>Cashfree payments received</span><strong>{summary ? formatRupees(summary.paidAmountPaise) : analyticsLoading ? "Loading..." : "₹0"}</strong><small>{summary?.paidCount || 0} successful</small></article>
        <article><span>Pending amount</span><strong>{summary ? formatRupees(summary.pendingAmountPaise) : analyticsLoading ? "Loading..." : "₹0"}</strong><small>{summary?.pendingCount || 0} awaiting payment</small></article>
        <article><span>Scholars</span><strong>{summary?.studentCount ?? (analyticsLoading ? "..." : 0)}</strong><small>In selected period</small></article>
        <article><span>Failed payments</span><strong>{summary?.failedCount ?? (analyticsLoading ? "..." : 0)}</strong><small>In selected period</small></article>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-title">
          <h2>Payment trend</h2>
          <p>Cashfree payments by day for the selected date range.</p>
        </div>
        {analytics?.trend.length ? (
          <>
            <PaymentTrend trend={analytics.trend} />
            <div className="admin-chart-legend">
              <span><i className="received" />Received</span>
              <span><i className="pending" />Pending</span>
            </div>
          </>
        ) : <p className="admin-empty">{analyticsLoading ? "Loading payment history..." : "No payment activity for this range."}</p>}
        {!!summary?.orderStatuses?.length && (
          <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-500">
            {summary.orderStatuses.map((item) => (
              <span className="rounded-full bg-slate-100 px-3 py-1" key={item._id}>
                {item._id.replace("_", " ")} <strong className="text-slate-800">{item.count}</strong>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-title">
          <h2>Manage user accounts</h2>
          <p>Sign-in activity is tracked from this release; older accounts may not have recorded activity.</p>
        </div>
        <div className="admin-stat-grid admin-account-stats">
          {[
            ["Registered accounts", "registeredCount"],
            ["Users ever signed in", "loggedInUsers"],
            ["Successful sign-ins", "totalSignIns"],
            ["Students", "studentCount"],
            ["Experts", "expertCount"],
            ["Admins", "adminCount"],
          ].map(([label, key]) => (
            <article key={key}>
              <span>{label}</span>
              <strong>{accountSummary?.[key]?.toLocaleString("en-IN") ?? (usersLoading ? "..." : "0")}</strong>
            </article>
          ))}
        </div>
        <div className="admin-tools admin-account-tools">
          <input type="search" value={userQuery} onChange={(event) => { setUserPage(1); setUserQuery(event.target.value); }} placeholder="Search name or email..." />
          <select value={userRole} onChange={(event) => { setUserPage(1); setUserRole(event.target.value); }} aria-label="Filter users by role">
            <option value="">All roles</option>
            <option value="student">Students</option>
            <option value="expert">Experts</option>
            <option value="admin">Admins</option>
          </select>
          <span>{usersLoading ? "Loading accounts..." : `${users.total} matching accounts`}</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Name / Email</th><th>Role</th><th>Phone</th><th>University</th><th>Registered</th><th>Last sign-in</th><th>Sign-ins</th><th>Change role</th></tr></thead>
            <tbody>
              {users.items.map((account) => (
                <tr key={account._id}>
                  <td><strong>{account.name}</strong><small>{account.email}</small></td>
                  <td><span className={`admin-badge ${account.role}`}>{account.role}</span></td>
                  <td>{account.phone || "Not provided"}</td>
                  <td>{account.university || "Not provided"}</td>
                  <td>{new Date(account.createdAt).toLocaleDateString("en-IN")}</td>
                  <td>{formatTimestamp(account.lastLoginAt)}</td>
                  <td>{account.loginCount ?? 0}</td>
                  <td>
                    <select value={account.role} disabled={account.role === "admin" || busyId === account._id} onChange={(event) => changeUserRole(account, event.target.value)} aria-label={`Change role for ${account.name}`}>
                      <option value="student">Student</option>
                      <option value="expert">Expert</option>
                      <option value="admin" disabled>Admin (managed on server)</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!usersLoading && !users.items.length && <p className="admin-empty">No accounts match your search.</p>}
        </div>
        <div className="admin-pagination">
          <span>Page {users.page || userPage} of {users.pages || 1}</span>
          <div>
            <button disabled={userPage <= 1 || usersLoading} onClick={() => setUserPage((page) => page - 1)}>Previous</button>
            <button disabled={userPage >= (users.pages || 1) || usersLoading} onClick={() => setUserPage((page) => page + 1)}>Next</button>
          </div>
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-title">
          <h2>Expert profiles</h2>
          <p>Approve profiles before assigning paid orders.</p>
        </div>
        {experts.length ? (
          <div className="grid gap-3 pt-3">
            {experts.map((profile) => (
              <article className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4" key={profile._id}>
                <div>
                  <h3 className="m-0 text-base font-bold">{profile.user?.name || "Expert"}</h3>
                  <p className="mb-1 mt-1 text-sm text-slate-500">{profile.user?.email}</p>
                  <p className="mb-1 mt-2 text-sm"><strong>Qualifications:</strong> {profile.qualifications?.join(", ") || "Not provided"}</p>
                  <p className="m-0 text-sm"><strong>Subjects:</strong> {profile.subjects?.join(", ") || "Not provided"}</p>
                  {profile.bio && <p className="mb-0 mt-2 text-sm text-slate-600">{profile.bio}</p>}
                </div>
                <button className={profile.approved ? "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700" : "btn px-3 py-2 shadow-none"} disabled={busyId === profile._id} onClick={() => approve(profile, !profile.approved)}>
                  {profile.approved ? "Revoke approval" : "Approve expert"}
                </button>
              </article>
            ))}
          </div>
        ) : <p className="admin-empty">Submitted expert profiles will appear here for review.</p>}
      </section>
      </>
      )}

      {mode === "orders" && paidInquiries.length > 0 && (
        <section className="admin-panel">
          <div className="admin-panel-title">
            <h2>Paid thesis payments</h2>
            <p>Payments made directly for research topics; no admin approval is needed.</p>
          </div>
          <div className="grid gap-3 pt-3">
            {paidInquiries.map((inquiry) => (
              <article className="rounded-lg border border-slate-200 bg-slate-50 p-4" key={inquiry._id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <strong className="block text-slate-800">{inquiry.name}</strong>
                    <span className="text-sm text-slate-500">{inquiry.email}</span>
                    <p className="mb-0 mt-2 text-sm"><strong>Topic:</strong> {inquiry.details || "Not provided"}</p>
                    <p className="mb-0 mt-1 text-sm"><strong>Target:</strong> {inquiry.targetPages || 100} pages</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
                    {inquiry.researchPlan ? "Delivered" : "Generating"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="admin-panel p-0">
        <div className="admin-panel-title mx-5 flex items-center justify-between py-5">
          <div>
            <h2>Service orders</h2>
            <p>Assign paid orders and review feedback before releasing it.</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="search"
              aria-label="Search service orders"
              value={orderQuery}
              onChange={(event) => setOrderQuery(event.target.value)}
              placeholder="Search topic, student, or order ID..."
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
            />
            <select
              aria-label="Filter orders by status"
              value={orderStatus}
              onChange={(event) => setOrderStatus(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
            >
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="assigned">Assigned</option>
              <option value="in_review">In review</option>
              <option value="pending_approval">Pending approval</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600" onClick={() => loadMarketplace().catch((requestError) => setError(requestError.message))}>
              Refresh
            </button>
          </div>
        </div>
        {loading ? <p className="admin-empty">Loading service orders...</p> : orders.filter((order) => {
          if (orderStatus && order.status !== orderStatus) return false;
          if (!orderQuery.trim()) return true;
          const query = orderQuery.trim().toLowerCase();
          return [
            String(order._id),
            order.researchTopic,
            order.student?.name,
            order.student?.email,
            order.service?.title,
          ].some((value) => String(value || "").toLowerCase().includes(query));
        }).length ? (
          <div>
            {orders.filter((order) => {
              if (orderStatus && order.status !== orderStatus) return false;
              if (!orderQuery.trim()) return true;
              const query = orderQuery.trim().toLowerCase();
              return [
                String(order._id),
                order.researchTopic,
                order.student?.name,
                order.student?.email,
                order.service?.title,
              ].some((value) => String(value || "").toLowerCase().includes(query));
            }).map((order) => (
              <div key={order._id}>
                <div className="grid gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:grid-cols-2">
                  <label className="l">
                    Assign approved expert
                    <select
                      className="mt-1 normal-case tracking-normal"
                      value={order.assignedExpert?._id || ""}
                      onChange={(event) => event.target.value && assign(order._id, event.target.value)}
                      disabled={busyId === order._id || order.payment?.status !== "paid"}
                    >
                      <option value="">Unassigned</option>
                      {experts.filter((profile) => profile.approved).map((profile) => (
                        <option key={profile.user._id} value={profile.user._id}>{profile.user.name}</option>
                      ))}
                    </select>
                  </label>
                  {order.status === "pending_approval" && (
                    <div className="flex flex-wrap items-end gap-2 text-sm text-slate-600">
                      Research outline delivery is automatic after payment. No admin approval is required.
                    </div>
                  )}
                  {order.payment?.status === "paid" && !["delivered", "cancelled"].includes(order.status) && (
                    <div className="flex flex-wrap items-end gap-2">
                      <button
                        className="btn px-3 py-2 shadow-none"
                        disabled={busyId === order._id}
                        onClick={() => generateOutline(order._id)}
                      >
                        {busyId === order._id ? "Generating outline..." : "Generate & deliver outline"}
                      </button>
                    </div>
                  )}
                  <div className="text-sm text-slate-600">
                    <strong className="block text-slate-800">{order.student?.name}</strong>
                    <span>{order.student?.email}</span>
                    {order.assignedExpert && <span className="block">Expert: {order.assignedExpert.name}</span>}
                  </div>
                </div>
                <AdminOrderCard order={order} apiKey={apiKey} />
              </div>
            ))}
          </div>
        ) : <p className="admin-empty">New service orders will appear here.</p>}
      </section>
    </div>
  );
}
