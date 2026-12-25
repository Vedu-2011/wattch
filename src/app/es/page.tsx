import { canonicalUrl, cardUrl, pageMeta } from "@/lib/alternates";
import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { countBoth } from "@/lib/countWords";
import { labelCounts } from "@/lib/plans/data";

export const metadata: Metadata = pageMeta("/es", {}, {
  title: "Wattch — el precio real de tu plan de luz",
  description: `Wattch lee la letra pequeña de cada plan de electricidad de Houston y de Dallas–Fort Worth y te muestra lo que de verdad cuesta cada uno con tu consumo. ${countBoth(labelCounts("houston"), labelCounts("dallas"), "es")}`,
  card: cardUrl({}, { lang: "es" }),
  languages: { en: canonicalUrl("/"), es: canonicalUrl("/es") },
  builtAhead: true,
});

export default function HomeEs() {
  return <HomeView lang="es" />;
}
