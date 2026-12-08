import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import Nav from "./components/Nav";
import Footer from "./components/Footer";
import SmoothScroll from "./components/SmoothScroll";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://lacrosse-hq.vercel.app"),
  title: "Lacrosse HQ: find men's box and field lacrosse leagues, tournaments and pickup games",
  description: "Search lacrosse leagues by zip code or name, join with your player profile, and keep your stats for good.",
  appleWebApp: { capable: true, title: "LHQ Sheet", statusBarStyle: "black-translucent" },
  icons: { apple: "/app-icon-192.png" },
  openGraph: {
    type: "website", siteName: "Lacrosse HQ", url: "/",
    title: "Lacrosse HQ | Your league. Your stats.",
    description: "Find a men's box or field lacrosse league near you, follow games live, and keep your stats forever.",
  },
  twitter: { card: "summary_large_image", title: "Lacrosse HQ | Your league. Your stats.", description: "Find a men's box or field lacrosse league near you, follow games live, and keep your stats forever." },
};

export const viewport: Viewport = { themeColor: "#060a1f", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <SmoothScroll />
        <Suspense fallback={null}><Nav /></Suspense>
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
