 "use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Search, PawPrint, LayoutGrid, Download, ShieldCheck, Smartphone, Menu, Sparkles, ChevronRight } from "lucide-react";

const apps = [
  { name: "DOJO WALK Admin", category: "Management", description: "Manage customers, bookings, walks, schedules and business operations.", version: "1.0.21", icon: "DW", featured: true },
  { name: "DOJO WALK Customer", category: "Customer", description: "A simple way for customers to explore services and manage bookings.", version: "Coming soon", icon: "🐾", featured: false },
  { name: "DOJO WALK Walker", category: "Operations", description: "Tools for walk schedules, live sessions and route operations.", version: "Coming soon", icon: "↗", featured: false }
];

const categories = ["All apps", "Management", "Customer", "Operations"];

export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All apps");
  const visible = useMemo(() => apps.filter(app => (category === "All apps" || app.category === category) && (app.name + " " + app.description).toLowerCase().includes(query.toLowerCase())), [query, category]);

  return <main>
    <header className="topbar"><div className="shell" style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <a className="brand" href="#"><span className="brand-mark"><PawPrint size={21}/></span><span>DOJO WALK <span style={{color:"#F28C28"}}>STORE</span></span></a>
      <nav className="desktop-nav" style={{display:"flex",alignItems:"center",gap:30}}><a className="navlink" href="#apps">Explore apps</a><a className="navlink" href="#about">About Store</a><span style={{fontSize:11,color:"#85888b",fontWeight:700}}>OFFICIAL DOWNLOAD CENTRE</span></nav>
      <a className="desktop-nav" href="#apps" style={{background:"#292B2F",color:"white",padding:"11px 16px",borderRadius:10,fontSize:12,fontWeight:750}}>Browse apps <ArrowUpRight size={14} style={{display:"inline",verticalAlign:"middle"}}/></a>
    </div></header>

    <div className="shell">
      <section className="hero" style={{marginTop:26}}>
        <div className="eyebrow">The official DOJO WALK marketplace</div>
        <h1>Everything you need.<br/><span style={{color:"#F28C28"}}>One place.</span></h1>
        <p>Discover official DOJO WALK applications, explore what each app does, and get the latest releases from one trusted place.</p>
        <label className="searchbox"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search apps and services…"/><span style={{fontSize:10,color:"#999"}}>⌕</span></label>
        <div className="hero-chip"><ShieldCheck size={13} style={{marginRight:7,color:"#F28C28"}}/> Official apps · Verified releases</div>
      </section>

      <section id="apps">
        <div className="section-head"><div><div className="eyebrow" style={{color:"#D87515",marginBottom:8}}>Discover</div><h2>Explore applications</h2><p>Find the right DOJO WALK tool for your role.</p></div><span style={{fontSize:12,color:"#85888b"}}>{visible.length} apps</span></div>
        <div className="category-row">{categories.map(item=><button key={item} className={"category "+(category===item?"active":"")} onClick={()=>setCategory(item)}>{item}</button>)}</div>
        <div className="app-grid" style={{marginTop:16}}>{visible.map(app=><article className="app-card" key={app.name}>
          <div className="app-icon">{app.icon}</div><div><h3>{app.name}</h3><p>{app.description}</p></div>
          <div className="card-meta"><span>{app.category} · {app.version}</span>{app.featured?<span className="status">Available</span>:<span style={{fontWeight:750,color:"#9a9a9a"}}>Coming soon</span>}</div>
        </article>)}</div>
        {visible.length===0&&<div style={{background:"white",border:"1px solid var(--line)",borderRadius:16,padding:30,textAlign:"center",color:"#777",marginTop:15}}>No apps match your search. Try another name.</div>}
      </section>

      <section className="feature-strip" id="about"><div style={{display:"flex",gap:14,alignItems:"center"}}><div className="app-icon"><ShieldCheck size={23}/></div><div><strong style={{fontSize:14}}>A trusted home for DOJO WALK apps</strong><p style={{fontSize:12,color:"#777",margin:"5px 0 0"}}>Official releases and clear version information, all in one place.</p></div></div><span style={{fontSize:12,fontWeight:750}}>Built for every screen <Smartphone size={15} style={{display:"inline",verticalAlign:"middle",marginLeft:5}}/></span></section>

      <footer className="footer"><span>© 2026 DOJO WALK STORE. All rights reserved.</span><span>Official DOJO WALK software distribution</span></footer>
    </div>

    <nav className="mobile-nav"><a className="active" href="#"><span>⌂</span>Home</a><a href="#apps"><span><LayoutGrid size={19}/></span>Apps</a><a href="#apps" onClick={()=>{setCategory("All apps");setQuery("");}}><span><Search size={19}/></span>Explore</a><a href="#about"><span><PawPrint size={19}/></span>About</a></nav>
  </main>;
}
