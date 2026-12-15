"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Brand from "@/components/Brand";
import {
  getAdminNotificationCounts,
  getAdminStats,
  getAdminInquiries,
  getAdminInquiry,
  getAdminPaymentAnalytics,
  getAdminCustomers,
  getAdminRegisteredUsers,
  updateInquiryStatus,
  replyToAdminInquiry,
  getAdminSetupStatus,
  registerAdminAccount,
  loginAdminAccount,
  restoreAdminSession,
  logoutAdminAccount,
  clearAdminSession,
  requestPasswordReset,
} from "@/lib/api";
import PricingManager from "@/components/admin/PricingManager";
import ServiceManager from "@/components/admin/ServiceManager";
import AdminOperations from "@/components/admin/AdminOperations";

const navItems = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "inquiries", label: "Inquiries", icon: "◫" },
  { id: "payments", label: "Payments", icon: "$" },
  { id: "customers", label: "Customers", icon: "♙" },
  { id: "accounts", label: "Registered users", icon: "◎" },
  { id: "orders", label: "Service orders", icon: "□" },
  { id: "operations", label: "Operations", icon: "▣" },
  { id: "pricing", label: "Pricing", icon: "¢" },
  { id: "services", label: "Services", icon: "◇" },
];

const pageTitles = {
  overview: "Overview",
  inquiries: "Inquiries",
  payments: "Payments",
  customers: "Customers",
  accounts: "Registered users",
  orders: "Service orders",
  operations: "Operations",
  pricing: "Pricing",
  services: "Services",
};

const statusLabels = {
  new: "New",
  contacted: "Contacted",
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  cancelled: "Cancelled",
};

const notificationStorageKeys = {
  inquiries: "scholaredge_admin_seen_inquiries",
  accounts: "scholaredge_admin_seen_accounts",
};
const oldestObjectId = "000000000000000000000000";

function dateRangeFor(days) {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

function formatCurrency(currency, amount) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString()}`;
  }
}

function PaymentTrend({ trend, currency }) {
  const width = 800;
  const height = 260;
  const left = 54;
  const right = 18;
  const top = 18;
  const bottom = 38;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const values = trend.flatMap((day) => [
    day.received[currency]?.amount || 0,
    day.pending[currency]?.amount || 0,
  ]);
  const max = Math.max(...values, 1);
  const point = (value, index) => {
    const x = trend.length < 2 ? left + plotWidth / 2 : left + (index / (trend.length - 1)) * plotWidth;
    const y = top + plotHeight - (value / max) * plotHeight;
    return `${x},${y}`;
  };
  const received = trend.map((day, index) => point(day.received[currency]?.amount || 0, index)).join(" ");
  const pending = trend.map((day, index) => point(day.pending[currency]?.amount || 0, index)).join(" ");
  const labelStep = Math.max(1, Math.ceil(trend.length / 6));

  return (
    <div className="admin-chart-scroll">
      <svg className="admin-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${currency} received and pending payment trend`}>
        {[0, 0.5, 1].map((fraction) => {
          const y = top + plotHeight * fraction;
          return (
            <g key={fraction}>
              <line x1={left} x2={width - right} y1={y} y2={y} className="admin-chart-grid" />
              <text x={left - 8} y={y + 4} textAnchor="end" className="admin-chart-label">
                {formatCurrency(currency, max * (1 - fraction))}
              </text>
            </g>
          );
        })}
        <polyline points={received} className="admin-chart-line received" />
        <polyline points={pending} className="admin-chart-line pending" />
        {trend.map((day, index) => {
          if (index % labelStep !== 0 && index !== trend.length - 1) return null;
          const x = trend.length < 2 ? left + plotWidth / 2 : left + (index / (trend.length - 1)) * plotWidth;
          return (
            <text key={day.date} x={x} y={height - 10} textAnchor="middle" className="admin-chart-label">
              {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function ActivityTrend({ trend }) {
  const width = 800;
  const height = 190;
  const left = 38;
  const right = 18;
  const top = 16;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...trend.map((day) => day.customers), 1);
  const points = trend.map((day, index) => {
    const x = trend.length < 2 ? left + plotWidth / 2 : left + (index / (trend.length - 1)) * plotWidth;
    const y = top + plotHeight - (day.customers / max) * plotHeight;
    return `${x},${y}`;
  }).join(" ");
  const labelStep = Math.max(1, Math.ceil(trend.length / 6));

  return (
    <div className="admin-chart-scroll">
      <svg className="admin-chart activity" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily unique customer activity">
        <line x1={left} x2={width - right} y1={top + plotHeight} y2={top + plotHeight} className="admin-chart-grid" />
        <polyline points={points} className="admin-chart-line customers" />
        {trend.map((day, index) => {
          if (index % labelStep !== 0 && index !== trend.length - 1) return null;
          const x = trend.length < 2 ? left + plotWidth / 2 : left + (index / (trend.length - 1)) * plotWidth;
          return (
            <text key={day.date} x={x} y={height - 8} textAnchor="middle" className="admin-chart-label">
              {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function AdminPage() {
  const [apiKey, setApiKey] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [active, setActive] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState({ byStatus: [], revenueByCurrency: [] });
  const [inquiries, setInquiries] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [analytics, setAnalytics] = useState(null);
  const [customers, setCustomers] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [accounts, setAccounts] = useState({ items: [], total: 0, page: 1, pages: 1, summary: null });
  const [dateRange, setDateRange] = useState(() => dateRangeFor(30));
  const [rangePreset, setRangePreset] = useState("30");
  const [chartCurrency, setChartCurrency] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [inquiryReply, setInquiryReply] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountQuery, setAccountQuery] = useState("");
  const [accountRole, setAccountRole] = useState("");
  const [accountPage, setAccountPage] = useState(1);
  const [unreadNotifications, setUnreadNotifications] = useState({ inquiries: 0, accounts: 0 });
  const notificationLatestIds = useRef({ inquiries: "", accounts: "" });
  const pendingNotificationReads = useRef(new Set());
  const notificationPoll = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    restoreAdminSession()
      .then((user) => {
        if (active && user) setLoggedIn(true);
      })
      .catch(() => clearAdminSession());
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getAdminSetupStatus()
      .then((available) => {
        if (active) setSetupAvailable(available);
      })
      .catch(() => {
        if (active) setSetupAvailable(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loggedIn) return;
    loadData();
  }, [loggedIn, apiKey, page, status, query]);

  useEffect(() => {
    if (!loggedIn) return;
    loadPaymentAnalytics();
  }, [loggedIn, apiKey, dateRange.from, dateRange.to]);

  useEffect(() => {
    if (!loggedIn) return;
    loadCustomers();
  }, [loggedIn, apiKey, dateRange.from, dateRange.to, customerPage, customerQuery]);

  useEffect(() => {
    if (!loggedIn) return;
    loadAccounts();
  }, [loggedIn, apiKey, accountPage, accountQuery, accountRole]);

  useEffect(() => {
    if (!loggedIn) return undefined;
    let active = true;
    let polling = false;

    async function refreshNotifications() {
      if (polling) return;
      polling = true;
      const inquiriesAfter = localStorage.getItem(notificationStorageKeys.inquiries);
      const accountsAfter = localStorage.getItem(notificationStorageKeys.accounts);
      try {
        const result = await getAdminNotificationCounts(apiKey, { inquiriesAfter, accountsAfter });
        if (!active) return;

        const nextUnread = { inquiries: 0, accounts: 0 };
        for (const kind of Object.keys(notificationStorageKeys)) {
          const cursor = kind === "inquiries" ? inquiriesAfter : accountsAfter;
          const latestId = result[kind].latestId;
          const wasOpened = pendingNotificationReads.current.has(kind);
          const initialize = !cursor;
          if (initialize || wasOpened) {
            localStorage.setItem(notificationStorageKeys[kind], latestId || oldestObjectId);
            pendingNotificationReads.current.delete(kind);
          } else {
            nextUnread[kind] = result[kind].unreadCount;
          }
          notificationLatestIds.current[kind] = latestId;
        }
        setUnreadNotifications(nextUnread);
      } catch (requestError) {
        if (active) {
          setError(requestError.message);
          if (requestError.message === "Unauthorized" || requestError.message === "Authentication required") {
            clearAdminSession();
            setLoggedIn(false);
          }
        }
      } finally {
        polling = false;
      }
    }

    notificationPoll.current = refreshNotifications;
    refreshNotifications();
    const timer = window.setInterval(refreshNotifications, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
      if (notificationPoll.current === refreshNotifications) notificationPoll.current = null;
    };
  }, [loggedIn, apiKey]);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [statsData, inquiryData] = await Promise.all([
        getAdminStats(apiKey),
        getAdminInquiries(apiKey, { page, limit: 20, q: query, status }),
      ]);
      setStats(statsData);
      setInquiries(inquiryData);
    } catch (err) {
      setError(err.message);
      if (err.message === "Unauthorized") {
        clearAdminSession();
        setLoggedIn(false);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadPaymentAnalytics() {
    setAnalyticsLoading(true);
    setError("");
    try {
      setAnalytics(await getAdminPaymentAnalytics(apiKey, dateRange));
    } catch (err) {
      setError(err.message);
      if (err.message === "Unauthorized") {
        clearAdminSession();
        setLoggedIn(false);
      }
    } finally {
      setAnalyticsLoading(false);
    }
  }

  async function loadCustomers() {
    setCustomersLoading(true);
    setError("");
    try {
      setCustomers(await getAdminCustomers(apiKey, {
        ...dateRange,
        page: customerPage,
        limit: 20,
        q: customerQuery,
      }));
    } catch (err) {
      setError(err.message);
      if (err.message === "Unauthorized") {
        clearAdminSession();
        setLoggedIn(false);
      }
    } finally {
      setCustomersLoading(false);
    }
  }

  async function loadAccounts() {
    setAccountsLoading(true);
    setError("");
    try {
      setAccounts(await getAdminRegisteredUsers(apiKey, {
        page: accountPage,
        limit: 20,
        q: accountQuery,
        role: accountRole,
      }));
    } catch (err) {
      setError(err.message);
      if (err.message === "Unauthorized") {
        clearAdminSession();
        setLoggedIn(false);
      }
    } finally {
      setAccountsLoading(false);
    }
  }

  function chooseRange(days) {
    setRangePreset(String(days));
    setDateRange(dateRangeFor(days));
    setCustomerPage(1);
  }

  async function login(event) {
    event.preventDefault();
    setAuthBusy(true);
    setError("");
    setAuthMessage("");
    try {
      await loginAdminAccount({ email: loginEmail, password: loginPassword });
      setApiKey("");
      setLoggedIn(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function registerAdmin(event) {
    event.preventDefault();
    setAuthBusy(true);
    setError("");
    setAuthMessage("");
    try {
      await registerAdminAccount({
        name: adminName,
        email: loginEmail,
        password: loginPassword,
      });
      setApiKey("");
      setLoggedIn(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function requestAdminPasswordReset(event) {
    event.preventDefault();
    setAuthBusy(true);
    setError("");
    setAuthMessage("");
    try {
      const result = await requestPasswordReset(loginEmail);
      setAuthMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    try {
      await logoutAdminAccount();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoggedIn(false);
      setApiKey("");
      setLoginPassword("");
    }
  }

  function markNotificationsRead(kind) {
    pendingNotificationReads.current.add(kind);
    setUnreadNotifications((current) => ({ ...current, [kind]: 0 }));
    notificationPoll.current?.();
  }

  function updateDateRange(field, value) {
    if (!value) return;
    setRangePreset("custom");
    setDateRange((current) => ({ ...current, [field]: value }));
    setCustomerPage(1);
  }

  async function openInquiry(id) {
    setLoading(true);
    setError("");
    try {
      setSelected(await getAdminInquiry(apiKey, id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function changeStatus(id, nextStatus) {
    setLoading(true);
    setError("");
    try {
      const updated = await updateInquiryStatus(apiKey, id, nextStatus);
      setSelected(updated);
      await Promise.all([loadData(), loadPaymentAnalytics()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendInquiryReply(event) {
    event.preventDefault();
    if (!selected || !inquiryReply.trim()) return;
    setReplyBusy(true);
    setError("");
    try {
      const updated = await replyToAdminInquiry(apiKey, selected._id, inquiryReply);
      setSelected(updated);
      setInquiryReply("");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setReplyBusy(false);
    }
  }

  const statusCounts = useMemo(
    () =>
      Object.keys(statusLabels).reduce((result, key) => {
        result[key] = stats.byStatus.find((item) => item._id === key)?.count || 0;
        return result;
      }, {}),
    [stats.byStatus]
  );
  const currencies = useMemo(() => {
    const values = [
      ...(analytics?.summary.paidByCurrency || []),
      ...(analytics?.summary.pendingByCurrency || []),
    ].map((item) => item._id);
    return [...new Set(values)].sort();
  }, [analytics]);

  useEffect(() => {
    if (currencies.length && !currencies.includes(chartCurrency)) {
      setChartCurrency(currencies[0]);
    }
  }, [currencies, chartCurrency]);

  if (!loggedIn) {
    const isForgotPassword = forgotPassword && !setupMode;
    const submitHandler = setupMode ? registerAdmin : isForgotPassword ? requestAdminPasswordReset : login;
    return (
      <main className="admin-login">
        <form className="admin-login-card" onSubmit={submitHandler}>
          <Brand className="lg admin-logo" />
          <h1>{setupMode ? "Create first admin" : isForgotPassword ? "Reset your password" : "Admin sign in"}</h1>
          <p>{setupMode ? "Create the first admin account for this dashboard." : isForgotPassword ? "Enter your admin email and we will email a secure reset link." : "Sign in with your admin account email and password."}</p>
          {error && <div className="admin-error">{error}</div>}
          {authMessage && <div className="admin-success" role="status">{authMessage}</div>}
          {setupMode && (
            <>
              <label className="l" htmlFor="admin-name">Full name</label>
              <input id="admin-name" value={adminName} onChange={(event) => setAdminName(event.target.value)} minLength={2} maxLength={100} autoComplete="name" required />
            </>
          )}
          <label className="l" htmlFor="admin-email">Admin email</label>
          <input id="admin-email" type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} autoComplete="email" required />
          {!isForgotPassword && (
            <>
              <label className="l" htmlFor="admin-password">Password</label>
              <div className="password-input-wrap">
                <input id="admin-password" type={showLoginPassword ? "text" : "password"} value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} minLength={setupMode ? 12 : 1} maxLength={128} autoComplete={setupMode ? "new-password" : "current-password"} required />
                <button type="button" className="password-visibility-button" aria-label={showLoginPassword ? "Hide password" : "Show password"} onClick={() => setShowLoginPassword((visible) => !visible)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showLoginPassword && <path d="m3 3 18 18" />}</svg>
                </button>
              </div>
              {setupMode && <small className="admin-password-help">Use at least 12 characters.</small>}
            </>
          )}
          <button className="btn admin-login-button" type="submit" disabled={authBusy}>
            {authBusy ? "Please wait..." : setupMode ? "Create admin" : isForgotPassword ? "Send reset link" : "Sign in"}
          </button>
          {setupAvailable && (
            <button className="admin-auth-link" type="button" onClick={() => { setSetupMode((value) => !value); setForgotPassword(false); setError(""); setAuthMessage(""); }}>
              {setupMode ? "Back to sign in" : "Create first admin"}
            </button>
          )}
          {!setupMode && (
            <button className="admin-auth-link" type="button" onClick={() => { setForgotPassword((value) => !value); setError(""); setAuthMessage(""); }}>
              {isForgotPassword ? "Back to sign in" : "Forgot password?"}
            </button>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <button
        className="admin-mobile-bar"
        onClick={() => setSidebarOpen(true)}
        aria-label="Open navigation"
      >
        ☰
      </button>
      {sidebarOpen && (
        <button
          className="admin-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="admin-brand">
          <Brand />
          <button className="admin-sidebar-close" onClick={() => setSidebarOpen(false)}>×</button>
        </div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={active === item.id ? "active" : ""}
              onClick={() => {
                setActive(item.id);
                setSelected(null);
                setSidebarOpen(false);
                if (item.id === "inquiries") {
                  markNotificationsRead(item.id);
                  loadData();
                }
                if (item.id === "accounts") {
                  markNotificationsRead(item.id);
                  loadAccounts();
                }
              }}
            >
              <span>{item.icon}</span>
              {item.label}
              {(item.id === "inquiries" || item.id === "accounts") && unreadNotifications[item.id] > 0 && (
                <b>{unreadNotifications[item.id] > 99 ? "99+" : unreadNotifications[item.id]}</b>
              )}
            </button>
          ))}
        </nav>
        <button className="admin-logout" onClick={logout}>↪ Sign out</button>
      </aside>

      <section className="admin-content">
        <header className="admin-header">
          <div>
            <span>ScholarEdge workspace</span>
            <h1>{pageTitles[active]}</h1>
          </div>
          <button className="admin-profile" title="Signed in admin">A</button>
        </header>

        {error && <div className="admin-error">{error}</div>}

        {active === "overview" ? (
          <>
            <div className="admin-stat-grid">
              <article>
                <span>Total inquiries</span>
                <strong>{inquiries.total}</strong>
                <small>All submitted requests</small>
              </article>
              <article>
                <span>New</span>
                <strong>{statusCounts.new}</strong>
                <small>Awaiting review</small>
              </article>
              <article>
                <span>Paid</span>
                <strong>{statusCounts.paid}</strong>
                <small>Completed payments</small>
              </article>
              <article>
                <span>Revenue entries</span>
                <strong>{stats.revenueByCurrency.length}</strong>
                <small>Currency totals</small>
              </article>
            </div>

            <div className="admin-overview-grid">
              <section className="admin-panel">
                <div className="admin-panel-title">
                  <h2>Status distribution</h2>
                </div>
                <div className="admin-status-list">
                  {Object.entries(statusLabels).map(([key, label]) => (
                    <div key={key}>
                      <span><i className={`status-dot ${key}`} />{label}</span>
                      <strong>{statusCounts[key]}</strong>
                    </div>
                  ))}
                </div>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-title">
                  <h2>Revenue</h2>
                </div>
                {stats.revenueByCurrency.length ? (
                  <div className="admin-revenue-list">
                    {stats.revenueByCurrency.map((item) => (
                      <div key={item._id}>
                        <span>{item._id}</span>
                        <strong>{Number(item.revenue || 0).toLocaleString()}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">No paid revenue recorded yet.</p>
                )}
              </section>
            </div>
          </>
        ) : active === "inquiries" ? (
          <section className="admin-panel admin-table-panel">
            <div className="admin-tools">
              <input
                type="search"
                placeholder="Search name, email or service..."
                value={query}
                onChange={(event) => {
                  setPage(1);
                  setQuery(event.target.value);
                }}
              />
              <select
                value={status}
                onChange={(event) => {
                  setPage(1);
                  setStatus(event.target.value);
                }}
              >
                <option value="">All statuses</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Scholar</th>
                    <th>Service</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiries.items.map((item) => (
                    <tr key={item._id} onClick={() => openInquiry(item._id)}>
                      <td>
                        <strong>{item.name}</strong>
                        <small>{item.email}</small>
                      </td>
                      <td>{item.service}</td>
                      <td>{item.currency} {item.total?.toLocaleString()}</td>
                      <td>
                        <span className={`admin-badge ${item.status}`}>
                          {item.status === "paid" && item.researchPlan
                            ? "Delivered"
                            : item.status === "paid"
                              ? "Generating"
                              : statusLabels[item.status] || item.status}
                        </span>
                      </td>
                      <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!loading && !inquiries.items.length && (
                <p className="admin-empty">No inquiries found.</p>
              )}
            </div>

            <div className="admin-pagination">
              <span>Page {inquiries.page} of {inquiries.pages || 1}</span>
              <div>
                <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
                <button disabled={page >= inquiries.pages} onClick={() => setPage((value) => value + 1)}>Next</button>
              </div>
            </div>
          </section>
        ) : active === "payments" ? (
          <>
            <div className="admin-range-bar">
              <div className="admin-range-presets" aria-label="Select date range">
                {[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]].map(([days, label]) => (
                  <button
                    key={days}
                    className={rangePreset === days ? "active" : ""}
                    onClick={() => chooseRange(Number(days))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>From <input type="date" value={dateRange.from} max={dateRange.to} onChange={(event) => updateDateRange("from", event.target.value)} /></label>
              <label>To <input type="date" value={dateRange.to} min={dateRange.from} onChange={(event) => updateDateRange("to", event.target.value)} /></label>
            </div>

            <div className="admin-stat-grid admin-payment-stats">
              <article>
                <span>Payments received</span>
                <div className="admin-amount-list">
                  {analytics?.summary.paidByCurrency.length ? analytics.summary.paidByCurrency.map((item) => (
                    <strong key={item._id}>{formatCurrency(item._id, item.amount)}</strong>
                  )) : <strong>{analyticsLoading ? "Loading..." : "—"}</strong>}
                </div>
                <small>{analytics?.summary.paidCount || 0} successful payments</small>
              </article>
              <article>
                <span>Pending amount</span>
                <div className="admin-amount-list">
                  {analytics?.summary.pendingByCurrency.length ? analytics.summary.pendingByCurrency.map((item) => (
                    <strong key={item._id}>{formatCurrency(item._id, item.amount)}</strong>
                  )) : <strong>{analyticsLoading ? "Loading..." : "—"}</strong>}
                </div>
                <small>{analytics?.summary.pendingCount || 0} unpaid inquiries</small>
              </article>
              <article>
                <span>Active customers</span>
                <strong>{analytics?.summary.customerCount ?? (analyticsLoading ? "..." : 0)}</strong>
                <small>Unique emails in selected period</small>
              </article>
              <article>
                <span>Inquiries received</span>
                <strong>{analytics?.summary.inquiryCount ?? (analyticsLoading ? "..." : 0)}</strong>
                <small>Requests in selected period</small>
              </article>
            </div>

            <section className="admin-panel admin-graph-panel">
              <div className="admin-panel-title admin-graph-title">
                <div>
                  <h2>Payment trend</h2>
                  <p>Received by payment date · pending by inquiry date</p>
                </div>
                {currencies.length > 0 && (
                  <select value={chartCurrency} onChange={(event) => setChartCurrency(event.target.value)} aria-label="Chart currency">
                    {currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                  </select>
                )}
              </div>
              {analytics?.trend.length && currencies.length ? (
                <>
                  <PaymentTrend trend={analytics.trend} currency={chartCurrency || currencies[0]} />
                  <div className="admin-chart-legend">
                    <span><i className="received" />Received</span>
                    <span><i className="pending" />Pending</span>
                  </div>
                </>
              ) : (
                <p className="admin-empty">{analyticsLoading ? "Loading payment history..." : "No payment activity for this date range."}</p>
              )}
            </section>

            <section className="admin-panel admin-activity-panel">
              <div className="admin-panel-title">
                <h2>Customer activity</h2>
                <p>Daily unique customers and inquiry volume over the selected dates.</p>
              </div>
              {analytics?.trend.length ? (
                <>
                  <ActivityTrend trend={analytics.trend} />
                  <div className="admin-activity-totals">
                    <span><i className="customers" />Daily unique customers</span>
                    <span>Total inquiries: <strong>{analytics.summary.inquiryCount}</strong></span>
                  </div>
                </>
              ) : (
                <p className="admin-empty">{analyticsLoading ? "Loading customer activity..." : "No activity for this date range."}</p>
              )}
            </section>
          </>
        ) : active === "customers" ? (
          <>
            <div className="admin-range-bar">
              <div className="admin-range-presets" aria-label="Select date range">
                {[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]].map(([days, label]) => (
                  <button
                    key={days}
                    className={rangePreset === days ? "active" : ""}
                    onClick={() => chooseRange(Number(days))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>From <input type="date" value={dateRange.from} max={dateRange.to} onChange={(event) => updateDateRange("from", event.target.value)} /></label>
              <label>To <input type="date" value={dateRange.to} min={dateRange.from} onChange={(event) => updateDateRange("to", event.target.value)} /></label>
            </div>

            <section className="admin-panel admin-table-panel">
              <div className="admin-tools">
                <input
                  type="search"
                  placeholder="Search customer name or email..."
                  value={customerQuery}
                  onChange={(event) => {
                    setCustomerPage(1);
                    setCustomerQuery(event.target.value);
                  }}
                />
                <span className="admin-customer-total">
                  {customersLoading ? "Loading customers..." : `${customers.total} unique customers`}
                </span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Inquiries</th>
                      <th>Paid inquiries</th>
                      <th>Latest status</th>
                      <th>Last active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.items.map((customer) => (
                      <tr key={customer._id}>
                        <td><strong>{customer.name}</strong><small>{customer.email}</small></td>
                        <td>{customer.inquiryCount}</td>
                        <td>{customer.paidCount}</td>
                        <td><span className={`admin-badge ${customer.latestStatus}`}>{statusLabels[customer.latestStatus] || customer.latestStatus}</span></td>
                        <td>{new Date(customer.lastInquiryAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!customersLoading && !customers.items.length && <p className="admin-empty">No customers found for this date range.</p>}
              </div>
              <div className="admin-pagination">
                <span>Page {customers.page} of {customers.pages || 1}</span>
                <div>
                  <button disabled={customerPage <= 1} onClick={() => setCustomerPage((value) => value - 1)}>Previous</button>
                  <button disabled={customerPage >= customers.pages} onClick={() => setCustomerPage((value) => value + 1)}>Next</button>
                </div>
              </div>
            </section>
          </>
        ) : active === "accounts" ? (
          <section className="admin-panel admin-table-panel">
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
                  <strong>{accounts.summary?.[key]?.toLocaleString("en-IN") ?? (accountsLoading ? "..." : "0")}</strong>
                </article>
              ))}
            </div>
            <p className="admin-empty">Sign-in history is tracked from this release; older accounts may not have recorded activity.</p>
            <div className="admin-tools admin-account-tools">
              <input
                type="search"
                placeholder="Search name or email..."
                value={accountQuery}
                onChange={(event) => {
                  setAccountPage(1);
                  setAccountQuery(event.target.value);
                }}
              />
              <select
                value={accountRole}
                onChange={(event) => {
                  setAccountPage(1);
                  setAccountRole(event.target.value);
                }}
                aria-label="Filter registered users by role"
              >
                <option value="">All roles</option>
                <option value="student">Students</option>
                <option value="expert">Experts</option>
                <option value="admin">Admins</option>
              </select>
              <span>{accountsLoading ? "Loading accounts..." : `${accounts.total} matching accounts`}</span>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name / Email</th>
                    <th>Role</th>
                    <th>Phone</th>
                    <th>University</th>
                    <th>Registered</th>
                    <th>Last sign-in</th>
                    <th>Sign-ins</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.items.map((account) => (
                    <tr key={account._id}>
                      <td><strong>{account.name}</strong><small>{account.email}</small></td>
                      <td><span className={`admin-badge ${account.role}`}>{account.role}</span></td>
                      <td>{account.phone || "Not provided"}</td>
                      <td>{account.university || "Not provided"}</td>
                      <td>{new Date(account.createdAt).toLocaleDateString("en-IN")}</td>
                      <td>{account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleString("en-IN") : "Not recorded"}</td>
                      <td>{account.loginCount ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!accountsLoading && !accounts.items.length && <p className="admin-empty">No registered users match your search.</p>}
            </div>
            <div className="admin-pagination">
              <span>Page {accounts.page} of {accounts.pages || 1}</span>
              <div>
                <button disabled={accountPage <= 1 || accountsLoading} onClick={() => setAccountPage((value) => value - 1)}>Previous</button>
                <button disabled={accountPage >= accounts.pages || accountsLoading} onClick={() => setAccountPage((value) => value + 1)}>Next</button>
              </div>
            </div>
          </section>
        ) : active === "operations" ? (
          <AdminOperations apiKey={apiKey} mode="operations" />
        ) : active === "orders" ? (
          <AdminOperations apiKey={apiKey} mode="orders" />
        ) : active === "pricing" ? (
          <PricingManager apiKey={apiKey} />
        ) : (
          <ServiceManager apiKey={apiKey} />
        )}
      </section>

      {selected && (
        <div className="admin-modal-backdrop" onClick={() => setSelected(null)}>
          <aside className="admin-detail" onClick={(event) => event.stopPropagation()}>
            <div className="admin-detail-header">
              <div>
                <span>Inquiry details</span>
                <h2>{selected.name}</h2>
              </div>
              <button onClick={() => setSelected(null)}>×</button>
            </div>
            <dl className="admin-detail-grid">
              <div><dt>Email</dt><dd>{selected.email}</dd></div>
              <div><dt>Phone</dt><dd>{selected.phone || "Not provided"}</dd></div>
              <div><dt>Service</dt><dd>{selected.service}</dd></div>
              {selected.packageName && <div><dt>Package</dt><dd>{selected.packageName}</dd></div>}
              <div><dt>Subject</dt><dd>{selected.subject}</dd></div>
              {!selected.packageId && <div><dt>Level</dt><dd>{selected.level}</dd></div>}
              {!selected.packageId && <div><dt>Turnaround</dt><dd>{selected.turnaround}</dd></div>}
              <div><dt>Deadline</dt><dd>{selected.deadline || "Not provided"}</dd></div>
              <div><dt>Amount</dt><dd>{selected.currency} {selected.total?.toLocaleString()}</dd></div>
            </dl>
            <div className="admin-detail-details">
              <span>Project details</span>
              <p>{selected.details || "No additional details provided."}</p>
            </div>
            <section className="admin-inquiry-replies">
              <h3>Conversation</h3>
              {selected.replies?.length ? selected.replies.map((reply, index) => (
                <article key={`${selected._id}-${reply.createdAt}-${index}`}>
                  <strong>{reply.sender?.name || reply.senderName}</strong>
                  <time>{new Date(reply.createdAt).toLocaleString()}</time>
                  <p>{reply.text}</p>
                </article>
              )) : <p>No replies yet.</p>}
              <form onSubmit={sendInquiryReply}>
                <label htmlFor="admin-inquiry-reply">Reply to customer</label>
                <textarea id="admin-inquiry-reply" value={inquiryReply} onChange={(event) => setInquiryReply(event.target.value)} maxLength={3000} required />
                <button className="btn" type="submit" disabled={replyBusy || !inquiryReply.trim()}>
                  {replyBusy ? "Sending..." : "Send reply"}
                </button>
              </form>
            </section>
            {selected.status === "paid" && (
              <div className="admin-success" role="status">
                {selected.researchPlan
                  ? "Payment received. Research outline delivered."
                  : "Payment received. Research outline is generating automatically. No admin approval is required."}
              </div>
            )}
            {selected.status !== "paid" && (
              <label className="admin-status-update">
                <span>Update status</span>
                <select
                  value={selected.status}
                  onChange={(event) => changeStatus(selected._id, event.target.value)}
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="awaiting_payment">Awaiting payment</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
