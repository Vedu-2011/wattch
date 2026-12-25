import type { Metadata } from "next";
import { canonicalUrl, cardUrl, pageMeta } from "@/lib/alternates";
import { RESEARCH_WORDS } from "@/lib/researchWords";
import { ResearchView } from "../../research/ResearchView";

export const metadata: Metadata = pageMeta("/es/research", {}, {
  title: RESEARCH_WORDS.es.title,
  description: RESEARCH_WORDS.es.desc,
  card: cardUrl({}, { lang: "es" }),
  languages: { en: canonicalUrl("/research"), es: canonicalUrl("/es/research") },
});

export default function ResearchEs() {
  return <ResearchView lang="es" />;
}
