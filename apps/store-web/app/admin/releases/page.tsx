"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Release = {
  id: string; appId: string; appName: string; appSlug: string; version: string;
  versionCode: string; changelog: string; packageName: string; fileSizeBytes: number;
  sha256: string; signingCertificateSha256: string; validationStatus: "verified" | "failed";
  status: "draft" | "pending_review" | "approved" | "rejected" | "published" | "archived";
  rejectionReason: string | null; uploadedBy: string; reviewedBy: string | null;
  createdAt: string; submittedAt: string | null; reviewedAt: string | null; publishedAt: string | null;
};

function bytes(value: number) {
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminReleasesPage() {
  const router = useRouter();
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [role, setRole] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      let response = await fetch("/api/v1/admin/releases", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) {
        const refreshed = await fetch("/api/v1/admin/auth/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" });
        if (refreshed.ok) response = await fetch("/api/v1/admin/releases", { credentials: "same-origin", cache: "no-store" });
      }
      if (response.status === 401 || response.status === 403) { router.replace("/admin/login"); return; }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "Could not load releases.");
      setReleases(payload.data);
      const sessionResponse = await fetch("/api/v1/admin/session", { credentials: "same-origin", cache: "no-store" });
      if (sessionResponse.ok) { const session = await sessionResponse.json(); setRole(session.data.role); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load releases."); }
    finally { setLoading(false); }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function act(release: Release, action: "submit" | "approve" | "reject" | "publish" | "archive") {
    if (busy) return;
    let rejectionReason: string | null = null;
    if (action === "reject") {
      rejectionReason = window.prompt("Reason for rejecting this release (at least 5 characters):")?.trim() ?? null;
      if (!rejectionReason) return;
    }
    if (!window.confirm(`Confirm ${action} for ${release.appName} v${release.version}?`)) return;
    setBusy(release.id); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/v1/admin/releases/${release.id}`, {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, rejectionReason })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "Release action failed.");
      setMessage(`Release ${action} completed.`);
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Release action failed."); }
    finally { setBusy(null); }
  }

  return <main className="admin-workspace">
    <header className="admin-topbar"><a href="/admin" className="admin-wordmark"><span>DW</span> DOJO WALK <b>STORE</b></a><a className="admin-signout" href="/admin">Dashboard</a></header>
    <section className="admin-welcome"><span>RELEASE OPERATIONS</span><h1>Releases</h1><p>Review verified release records and control publication through server-authorized transitions.</p></section>
    <section className="admin-release-toolbar"><div><strong>{releases.length} release records</strong><small>APK upload and verification are not yet enabled.</small></div><button onClick={() => void load()} disabled={loading}>Refresh</button></section>
    {error ? <p className="admin-app-error" role="alert">{error}</p> : null}
    {message ? <p className="admin-app-success" role="status">{message}</p> : null}
    {loading ? <div className="admin-app-empty">Loading release records…</div> : releases.length === 0 ? <div className="admin-app-empty admin-release-empty">No releases yet. Secure APK upload will create the first verified release record.</div> : <section className="admin-release-list">
      {releases.map((release) => <article className="admin-release-card" key={release.id}>
        <div className="admin-release-heading"><div><strong>{release.appName}</strong><span>{release.appSlug} · v{release.version} · build {release.versionCode}</span></div><b className={`admin-app-status ${release.status}`}>{release.status.replace("_", " ")}</b></div>
        <div className="admin-release-facts"><span>Package <b>{release.packageName}</b></span><span>APK <b>{bytes(release.fileSizeBytes)}</b></span><span>Validation <b>{release.validationStatus}</b></span></div>
        <p className="admin-release-changelog">{release.changelog || "No release notes supplied."}</p>
        <div className="admin-release-hash"><small>SHA-256</small><code>{release.sha256}</code></div>
        {release.rejectionReason ? <p className="admin-release-rejection">Rejected: {release.rejectionReason}</p> : null}
        <div className="admin-release-actions">
          {release.status === "draft" && ["owner", "admin", "release_manager"].includes(role) ? <button disabled={busy === release.id} onClick={() => void act(release, "submit")}>Submit for review</button> : null}
          {release.status === "pending_review" && ["owner", "admin"].includes(role) ? <><button disabled={busy === release.id} onClick={() => void act(release, "approve")}>Approve</button><button className="danger" disabled={busy === release.id} onClick={() => void act(release, "reject")}>Reject</button></> : null}
          {release.status === "approved" && ["owner", "admin"].includes(role) ? <button disabled={busy === release.id} onClick={() => void act(release, "publish")}>Publish release</button> : null}
          {release.status === "published" && ["owner", "admin"].includes(role) ? <button className="danger" disabled={busy === release.id} onClick={() => void act(release, "archive")}>Archive release</button> : null}
          {busy === release.id ? <small>Saving transition…</small> : null}
        </div>
      </article>)}
    </section>}
    <p className="admin-workspace-note">The browser only requests transitions. PostgreSQL re-checks active membership, role, release state and separation of duties before committing an audit event. File verification is a separate server-only prerequisite.</p>
  </main>;
}
