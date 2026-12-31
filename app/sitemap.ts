import type { MetadataRoute } from "next";
import { storeApps } from "./apps-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://store.dojowalk.com";
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    ...storeApps.map((app) => ({ url: `${base}/apps/${app.slug}`, changeFrequency: "monthly" as const, priority: 0.7 }))
  ];
}
