"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AdminApp = {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  iconUrl: string | null;
  highlights: string[];
  publicationStatus: "draft" | "published" | "archived";
  latestVersion: string | null;
  updatedAt: string;
};

type FormState = {
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  latestVersion: string;
  iconUrl: string;
  publicationStatus: "draft" | "published" | "archived";
  highlights: string;
};

const EMPTY_FORM: FormState = {
  slug: "", name: "", category: "Management", shortDescription: "",
  description: "", latestVersion: "", iconUrl: "", publicationStatus: "draft", highlights: ""
};

export default function AdminAppsPage() {
  const router = useRouter();
  const [apps, setApps] = useState<AdminApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadApps = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let response = await fetch("/api/v1/admin/apps", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) {
        const refreshed = await fetch("/api/v1/admin/auth/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" });
        if (refreshed.ok) response = await fetch("/api/v1/admin/apps", { credentials: "same-origin", cache: "no-store" });
      }
      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "Could not load applications.");
      setApps(payload.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void loadApps(); }, [loadApps]);

  async function createApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(editingId ? `/api/v1/admin/apps/${editingId}` : "/api/v1/admin/apps", {
        method: editingId ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          latestVersion: form.latestVersion || null,
          iconUrl: form.iconUrl || null,
          highlights: form.highlights.split("\n").map((item) => item.trim()).filter(Boolean)
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error?.message ?? "The application could not be created.");
      setApps((current) => editingId ? current.map((app) => app.id === editingId ? payload.data : app) : [payload.data, ...current]);
      setForm(EMPTY_FORM);
      setEditingId(null);
      setMessage(editingId ? "Application updated successfully." : "Application created successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The application could not be created.");
    } finally {
      setSaving(false);
    }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function editApp(app: AdminApp) {
    setEditingId(app.id);
    setForm({
      slug: app.slug,
      name: app.name,
      category: app.category,
      shortDescription: app.shortDescription,
      description: app.description,
      latestVersion: app.latestVersion ?? "",
      iconUrl: app.iconUrl ?? "",
      publicationStatus: app.publicationStatus,
      highlights: app.highlights.join("\n")
    });
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setMessage("");
    setError("");
  }

  return (
    <main className="admin-workspace">
      <header className="admin-topbar"><a href="/admin" className="admin-wordmark"><span>DW</span> DOJO WALK <b>STORE</b></a><a className="admin-signout" href="/admin">Dashboard</a></header>
      <section className="admin-welcome"><span>CATALOGUE MANAGEMENT</span><h1>Applications</h1><p>Create catalogue entries and control their publication state through protected server APIs.</p></section>
      <section className="admin-apps-layout">
        <form className="admin-app-form" onSubmit={createApp}>
          <h2>{editingId ? "Edit application" : "Add application"}</h2>
          <p>Server validates all fields and checks your current admin role before saving.</p>
          <label>Application name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="DOJO WALK Admin" /></label>
          <label>URL slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} value={form.slug} onChange={(e) => update("slug", e.target.value)} placeholder="dojo-walk-admin" /></label>
          <label>Category<select value={form.category} onChange={(e) => update("category", e.target.value)}><option>Management</option><option>Customer</option><option>Operations</option></select></label>
          <label>Short description<input required minLength={5} maxLength={180} value={form.shortDescription} onChange={(e) => update("shortDescription", e.target.value)} placeholder="Manage daily dog walking operations." /></label>
          <label>Full description<textarea rows={4} maxLength={12000} value={form.description} onChange={(e) => update("description", e.target.value)} /></label>
          <div className="admin-form-two"><label>Version<input maxLength={40} value={form.latestVersion} onChange={(e) => update("latestVersion", e.target.value)} placeholder="1.0.0" /></label><label>Icon URL<input type="url" maxLength={2048} value={form.iconUrl} onChange={(e) => update("iconUrl", e.target.value)} placeholder="https://…" /></label></div>
          <label>Highlights <small>(one per line, up to 12)</small><textarea rows={3} value={form.highlights} onChange={(e) => update("highlights", e.target.value)} /></label>
          <label>Publication status<select value={form.publicationStatus} onChange={(e) => update("publicationStatus", e.target.value as FormState["publicationStatus"])}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
          {error ? <p className="admin-app-error" role="alert">{error}</p> : null}
          {message ? <p className="admin-app-success" role="status">{message}</p> : null}
          <button type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Create application"}</button>
          {editingId ? <button type="button" className="admin-app-cancel" onClick={cancelEdit}>Cancel editing</button> : null}
        </form>
        <section className="admin-app-list">
          <div className="admin-app-list-head"><div><h2>Catalogue entries</h2><p>Includes drafts and archived records.</p></div><button onClick={() => void loadApps()}>Refresh</button></div>
          {loading ? <div className="admin-app-empty">Loading applications…</div> : apps.length === 0 ? <div className="admin-app-empty">No catalogue entries yet.</div> : apps.map((app) => (
            <article className="admin-app-row" key={app.id}>
              <div><strong>{app.name}</strong><span>{app.slug} · {app.category}</span><small>{app.shortDescription}</small></div>
              <div className="admin-app-row-meta"><b className={`admin-app-status ${app.publicationStatus}`}>{app.publicationStatus}</b><small>{app.latestVersion ?? "Version pending"}</small><button className="admin-app-edit" onClick={() => editApp(app)}>Edit</button><a className="admin-app-edit" href={`/admin/apps/${app.id}/android-identity`}>Android identity</a></div>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
