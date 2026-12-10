"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { restoreSession } from "@/lib/api";
import Header from "@/components/Header";
import StudentDashboard from "@/components/dashboard/StudentDashboard";
import ExpertDashboard from "@/components/dashboard/ExpertDashboard";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((sessionUser) => {
        if (!active) return;
        setUser(sessionUser);
        if (!sessionUser) router.replace("/?auth=login");
        else if (sessionUser.role === "admin") router.replace("/admin");
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.message);
        router.replace("/?auth=login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <>
      <Header />
      {loading ? (
        <main className="dashboard-auth"><p className="dashboard-muted">Loading your secure workspace...</p></main>
      ) : !user ? (
        <main className="dashboard-auth"><p className="dashboard-muted">Opening secure sign in...</p></main>
      ) : user.role === "admin" ? (
        <main className="dashboard-auth"><p className="dashboard-muted">Opening the admin workspace...</p></main>
      ) : (
        <main className="dashboard-root">
          {error && <div className="dashboard-global-error" role="alert">{error}</div>}
          {user.role === "student" && <StudentDashboard user={user} />}
          {user.role === "expert" && <ExpertDashboard user={user} />}
        </main>
      )}
    </>
  );
}
