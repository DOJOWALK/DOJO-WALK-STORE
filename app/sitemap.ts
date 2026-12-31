import type { MetadataRoute } from "next";
import { storeApps } from "./apps-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\\/$/, "");
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    ...storeApps.map((app) => ({ url: `${base}/apps/${app.slug}`, changeFrequency: "monthly" as const, priority: 0.7 }))
  ];
}
