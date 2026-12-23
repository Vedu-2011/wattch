import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { CARD_WORDS } from "@/lib/cardWords";
import { modeledLine } from "@/lib/modeledWords";
import { clientPlans } from "@/lib/plans/data";
import { reveal } from "@/lib/rank";

vi.mock("server-only", () => ({}));
// keep the card's markup instead of drawing the picture, so its words can be read
let drawn: ReactElement;
vi.mock("next/og", () => ({ ImageResponse: class { constructor(el: ReactElement) { drawn = el; } } }));
const { GET } = await import("./route");
const card = async (q: string) => {
  await GET(new Request(`http://x/api/card?${q}`));
  return renderToStaticMarkup(drawn).replace(/<[^>]+>/g, " ");
};

const { pick, best } = reveal(clientPlans("houston"), 1100, { seasons: true, area: "houston", includeConditional: true });
const first = pick!.plan.id, top = best!.plan.id;
const cards = { general: "", plan: `&plan=${first}`, compare: `&a=${top}&b=${first}` };
const own = "&m=700.650.700.850.1200.1500.1700.1800.1400.1000.750.700";

describe("every share card says what its yearly gap was priced on", () => {
  for (const [name, q] of Object.entries(cards)) for (const lang of ["en", "es"] as const) {
    it(`${name} card, ${lang}`, async () => {
      const text = await card(`kwh=1100&lang=${lang}${q}`);
      expect(text).toContain("$372");
      expect(text).toContain(modeledLine(lang, 1100, true));
      const mine = await card(`kwh=1100&lang=${lang}${q}${own}`);
      expect(mine).toContain(CARD_WORDS[lang].mine);
      expect(mine).not.toMatch(/modeled|estimado/i);
      if (name !== "general") expect(await card(`kwh=1100&flat=1&lang=${lang}${q}`)).toContain(modeledLine(lang, 1100, false));
    });
  }
});
