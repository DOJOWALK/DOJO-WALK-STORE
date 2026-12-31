import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DOJO WALK Store — Apps that move with you",
  description: "Discover and download official DOJO WALK applications.",
  applicationName: "DOJO WALK Store",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "DOJO Store" },
  formatDetection: { telephone: false }
};

export const viewport: Viewport = {
  themeColor: "#292B2F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}