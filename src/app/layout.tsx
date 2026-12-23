import type { Metadata, Viewport } from "next";
import { DM_Mono, Libre_Franklin, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { Badge, type BadgeCounts, FreshBadge as AreaBadge } from "@/components/FreshBadge";
import { Kapi } from "@/components/Kapi";
import { LangSwitch } from "@/components/LangSwitch";
import { Footer, FooterView, HtmlLang, Nav, NavView, SkipLink, SkipView } from "@/components/SiteChrome";
import { Suspense } from "react";
import { areaInfo, labelCounts } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";
import { countBoth } from "@/lib/countWords";
import { INTRO_WAIT_SCRIPT } from "@/lib/motion/introScript";
import "./globals.css";

// The facts-label type: Libre Franklin for label heads + UI, Source Serif 4 for fine print, DM Mono for every ¢ and kWh.
const franklin = Libre_Franklin({ variable: "--font-franklin", subsets: ["latin"] });
const serif = Source_Serif_4({ variable: "--font-source-serif", subsets: ["latin"] });
const mono = DM_Mono({ variable: "--font-dm-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://getwattch.vercel.app"),
  title: "Wattch — your power plan, read for real",
  description: `Wattch reads the fine print on every electricity plan in Houston and Dallas–Fort Worth and shows what each one really costs at your usage. ${countBoth(labelCounts("houston"), labelCounts("dallas"), "en")}`,
  openGraph: { siteName: "Wattch", type: "website", images: [{ url: "/api/card?kwh=1100", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", images: ["/api/card?kwh=1100"] },
};
export const viewport: Viewport = { themeColor: "#e8e9e5" };

/** When the plan list was last read, and how many labels add up — per area. From the data files, never typed by hand. */
const counts = (a: "houston" | "dallas"): BadgeCounts => {
  return { ...labelCounts(a), city: AREAS[a].city, builtAt: areaInfo(a).builtAt };
};
function FreshBadge() {
  const c = { houston: counts("houston"), dallas: counts("dallas") };
  return <Suspense fallback={<Badge c={c.houston} />}><AreaBadge counts={c} /></Suspense>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${franklin.variable} ${serif.variable} ${mono.variable} antialiased`}>
      <head>
        {/* The layout is shared and static, so it ships lang="en". Fix it before anything paints on Spanish URLs. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){var p=location.pathname;if(p==="/es"||p.indexOf("/es/")===0||new URLSearchParams(location.search).get("lang")==="es")document.documentElement.lang="es"})()` }} />
        {/* Home only, wide screens: hold the headline + box until the load timeline shows them (2.6 s safety). */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_WAIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh flex flex-col bg-page text-ink">
        <Suspense fallback={<SkipView lang="en" />}><SkipLink /></Suspense>
        <header className="no-print mx-auto w-full max-w-6xl px-4 pt-5 flex items-center justify-between gap-x-2 gap-y-1 max-sm:flex-wrap sm:px-5">
          <Link href="/" className="flex items-center gap-2" aria-label="Wattch">
            <Kapi className="h-8 w-8 max-[359px]:hidden sm:h-9 sm:w-9" />
            <span className="display text-xl font-extrabold sm:text-2xl">Wattch</span>
          </Link>
          <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between sm:gap-2">
            <span className="hidden lg:block"><FreshBadge /></span>
            <Suspense fallback={null}><LangSwitch /></Suspense>
            <Suspense fallback={<NavView lang="en" />}><Nav /></Suspense>
          </div>
        </header>
        <div className="no-print mx-auto mt-2 w-full max-w-6xl px-5 lg:hidden"><FreshBadge /></div>
        <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <footer className="no-print mx-auto w-full max-w-6xl px-5 py-10 text-sm text-ink-2">
          <Suspense fallback={<FooterView lang="en" />}><Footer /></Suspense>
          <Suspense fallback={null}><HtmlLang /></Suspense>
        </footer>
      </body>
    </html>
  );
}
