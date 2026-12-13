"use client";

import { useState } from "react";
import { loginAccount, registerAccount, requestPasswordReset } from "@/lib/api";

export default function AuthPanel({ onAuthenticated, onClose, modal = false }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "forgot") {
        const result = await requestPasswordReset(email);
        setMessage(result.message);
      } else {
        const result = mode === "register"
          ? await registerAccount({ name, email, password })
          : await loginAccount({ email, password });
        onAuthenticated(result.user);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form className={`dashboard-auth-card${modal ? " auth-modal-card" : ""}`} onSubmit={submit}>
      <a className="lg dashboard-logo" href="/">Scholar<span>Edge</span></a>
      <p className="dashboard-eyebrow">Scholar workspace</p>
      <h1 id={modal ? "auth-modal-title" : undefined}>{mode === "login" ? "Welcome back" : mode === "forgot" ? "Reset your password" : "Create your account"}</h1>
      <p className="sub">{mode === "forgot" ? "Enter your email and we will send a secure password reset link." : "Book coaching, track your work, and communicate with your expert."}</p>
      {error && <div className="dashboard-error" role="alert">{error}</div>}
      {message && <div className="dashboard-success" role="status">{message}</div>}
      {mode === "register" && (
        <label className="dashboard-field">
          Full name
          <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required autoComplete="name" />
        </label>
      )}
      <label className="dashboard-field">
        Email
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={160} required autoComplete="email" />
      </label>
      {mode !== "forgot" && (
        <label className="dashboard-field">
          Password
          <span className="password-input-wrap">
            <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === "register" ? 12 : 1} maxLength={128} required autoComplete={mode === "register" ? "new-password" : "current-password"} />
            <button type="button" className="password-visibility-button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword && <path d="m3 3 18 18" />}</svg>
            </button>
          </span>
          {mode === "register" && <small>Use at least 12 characters.</small>}
        </label>
      )}
      <button className="btn dashboard-submit" type="submit" disabled={busy}>
        {busy ? "Please wait..." : mode === "login" ? "Sign in" : mode === "forgot" ? "Send reset link" : "Create account"}
      </button>
      {mode === "login" && <button className="dashboard-link-button" type="button" onClick={() => { setError(""); setMessage(""); setMode("forgot"); }}>Forgot password?</button>}
      <button className="dashboard-link-button" type="button" onClick={() => { setError(""); setMessage(""); setMode(mode === "register" ? "login" : "register"); }}>
        {mode === "register" ? "Already have an account? Sign in" : mode === "forgot" ? "Back to sign in" : "New to ScholarEdge? Create an account"}
      </button>
      <p className="dashboard-integrity-note">ScholarEdge provides coaching, editing, and feedback. We do not write work for submission.</p>
    </form>
  );

  if (modal) {
    return (
      <div
        className="auth-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
          <button className="auth-modal-close" type="button" aria-label="Close sign in dialog" onClick={onClose}>×</button>
          {form}
        </section>
      </div>
    );
  }

  return <main className="dashboard-auth">{form}</main>;
}
