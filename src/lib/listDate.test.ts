import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIST_DATE } from "./listDate";
import { WORDS } from "./i18n";
import { CARD_WORDS } from "./cardWords";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { toClientPlan } from "./headline";
import type { PlanRecord } from "./plans/schema";
import { lowestAdvertised, passesFilters, ptcTopPick, rankable } from "./rank";

const tx = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: "America/Chicago", month: "short", day: "numeric" }).format(new Date(iso));

describe("'the lowest advertised price' is dated to the day Wattch read the list", () => {
  for (const f of ["data/plans.json", "data/plans-dallas.json"]) {
    it(`${f} was read on ${LIST_DATE.en} (Texas time)`, () => {
      const builtAt = JSON.parse(readFileSync(f, "utf8")).builtAt as string;
      expect(tx(builtAt, "en-US")).toBe(LIST_DATE.en);
      expect(LIST_DATE.es).toBe(`${tx(builtAt, "en-US").split(" ")[1]} de dic`);
    });
  }

  it("every screen says 'lowest advertised price' on the dated list, and none says the state lists a plan first", () => {
    const all = JSON.stringify([WORDS.en.moreAYear(false), WORDS.en.moreAYear(true), WORDS.en.stateFirst(69), WORDS.en.shareGap("$378", null),
      WORDS.en.bestBody("X", "$1"), WORDS.en.openFirst("X"), WORDS.en.shortTerm(3, "$1", "$1"), CARD_WORDS.en.more(false), CARD_WORDS.en.more(true), ACTION_WORDS.en.headRest("X"), ACTION_WORDS.en.headRest("X", true), ACTION_WORDS.en.twoGaps(1, 2)]);
    expect(all).not.toMatch(/lists? first|listed first|puts? first|state('s| site's) #1/i);
    for (const s of [WORDS.en.moreAYear(false), WORDS.en.bestBody("X", "$1"), WORDS.en.shareGap("$378", null), WORDS.en.moreAYear(false, true), WORDS.en.bestBody("X", "$1", true), WORDS.en.shareGap("$378", null, true)])
      expect(s).toContain(`the lowest advertised price on the state's ${LIST_DATE.en} list`);
    expect(WORDS.en.stateFirst(69)).toContain(LIST_DATE.en);
    for (const tied of [false, true]) expect(CARD_WORDS.en.more(tied)).toContain(LIST_DATE.en);
    const es = JSON.stringify([WORDS.es.moreAYear(false), WORDS.es.stateFirst(69), WORDS.es.shareGap("$378", null), WORDS.es.moreAYear(true),
      WORDS.es.bestBody("X", "$1"), WORDS.es.openFirst("X"), WORDS.es.shortTerm(3, "$1", "$1"), CARD_WORDS.es.more(false), CARD_WORDS.es.more(true), ACTION_WORDS.es.headRest("X"), ACTION_WORDS.es.headRest("X", true), ACTION_WORDS.es.twoGaps(1, 2)]);
    expect(es).not.toMatch(/primero|#1 del estado/i);
    for (const s of [WORDS.es.moreAYear(false), WORDS.es.bestBody("X", "$1"), WORDS.es.shareGap("$378", null), WORDS.es.moreAYear(false, true), WORDS.es.bestBody("X", "$1", true), WORDS.es.shareGap("$378", null, true)])
      expect(s).toContain(`el precio anunciado más bajo en la lista del estado del ${LIST_DATE.es}`);
    for (const tied of [false, true]) expect(CARD_WORDS.es.more(tied)).toContain(LIST_DATE.es);
  });

  for (const f of ["data/plans.json", "data/plans-dallas.json"]) {
    it(`${f}: the pick really has the lowest advertised price of every plan on the list, ranked or not`, () => {
      const plans = (JSON.parse(readFileSync(f, "utf8")).plans as PlanRecord[]).map(toClientPlan).filter((p) => p.listed);
      expect(ptcTopPick(plans)!.ptc.k1000).toBe(Math.min(...plans.map((p) => p.ptc.k1000)));
    });
  }

  it("with a filter on, the sentences say the lowest price is among the ranked plans that pass it", () => {
    // Variable-rate plans can pass the no-bill-credit filter with a lower advertised price, but Wattch never ranks them:
    // so the filtered sentence may only speak for the plans Wattch ranks.
    for (const f of ["data/plans.json", "data/plans-dallas.json"]) {
      const passing = (JSON.parse(readFileSync(f, "utf8")).plans as PlanRecord[]).map(toClientPlan).filter((p) => p.listed && p.pricing && passesFilters(p, { noCliffs: true }));
      const cents = lowestAdvertised(passing).pick!.ptc.k1000;
      expect(cents).toBe(Math.min(...rankable(passing).map((p) => p.ptc.k1000)));
    }
    for (const s of [WORDS.en.moreAYear(true), WORDS.en.bestBody("X", "$1", true, true)]) expect(s).toContain("(among the plans Wattch ranks that pass your filters)");
    for (const s of [WORDS.es.moreAYear(true), WORDS.es.bestBody("X", "$1", true, true)]) expect(s).toContain("(entre los planes que Wattch ordena por costo y que pasan tus filtros)");
  });

  it("the shared sentence says when filters are on", () => {
    expect(WORDS.en.shareGap("$1", null, false, true)).toContain("(among the plans Wattch ranks that pass my filters)");
    expect(WORDS.es.shareGap("$1", null, false, true)).toContain("(entre los planes que Wattch ordena por costo y que pasan mis filtros)");
    expect(WORDS.en.shareGap("$1", null)).not.toContain("filters");
  });

  it("when another plan has the lowest price and costs under $1 more, the best plan is not called the lowest-priced one", () => {
    for (const tied of [false, true]) {
      expect(WORDS.en.bestBody("X", "$1", tied, true, false)).not.toMatch(/it is also/);
      expect(WORDS.en.bestBody("X", "$1", tied, true, false)).toMatch(/\. (A plan tied for|The plan with) the lowest .* costs less than \$1 a year more here/);
      expect(WORDS.es.bestBody("X", "$1", tied, true, false)).not.toMatch(/también es/);
      expect(WORDS.es.bestBody("X", "$1", tied, true, false)).toMatch(/cuesta aquí menos de \$1 más al año/);
    }
  });

  it("the phone label stays short", () => {
    for (const tied of [false, true]) expect(WORDS.en.stateFirst(143, tied).length).toBeLessThanOrEqual(38);
    for (const tied of [false, true]) expect(WORDS.es.stateFirst(143, tied).length).toBeLessThanOrEqual(42);
  });
});
