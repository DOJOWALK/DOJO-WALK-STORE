"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password })
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Sign-in could not be completed.");
        return;
      }
      setPassword("");
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <div className="admin-auth-brand"><span>DW</span><div>DOJO WALK <b>STORE</b><small>ADMINISTRATION</small></div></div>
        <div className="admin-auth-heading"><span>SECURE WORKSPACE</span><h1>Welcome back.</h1><p>Sign in with an authorized Store administrator account.</p></div>
        <form onSubmit={submit} className="admin-auth-form">
          <label htmlFor="admin-email">Email address</label>
          <input id="admin-email" type="email" autoComplete="username" inputMode="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
          {error ? <p className="admin-auth-error" role="alert">{error}</p> : null}
          <button type="submit" disabled={busy}>{busy ? "Verifying access…" : "Sign in securely"}</button>
        </form>
        <p className="admin-auth-footnote">Access is verified by the Store server. An account alone does not grant administrator permissions.</p>
      </section>
    </main>
  );
}
