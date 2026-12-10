"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getSessionUser, restoreSession, updateAccountProfile } from "@/lib/api";

export default function AccountSettingsPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((sessionUser) => {
        if (active) setUser(sessionUser);
      })
      .catch((sessionError) => {
        if (active) {
          setUser(getSessionUser());
          setError(sessionError.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const formData = new FormData(event.currentTarget);
    try {
      const updatedUser = await updateAccountProfile({
        name: formData.get("name"),
        phone: formData.get("phone"),
        university: formData.get("university"),
      });
      setUser(updatedUser);
      setNotice("Your profile has been updated.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header />
      <main className="account-settings-page w">
        <div className="account-settings-heading">
          <span>YOUR ACCOUNT</span>
          <h1>Account settings</h1>
          <p>Keep your profile details up to date for smoother academic support.</p>
        </div>
        {loading ? (
          <p className="account-settings-state" role="status">Loading your account...</p>
        ) : !user ? (
          <section className="account-settings-card account-settings-state">
            <h2>Sign in to manage your account</h2>
            <p>{error || "Your account session has expired. Sign in to continue."}</p>
            <button className="btn" type="button" onClick={() => window.dispatchEvent(new Event("scholaredge-auth-open"))}>Sign in</button>
          </section>
        ) : (
          <form className="account-settings-card" onSubmit={saveProfile}>
            <h2>Profile information</h2>
            <p className="account-settings-intro">Your email and account role are managed securely and cannot be changed here.</p>
            <label>
              Full name
              <input name="name" type="text" defaultValue={user.name || ""} autoComplete="name" maxLength={100} required />
            </label>
            <label>
              Email address
              <input type="email" value={user.email || ""} readOnly />
            </label>
            <label>
              Phone number
              <input name="phone" type="tel" defaultValue={user.phone || ""} autoComplete="tel" maxLength={30} />
            </label>
            <label>
              University or institution
              <input name="university" type="text" defaultValue={user.university || ""} autoComplete="organization" maxLength={150} />
            </label>
            <div className="account-settings-footer">
              <span className="account-settings-role">Account type: <strong>{user.role}</strong></span>
              <button className="btn" type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
            {error && <p className="account-settings-error" role="alert">{error}</p>}
            {notice && <p className="account-settings-success" role="status">{notice}</p>}
          </form>
        )}
      </main>
      <Footer />
    </>
  );
}
