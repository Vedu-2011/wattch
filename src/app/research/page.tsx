import type { Metadata } from "next";
import { canonicalUrl, cardUrl, pageMeta } from "@/lib/alternates";
import { RESEARCH_WORDS } from "@/lib/researchWords";
import { ResearchView } from "./ResearchView";

export const metadata: Metadata = pageMeta("/research", {}, {
  title: RESEARCH_WORDS.en.title,
  description: RESEARCH_WORDS.en.desc,
  card: cardUrl({}),
  languages: { en: canonicalUrl("/research"), es: canonicalUrl("/es/research") },
});

export default function Research() {
  return <ResearchView lang="en" />;
}
