import type { Metadata } from "next";
import { cardUrl, shareMeta } from "@/lib/alternates";
import { RESEARCH_WORDS } from "@/lib/researchWords";
import { ResearchView } from "../../research/ResearchView";

export const metadata: Metadata = {
  title: RESEARCH_WORDS.es.title,
  description: RESEARCH_WORDS.es.desc,
  alternates: { languages: { en: "/research", es: "/es/research" } },
  ...shareMeta(cardUrl({}, { lang: "es" })),
};

export default function ResearchEs() {
  return <ResearchView lang="es" />;
}
