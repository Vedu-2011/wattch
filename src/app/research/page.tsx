import type { Metadata } from "next";
import { cardUrl, shareMeta } from "@/lib/alternates";
import { RESEARCH_WORDS } from "@/lib/researchWords";
import { ResearchView } from "./ResearchView";

export const metadata: Metadata = {
  title: RESEARCH_WORDS.en.title,
  description: RESEARCH_WORDS.en.desc,
  alternates: { languages: { en: "/research", es: "/es/research" } },
  ...shareMeta(cardUrl({})),
};

export default function Research() {
  return <ResearchView lang="en" />;
}
