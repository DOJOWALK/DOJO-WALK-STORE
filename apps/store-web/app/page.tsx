"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, PawPrint, LayoutGrid, ShieldCheck, Smartphone, LoaderCircle } from "lucide-react";
import { getStoreApps, type StoreApp } from "../lib/api";
const categories = ["All apps", "Management", "Customer", "Operations"];
export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All apps");
  const [apps, setApps] = useState<StoreApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true); setError(false);
      try { setApps(await getStoreApps({ query, category }, controller.signal)); }
      catch (err) { if (!controller.signal.aborted) setError(true); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, category]);
  return <main>
    <header className="topbar"><div className="shell topbar-inner">
      <Link className="brand" href="/"><span className="brand-mark"><PawPrint size={21}/></span><span>DOJO WALK <span className="brand-accent">STORE</span></span></Link>
      <nav className="desktop-nav desktop-links"><a className="navlink" href="#apps">Explore apps</a><a className="navlink" href="#about">About Store</a><span className="top-kicker">OFFICIAL DOWNLOAD CENTRE</span></nav>
      <a className="desktop-nav browse-button" href="#apps">Browse apps <ArrowUpRight size={14}/></a>
    </div></header>
    <div className="shell">
      <section className="hero"><div className="eyebrow">The official DOJO WALK marketplace</div><h1>Everything you need.<br/><span>One place.</span></h1><p>Discover official DOJO WALK applications, explore what each app does, and find release information from one trusted place.</p>
        <label className="searchbox"><Search size={19}/><input aria-label="Search apps" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search apps and services…"/></label><div className="hero-chip"><ShieldCheck size={13}/> Official apps · Verified releases</div>
      </section>
      <section id="apps"><div className="section-head"><div><div className="eyebrow section-eyebrow">Discover</div><h2>Explore applications</h2><p>Find the right DOJO WALK tool for your role.</p></div><span className="result-count">{loading?"Loading…":`${apps.length} apps`}</span></div>
        <div className="category-row">{categories.map(item=><button key={item} aria-pressed={category===item} className={"category "+(category===item?"active":"")} onClick={()=>setCategory(item)}>{item}</button>)}</div>
        {loading&&<div className="empty-state"><LoaderCircle size={17}/> Loading applications from Store API…</div>}
        {!loading&&error&&<div className="empty-state">Store catalogue is temporarily unavailable. Please try again.</div>}
        {!loading&&!error&&<><div className="app-grid">{apps.map(app=><Link className="app-card" href={`/apps/${app.slug}`} key={app.slug}><div className="app-icon">{app.icon||"DW"}</div><div className="app-card-copy"><h3>{app.name}</h3><p>{app.description}</p></div><div className="card-meta"><span>{app.category} · {app.version||"Version pending"}</span>{app.status==="listed"?<span className="status">Listed</span>:<span className="coming-status">Coming soon</span>}</div></Link>)}</div>{apps.length===0&&<div className="empty-state">No applications were returned by the catalogue.</div>}</>}
      </section>
      <section className="feature-strip" id="about"><div className="feature-copy"><div className="app-icon"><ShieldCheck size={23}/></div><div><strong>A trusted home for DOJO WALK apps</strong><p>Official releases and clear version information, all in one place.</p></div></div><span className="feature-note">Built for every screen <Smartphone size={15}/></span></section>
      <footer className="footer"><span>© 2026 DOJO WALK STORE. All rights reserved.</span><span>Official DOJO WALK software distribution</span></footer>
    </div>
    <nav className="mobile-nav" aria-label="Mobile navigation"><a className="active" href="#"><span>⌂</span>Home</a><a href="#apps"><span><LayoutGrid size={19}/></span>Apps</a><a href="#apps" onClick={()=>{setCategory("All apps");setQuery("");}}><span><Search size={19}/></span>Explore</a><a href="#about"><span><PawPrint size={19}/></span>About</a></nav>
  </main>;
}