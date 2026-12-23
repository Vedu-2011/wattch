import { z } from "zod";
import raw from "@/content/experts.json";

/** One thing I changed because of what an expert said, in both languages, with an optional link to see it. */
const ChangeSchema = z.object({
  en: z.string().min(1),
  es: z.string().min(1),
  link: z.object({ href: z.string().startsWith("/"), en: z.string().min(1), es: z.string().min(1) }).optional(),
});

/**
 * One expert who looked at Wattch, what they told me, and what I changed because of it.
 * The list lives in src/content/experts.json. Add a person only after they really replied.
 * `name` shows only when they said yes in writing to being quoted (`quoteOk: true`); then `said` is their exact words,
 * in their language (English). `saidEs` is my Spanish translation, shown marked as a translation, never as a quote.
 * Without permission, `said` is a summary in my words and the page shows only the role + org.
 */
export const ExpertSchema = z.object({
  name: z.string().min(1).nullable(),
  role: z.string().min(1),
  roleEs: z.string().min(1),
  org: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD"),
  said: z.array(z.string().min(1)).min(1),
  saidEs: z.array(z.string().min(1)).min(1),
  quoteOk: z.boolean(),
  changes: z.array(ChangeSchema).min(1),
}).refine((e) => e.said.length === e.saidEs.length, { message: "saidEs needs one translation per item in said" });
export type Expert = z.infer<typeof ExpertSchema>;

/** Checks the list; a bad entry stops the build instead of showing a half-filled row. */
export function parseExperts(input: unknown): Expert[] {
  return z.array(ExpertSchema).parse(input);
}

/** The name shows only with written permission; otherwise it's the role and organization. */
export function whoSaid(e: Expert, lang: "en" | "es" = "en"): string {
  const role = lang === "es" ? e.roleEs : e.role;
  return e.quoteOk && e.name ? `${e.name}, ${role}, ${e.org}` : `${role}, ${e.org}`;
}

export const EXPERTS: Expert[] = parseExperts(raw);
