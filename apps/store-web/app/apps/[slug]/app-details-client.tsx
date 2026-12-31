"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowDownToLine, CheckCircle2, Clock3, PawPrint, ShieldCheck } from "lucide-react";
import { ApiRequestError, getStoreApp, type StoreAppDetail } from "../../../lib/api";

export default function AppDetailsClient({slug}:{slug:string}) {
 const [app,setApp]=useState<StoreAppDetail|null>(null);
 const [loading,setLoading]=useState(true);
 const [notFound,setNotFound]=useState(false);
 const [unavailable,setUnavailable]=useState(false);
 useEffect(()=>{
   const controller=new AbortController();
   getStoreApp(slug,controller.signal).then(data=>setApp(data)).catch(error=>{
     if(controller.signal.aborted)return;
     if(error instanceof ApiRequestError && error.status===404)setNotFound(true);
     else setUnavailable(true);
   }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
   return ()=>controller.abort();
 },[slug]);
 return <main><header className="topbar"><div className="shell topbar-inner"><Link className="brand" href="/"><span className="brand-mark"><PawPrint size={21}/></span><span>DOJO WALK <span className="brand-accent">STORE</span></span></Link><Link className="back-link" href="/"><ArrowLeft size={16}/> All apps</Link></div></header>
 <div className="shell detail-shell">
 {loading&&<section className="empty-state detail-unavailable">Loading application details…</section>}
 {!loading&&notFound&&<section className="empty-state detail-unavailable">This application is not available in the Store.</section>}
 {!loading&&unavailable&&<section className="empty-state detail-unavailable">App information is temporarily unavailable. Please try again later.</section>}
 {!loading&&app&&<>
 <div className="breadcrumb"><Link href="/">Store</Link><span>/</span><span>{app.name}</span></div>
 <section className="detail-hero"><div className="detail-app-icon">{app.icon||"DW"}</div><div className="detail-heading"><div className="eyebrow section-eyebrow">{app.category}</div><h1>{app.name}</h1><p>{app.description}</p><div className="detail-badges"><span><ShieldCheck size={14}/> Official DOJO WALK app</span><span><Clock3 size={14}/>{app.version||"Version pending"}</span></div></div></section>
 <div className="detail-columns"><section className="detail-panel"><h2>About this app</h2><p>{app.longDescription}</p><h2 className="highlights-title">What you can do</h2><ul className="highlight-list">{app.highlights.map(item=><li key={item}><CheckCircle2 size={17}/>{item}</li>)}</ul></section>
 <aside className="download-panel"><div className="download-panel-icon"><ArrowDownToLine size={22}/></div><h2>Release information</h2><p>This app's verified public installer will appear here after a release is published and download access is enabled by the server.</p><button className="download-button" disabled><ArrowDownToLine size={17}/> Download APK</button><span className="download-note">Downloads are unavailable until verified release setup.</span></aside></div>
 </>}
 <footer className="footer"><span>© 2026 DOJO WALK STORE. All rights reserved.</span><Link href="/">Back to Store</Link></footer></div></main>;
}