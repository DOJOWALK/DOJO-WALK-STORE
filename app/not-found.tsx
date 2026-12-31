import Link from "next/link";
import { ArrowLeft, PawPrint } from "lucide-react";

export default function NotFound() {
  return <main className="not-found"><div className="not-found-mark"><PawPrint size={30}/></div><div className="eyebrow section-eyebrow">404 · Page not found</div><h1>This page wandered off.</h1><p>The page you're looking for may have moved or may not be available yet.</p><Link href="/" className="not-found-link"><ArrowLeft size={16}/> Back to DOJO WALK Store</Link></main>;
}
