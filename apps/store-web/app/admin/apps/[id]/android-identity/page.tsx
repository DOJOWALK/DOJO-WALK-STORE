"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type Identity = {
  appId: string;
  packageName: string | null;
  signingCertificateSha256: string | null;
  configured: boolean;
  canEdit: boolean;
};

export default function AndroidIdentityPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [packageName, setPackageName] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(`/api/v1/admin/apps/${params.id}/android-identity`, { credentials: "same-origin", cache: "no-store" });
        if (response.status === 401) {
          const refresh = await fetch("/api/v1/admin/auth/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" });
          if (refresh.ok) {
            const retry = await fetch(`/api/v1/admin/apps/${params.id}/android-identity`, { credentials: "same-origin", cache: "no-store" });
            if (!retry.ok) throw new Error("Android identity could not be loaded.");
            const payload = await retry.json();
            if (active) {
              setIdentity(payload.data);
              setPackageName(payload.data.packageName ?? "");
              setFingerprint(payload.data.signingCertificateSha256 ?? "");
            }
            return;
          }
          router.replace("/admin/login");
          return;
        }
        if (response.status === 403) throw new Error("Your role can view this identity but cannot change it.");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error?.message ?? "Android identity could not be loaded.");
        if (active) {
          setIdentity(payload.data);
          setPackageName(payload.data.packageName ?? "");
          setFingerprint(payload.data.signingCertificateSha256 ?? "");
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Android identity could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [params.id, router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/admin/apps/${params.id}/android-identity`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageName: packageName.trim() || null, signingCertificateSha256: fingerprint.trim().toLowerCase() || null })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "Android identity could not be saved.");
      setIdentity(payload.data);
      setMessage(payload.data.configured ? "Android identity saved. Future APK verification must match these exact values." : "Android identity cleared.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Android identity could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="admin-workspace">
      <header className="admin-topbar"><a href="/admin" className="admin-wordmark"><span>DW</span> DOJO WALK <b>STORE</b></a><a className="admin-signout" href="/admin/apps">Applications</a></header>
      <section className="admin-welcome"><span>RELEASE SECURITY</span><h1>Android app identity</h1><p>Register the expected Android package and signing certificate before APK upload is enabled.</p></section>
      <section className="admin-app-form" style={{ maxWidth: 720, margin: "0 auto" }}>
        {loading ? <p>Loading registered identity…</p> : (
          <>
            <h2>Trusted application identity</h2>
            <p>These values are stored on the server and are not taken from an uploaded APK. Only an active owner/admin can change them.</p>
            <form onSubmit={save}>
              <label>Android package name<input disabled={!identity?.canEdit} value={packageName} onChange={(event) => setPackageName(event.target.value)} placeholder="com.example.application" autoComplete="off" /></label>
              <label>Signing certificate SHA-256<input disabled={!identity?.canEdit} value={fingerprint} onChange={(event) => setFingerprint(event.target.value)} placeholder="64 hexadecimal characters" autoComplete="off" spellCheck={false} /></label>
              <p className="admin-app-empty">Enter both values together. To clear the registered identity, clear both fields. Obtain the fingerprint from the trusted release signing certificate, not from an untrusted upload.</p>
              {identity ? <p className={identity.configured ? "admin-app-success" : "admin-app-empty"} role="status">{identity.configured ? "Identity configured" : "Identity not configured — APK uploads must remain blocked"}</p> : null}
              {error ? <p className="admin-app-error" role="alert">{error}</p> : null}
              {message ? <p className="admin-app-success" role="status">{message}</p> : null}
              <button type="submit" disabled={saving || !identity?.canEdit}>{saving ? "Saving…" : "Save Android identity"}</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
