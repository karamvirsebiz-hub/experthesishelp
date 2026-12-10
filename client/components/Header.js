"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import AuthPanel from "@/components/dashboard/AuthPanel";
import Brand from "@/components/Brand";
import { getSessionUser, logoutAccount, restoreSession } from "@/lib/api";

function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "SE";
}

export default function Header() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") !== "login") return;
    setAuthModalOpen(true);
    params.delete("auth");
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`
    );
  }, []);

  useEffect(() => {
    let active = true;
    const syncAuthState = () => setUser(getSessionUser());
    syncAuthState();
    window.addEventListener("scholaredge-auth-change", syncAuthState);
    window.addEventListener("storage", syncAuthState);

    restoreSession()
      .then((sessionUser) => {
        if (active) setUser(sessionUser);
      })
      .catch(() => {
        if (active) setUser(getSessionUser());
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener("scholaredge-auth-change", syncAuthState);
      window.removeEventListener("storage", syncAuthState);
    };
  }, []);

  useEffect(() => {
    function openAuthModal() {
      setOpen(false);
      setAuthModalOpen(true);
    }
    window.addEventListener("scholaredge-auth-open", openAuthModal);
    return () => window.removeEventListener("scholaredge-auth-open", openAuthModal);
  }, []);

  useEffect(() => {
    if (!authModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event) {
      if (event.key === "Escape") closeAuthModal();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [authModalOpen]);

  useEffect(() => {
    function closeProfileMenu(event) {
      if (event.key === "Escape") setProfileOpen(false);
      if (event.type === "pointerdown" && !event.target.closest(".header-profile")) {
        setProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeProfileMenu);
    document.addEventListener("keydown", closeProfileMenu);
    return () => {
      document.removeEventListener("pointerdown", closeProfileMenu);
      document.removeEventListener("keydown", closeProfileMenu);
    };
  }, []);

  async function signOut() {
    setSigningOut(true);
    setAuthError("");
    try {
      await logoutAccount();
      setProfileOpen(false);
      setUser(null);
    } catch (error) {
      setAuthError(error.message);
    } finally {
      if (window.location.pathname === "/dashboard" || window.location.pathname.startsWith("/dashboard/")) {
        window.location.replace("/");
      }
      setSigningOut(false);
    }
  }

  function handleAuthenticated(nextUser) {
    setUser(nextUser);
    setAuthModalOpen(false);
    setAuthError("");
  }

  function closeAuthModal() {
    setAuthModalOpen(false);
    window.dispatchEvent(new Event("scholaredge-auth-cancel"));
  }

  return (
    <header className="site-header">
      <div className="w hb">
        <Brand href="/#top" />
        <button
          id="mb"
          type="button"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "×" : "☰"}
        </button>
        <div id="site-navigation" className={`header-menu ${open ? "open" : ""}`}>
          <nav className="header-nav" aria-label="Main navigation" onClick={(event) => {
            if (event.target.closest("a")) setOpen(false);
          }}>
            <a href="/services">Services</a>
            <a href="/#calc">Quote</a>
            <a href="/#subj">Subjects</a>
            <a href="/#how">How it works</a>
            <a href="/#tool">Study Timer</a>
            <a href="/#faq">FAQ</a>
          </nav>
          <div className="header-actions">
            <a className="cta header-cta" href="/#inq">Get started</a>
            {authLoading ? (
              <span className="header-account-loading" aria-label="Checking your account" />
            ) : user ? (
              <div className="header-profile">
                <button
                  type="button"
                  className="header-profile-trigger"
                  aria-expanded={profileOpen}
                  aria-haspopup="true"
                  aria-controls="header-profile-menu"
                  onClick={() => setProfileOpen((value) => !value)}
                >
                  <span className="header-avatar" aria-hidden="true">{initials(user.name)}</span>
                  <span className="header-profile-name">{user.name.split(" ")[0]}</span>
                  <span className="header-profile-caret" aria-hidden="true" />
                </button>
                {profileOpen && (
                  <div className="header-profile-menu" id="header-profile-menu">
                    <div className="header-profile-summary">
                      <span className="header-avatar" aria-hidden="true">{initials(user.name)}</span>
                      <span><strong>{user.name}</strong><small>{user.email}</small></span>
                    </div>
                    <a href="/dashboard">My dashboard</a>
                    <a href="/settings">Account settings</a>
                    <button type="button" onClick={signOut} disabled={signingOut}>
                      {signingOut ? "Signing out..." : "Sign out"}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                className="header-signin"
                type="button"
                onClick={() => {
                  setOpen(false);
                  setAuthModalOpen(true);
                }}
              >
                Sign in / Register
              </button>
            )}
          </div>
        </div>
        {authError && (
          <p className="header-auth-error-banner" role="alert">
            {authError}
            <button type="button" aria-label="Dismiss error" onClick={() => setAuthError("")}>×</button>
          </p>
        )}
      </div>
      {authModalOpen && typeof document !== "undefined" && createPortal(
        <AuthPanel
          modal
          onClose={closeAuthModal}
          onAuthenticated={handleAuthenticated}
        />,
        document.body
      )}
    </header>
  );
}
