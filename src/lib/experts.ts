import { z } from "zod";
import raw from "@/content/experts.json";

/**
 * One expert who looked at Wattch, what they told me, and what I changed because of it.
 * The list lives in src/content/experts.json and starts empty. Add a person only after they really replied.
 * `name` stays null unless they said yes in writing to being quoted (`quoteOk: true`); then the page shows it.
 */
export const ExpertSchema = z.object({
  name: z.string().min(1).nullable(),
  role: z.string().min(1),
  org: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD"),
  said: z.string().min(1),
  quoteOk: z.boolean(),
  whatIChanged: z.string().min(1),
});
export type Expert = z.infer<typeof ExpertSchema>;

/** Checks the list; a bad entry stops the build instead of showing a half-filled row. */
export function parseExperts(input: unknown): Expert[] {
  return z.array(ExpertSchema).parse(input);
}

/** The name shows only with written permission; otherwise it's the role and organization. */
export function whoSaid(e: Expert): string {
  return e.quoteOk && e.name ? `${e.name}, ${e.role}, ${e.org}` : `${e.role}, ${e.org}`;
}

export const EXPERTS: Expert[] = parseExperts(raw);
