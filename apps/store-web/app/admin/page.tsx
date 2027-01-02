"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Session = { user: { id: string; email: string | null }; role: string };

export default function AdminDashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");

  const loadSession = useCallback(async () => {
    setState("loading");
    setMessage("");
    try {
      let response = await fetch("/api/v1/admin/session", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) {
        const refreshed = await fetch("/api/v1/admin/auth/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" });
        if (refreshed.ok) response = await fetch("/api/v1/admin/session", { credentials: "same-origin", cache: "no-store" });
      }
      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "The admin session could not be loaded.");
      setSession(payload.data);
      setState("ready");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The admin workspace is unavailable.");
      setState("error");
    }
  }, [router]);

  useEffect(() => { void loadSession(); }, [loadSession]);

  async function signOut() {
    try {
      await fetch("/api/v1/admin/auth/logout", { method: "POST", credentials: "same-origin" });
    } finally {
      setSession(null);
      router.replace("/admin/login");
      router.refresh();
    }
  }

  if (state === "loading") return <main className="admin-workspace"><div className="admin-loading">Verifying secure session…</div></main>;
  if (state === "error") return <main className="admin-workspace"><section className="admin-state-card"><h1>Workspace unavailable</h1><p>{message}</p><button onClick={() => void loadSession()}>Try again</button></section></main>;
  if (!session) return null;

  return (
    <main className="admin-workspace">
      <header className="admin-topbar"><a href="/" className="admin-wordmark"><span>DW</span> DOJO WALK <b>STORE</b></a><button className="admin-signout" onClick={signOut}>Sign out</button></header>
      <section className="admin-welcome"><span>ADMINISTRATION</span><h1>Store workspace</h1><p>Manage the official DOJO WALK application marketplace.</p></section>
      <section className="admin-session-card"><div><small>SIGNED IN AS</small><strong>{session.user.email ?? "Authorized administrator"}</strong></div><span className="admin-role">{session.role.replace("_", " ")}</span></section>
      <section className="admin-module-grid">
        <article><span>01</span><h2>Applications</h2><p>Create and review catalogue entries through role-protected server APIs.</p><a className="admin-module-link" href="/admin/apps">Open applications <b>→</b></a></article>
        <article><span>02</span><h2>Releases</h2><p>Review verified release records and control approval and publication.</p><a className="admin-module-link" href="/admin/releases">Open releases <b>→</b></a></article>
        <article><span>03</span><h2>Downloads</h2><p>Review authorized download activity and operational status.</p><small>API integration pending</small></article>
        <article><span>04</span><h2>Security</h2><p>Admin membership and audit tools will be added behind role checks.</p><small>API integration pending</small></article>
      </section>
      <p className="admin-workspace-note">Applications and release review transitions are connected to protected server APIs. APK upload verification and authorized downloads are still pending.</p>
    </main>
  );
}
