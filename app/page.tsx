"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, PawPrint, LayoutGrid, ShieldCheck, Smartphone } from "lucide-react";
import { storeApps } from "./apps-data";

const categories = ["All apps", "Management", "Customer", "Operations"];

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All apps");
  const visible = useMemo(() => storeApps.filter((app) =>
    (category === "All apps" || app.category === category) &&
    (app.name + " " + app.description).toLowerCase().includes(query.toLowerCase())
  ), [query, category]);

  return <main>
    <header className="topbar"><div className="shell topbar-inner">
      <Link className="brand" href="/"><span className="brand-mark"><PawPrint size={21}/></span><span>DOJO WALK <span className="brand-accent">STORE</span></span></Link>
      <nav className="desktop-nav desktop-links"><a className="navlink" href="#apps">Explore apps</a><a className="navlink" href="#about">About Store</a><span className="top-kicker">OFFICIAL DOWNLOAD CENTRE</span></nav>
      <a className="desktop-nav browse-button" href="#apps">Browse apps <ArrowUpRight size={14}/></a>
    </div></header>

    <div className="shell">
      <section className="hero">
        <div className="eyebrow">The official DOJO WALK marketplace</div>
        <h1>Everything you need.<br/><span>One place.</span></h1>
        <p>Discover official DOJO WALK applications, explore what each app does, and find release information from one trusted place.</p>
        <label className="searchbox"><Search size={19}/><input aria-label="Search apps" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search apps and services…"/></label>
        <div className="hero-chip"><ShieldCheck size={13}/> Official apps · Verified releases</div>
      </section>

      <section id="apps">
        <div className="section-head"><div><div className="eyebrow section-eyebrow">Discover</div><h2>Explore applications</h2><p>Find the right DOJO WALK tool for your role.</p></div><span className="result-count">{visible.length} apps</span></div>
        <div className="category-row">{categories.map(item=><button key={item} className={"category "+(category===item?"active":"")} onClick={()=>setCategory(item)}>{item}</button>)}</div>
        <div className="app-grid">{visible.map(app=><Link className="app-card" href={`/apps/${app.slug}`} key={app.slug}>
          <div className="app-icon">{app.icon}</div><div className="app-card-copy"><h3>{app.name}</h3><p>{app.description}</p></div>
          <div className="card-meta"><span>{app.category} · {app.version}</span>{app.status==="listed"?<span className="status">Listed</span>:<span className="coming-status">Coming soon</span>}</div>
        </Link>)}</div>
        {visible.length===0&&<div className="empty-state">No apps match your search. Try another name.</div>}
      </section>

      <section className="feature-strip" id="about"><div className="feature-copy"><div className="app-icon"><ShieldCheck size={23}/></div><div><strong>A trusted home for DOJO WALK apps</strong><p>Official releases and clear version information, all in one place.</p></div></div><span className="feature-note">Built for every screen <Smartphone size={15}/></span></section>
      <footer className="footer"><span>© 2026 DOJO WALK STORE. All rights reserved.</span><span>Official DOJO WALK software distribution</span></footer>
    </div>

    <nav className="mobile-nav" aria-label="Mobile navigation"><a className="active" href="#"><span>⌂</span>Home</a><a href="#apps"><span><LayoutGrid size={19}/></span>Apps</a><a href="#apps" onClick={()=>{setCategory("All apps");setQuery("");}}><span><Search size={19}/></span>Explore</a><a href="#about"><span><PawPrint size={19}/></span>About</a></nav>
  </main>;
}
