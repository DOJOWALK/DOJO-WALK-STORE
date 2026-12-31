import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowDownToLine, CheckCircle2, Clock3, PawPrint, ShieldCheck } from "lucide-react";
import { getStoreApp, storeApps } from "../../apps-data";

export function generateStaticParams() {
  return storeApps.map((app) => ({ slug: app.slug }));
}

export default async function AppDetails({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const app = getStoreApp(slug);
  if (!app) notFound();

  const available = false;
  return <main>
    <header className="topbar"><div className="shell topbar-inner">
      <Link className="brand" href="/"><span className="brand-mark"><PawPrint size={21}/></span><span>DOJO WALK <span className="brand-accent">STORE</span></span></Link>
      <Link className="back-link" href="/"><ArrowLeft size={16}/> All apps</Link>
    </div></header>
    <div className="shell detail-shell">
      <div className="breadcrumb"><Link href="/">Store</Link><span>/</span><span>{app.name}</span></div>
      <section className="detail-hero">
        <div className="detail-app-icon">{app.icon}</div>
        <div className="detail-heading"><div className="eyebrow section-eyebrow">{app.category}</div><h1>{app.name}</h1><p>{app.description}</p><div className="detail-badges"><span><ShieldCheck size={14}/> Official DOJO WALK app</span><span><Clock3 size={14}/>{app.version}</span></div></div>
      </section>
      <div className="detail-columns">
        <section className="detail-panel"><h2>About this app</h2><p>{app.longDescription}</p><h2 className="highlights-title">What you can do</h2><ul className="highlight-list">{app.highlights.map(item=><li key={item}><CheckCircle2 size={17}/>{item}</li>)}</ul></section>
        <aside className="download-panel"><div className="download-panel-icon"><ArrowDownToLine size={22}/></div><h2>{app.status==="listed"?"Release information":"Coming soon"}</h2><p>{app.status==="listed"?"This app is listed in the Store. Its verified public installer will appear here once the release is published.":"This application has not been published yet."}</p><button className="download-button" disabled={!available}><ArrowDownToLine size={17}/> Download APK</button><span className="download-note">Downloads will be enabled after verified release setup.</span></aside>
      </div>
      <footer className="footer"><span>© 2026 DOJO WALK STORE. All rights reserved.</span><Link href="/">Back to Store</Link></footer>
    </div>
  </main>;
}
