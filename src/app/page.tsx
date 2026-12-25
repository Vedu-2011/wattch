import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { canonicalUrl, cardUrl, pageMeta } from "@/lib/alternates";
import { homeMeta } from "@/lib/homeMeta";

export const metadata: Metadata = pageMeta("/", {}, {
  ...homeMeta(),
  card: cardUrl({}),
  languages: { en: canonicalUrl("/"), es: canonicalUrl("/es") },
  builtAhead: true,
});

export default function Home() {
  return <HomeView lang="en" />;
}
