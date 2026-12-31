export type StoreApp = {
  slug: string;
  name: string;
  category: string;
  description: string;
  longDescription: string;
  version: string;
  icon: string;
  status: "listed" | "coming-soon";
  highlights: string[];
};

export const storeApps: StoreApp[] = [
  {
    slug: "dojo-walk-admin",
    name: "DOJO WALK Admin",
    category: "Management",
    description: "Manage customers, bookings, walks, schedules and business operations.",
    longDescription: "The DOJO WALK management application brings day-to-day service operations into one place. This Store listing is an information page; public APK distribution will be enabled after a verified release is connected.",
    version: "1.0.21",
    icon: "DW",
    status: "listed",
    highlights: ["Customer and booking management", "Walk scheduling and history", "Business operations and reports"]
  },
  {
    slug: "dojo-walk-customer",
    name: "DOJO WALK Customer",
    category: "Customer",
    description: "A simple way for customers to explore services and manage bookings.",
    longDescription: "The customer application is planned as a convenient place to discover DOJO WALK services and manage bookings.",
    version: "Coming soon",
    icon: "🐾",
    status: "coming-soon",
    highlights: ["Explore available services", "Request and manage bookings", "Receive service updates"]
  },
  {
    slug: "dojo-walk-walker",
    name: "DOJO WALK Walker",
    category: "Operations",
    description: "Tools for walk schedules, live sessions and route operations.",
    longDescription: "The walker application is planned to support assigned schedules and the operational workflow for dog walks.",
    version: "Coming soon",
    icon: "↗",
    status: "coming-soon",
    highlights: ["View assigned walk schedule", "Manage walk sessions", "Access operational updates"]
  }
];

export function getStoreApp(slug: string) {
  return storeApps.find((app) => app.slug === slug);
}
