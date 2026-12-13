"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { resetPassword } from "@/lib/api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await resetPassword(token, password);
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard-auth">
      <form className="dashboard-auth-card" onSubmit={submit}>
        <a className="lg dashboard-logo" href="/">Scholar<span>Edge</span></a>
        <p className="dashboard-eyebrow">Account security</p>
        <h1>Choose a new password</h1>
        {!token && <div className="dashboard-error" role="alert">This reset link is invalid. Request a new password reset link.</div>}
        {error && <div className="dashboard-error" role="alert">{error}</div>}
        {message && <div className="dashboard-success" role="status">{message}</div>}
        {!message && (
          <>
            <label className="dashboard-field">
              New password
              <span className="password-input-wrap">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" />
                <button type="button" className="password-visibility-button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword && <path d="m3 3 18 18" />}</svg>
                </button>
              </span>
              <small>Use at least 12 characters.</small>
            </label>
            <label className="dashboard-field">
              Confirm new password
              <input type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" />
            </label>
            <button className="btn dashboard-submit" type="submit" disabled={busy || !token}>
              {busy ? "Updating password..." : "Update password"}
            </button>
          </>
        )}
        {message && <a className="dashboard-link-button" href="/">Return to sign in</a>}
      </form>
    </main>
  );
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="dashboard-auth"><p>Loading...</p></main>}><ResetPasswordForm /></Suspense>;
}
