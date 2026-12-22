import { cardUrl, shareMeta } from "@/lib/alternates";
import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { countLine } from "@/lib/countWords";
import { labelCounts } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";

export const metadata: Metadata = {
  title: "Wattch — el precio real de tu plan de luz",
  description: `Wattch lee la letra pequeña de cada plan de electricidad de Houston y de Dallas–Fort Worth y te muestra lo que de verdad cuesta cada uno con tu consumo. ${countLine(labelCounts("houston"), AREAS.houston.city, "es")}.`,
  alternates: { languages: { en: "/", es: "/es" } },
  ...shareMeta(cardUrl({}, { lang: "es" })),
};

export default function HomeEs() {
  return <HomeView lang="es" />;
}
