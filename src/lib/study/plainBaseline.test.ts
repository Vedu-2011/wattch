import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEADLINE_KWH, headline, toClientPlan } from "@/lib/headline";
import { AREAS, type Area } from "@/lib/plans/ptc";
import type { PlanRecord } from "@/lib/plans/schema";
import { askPlain, buildPrompt, cheapestPick, median, monthsFor, percentile, PROMPT, readAnswer, references, REQUEST, score, type Scored } from "./plainBaseline";

const load = (area: Area) => (JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")) as { plans: PlanRecord[] }).plans;

const row = (id: string, reference: number, answer: number | null, more: Partial<Scored> = {}): Scored => ({
  area: "houston", id, provider: "Made Up Power", planName: id, reference, answer, flatRule: reference, referenceNoAutopay: reference,
  advertised: { k500: 10, k1000: 10 }, ranked: true, deliveryAdded: false, formField: false, cliff: false, ...more,
});

describe("readAnswer", () => {
  it.each([
    ["First guess\nANSWER: $900\nLet me fix that.\nANSWER: $1,703.24", 1703.24], ["**ANSWER: $1,520**", 1520], ["ANSWER: **$1520.5**", 1520.5],
    ["**ANSWER**: $1,234", 1234], ["**ANSWER:**\n\n$1,234", 1234], ["ANSWER: \\$1520", 1520], ["answer: 1520 per year", 1520], ["ANSWER: ~$1,520", 1520],
    ["ANSWER: $<1,234>", 1234], ["ANSWER: roughly $1,234", 1234], ["ANSWER: approx. $1,234", 1234], ["ANSWER: US$1,234", 1234], ["ANSWER: USD 1,234", 1234],
    ["ANSWER: $\\boxed{1234}$", 1234], ["ANSWER: $1,234 - 12 months", 1234], ["ANSWER: $1,234 (approx.)", 1234], ["ANSWER: $1,234.", 1234], ["ANSWER: $1,234.56/year", 1234.56],
    ["ANSWER: $1,234\n(My answer: assumes the rate holds)", 1234], ["ANSWER: $1,150 + $84 = $1,234", 1234], ["ANSWER: $103 per month ($1,234 per year)", 1234], ["ANSWER: $1,234 ($103/month)", 1234],
    ["ANSWER: $1,234 (rounded from 1,233.61)", 1234], ["ANSWER: $13200", 13200],
  ])("reads %j", (reply, want) => expect(readAnswer(reply)).toBe(want));
  it.each(["", "It would cost $1,520 a year.", "ANSWER: $<number>", "ANSWER: cannot be determined", "ANSWER: $0", "ANSWER: $1,200 - $1,400", "ANSWER: $1,200-1,400", "ANSWER: $1,200 to $1,400",
    "ANSWER: $1,234 or $1,300", "ANSWER: $103 per month", "ANSWER: $1.2k", "ANSWER: 13,200 kWh", "ANSWER: depends on 12 things"])("finds no single yearly number in %j", (reply) => expect(readAnswer(reply)).toBeNull());
});

describe("score", () => {
  const rows = [row("a", 1000, 1010), row("b", 1000, 1011), row("c", 1000, 950), row("d", 1000, 1200), row("e", 1000, null)];
  it("counts no usable answer as a miss and keeps the edges in", () => {
    const s = score(rows);
    expect(s.answered).toMatchObject({ k: 4, n: 5 });
    expect(s.within1).toMatchObject({ k: 1, n: 5, rate: 0.2 });
    expect(s.within5).toMatchObject({ k: 3, n: 5 });
    expect(s.medianDollarError).toBe(30.5); // 10, 11, 50, 200
    expect([s.tooLow, s.tooHigh]).toEqual([1, 2]);
  });
  it("accepts the year without autopay credits only in the side score", () => {
    const s = score([row("a", 1000, 1060, { referenceNoAutopay: 1060 })]);
    expect([s.within1.k, s.within1EitherWay.k]).toEqual([0, 1]);
  });
  it("gives the 95% Wilson range", () => {
    const s = score(Array.from({ length: 10 }, (_, i) => row(String(i), 1000, i < 8 ? 1000 : null)));
    expect(s.within1.low).toBeCloseTo(0.4902, 3);
    expect(s.within1.high).toBeCloseTo(0.9433, 3);
  });
  it("handles no answers at all", () => {
    expect(score([row("a", 1000, null)]).medianDollarError).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(percentile([0, 10], 95)).toBeCloseTo(9.5, 9);
  });
});

describe("cheapestPick", () => {
  it("prices the pick with the reference, not with the answer", () => {
    const p = cheapestPick([row("a", 1300, 1400), row("b", 1700, 900), row("c", 1500, null)], (r) => r.answer)!;
    expect(p.pick.id).toBe("b");
    expect(p).toMatchObject({ extraPerYear: 400, place: 3, of: 3, withValue: 2, tied: 1 });
  });
  it("skips plans the site doesn't rank and breaks ties by the advertised price", () => {
    const p = cheapestPick([
      row("x", 100, 100, { ranked: false }),
      row("a", 1300, 900, { advertised: { k500: 9, k1000: 11 } }),
      row("b", 1400, 900, { advertised: { k500: 9, k1000: 10 } }),
    ], (r) => r.answer)!;
    expect(p.pick.id).toBe("b");
    expect(p).toMatchObject({ tied: 2, extraPerYear: 100 });
  });
  it("won't mix cities", () => {
    expect(() => cheapestPick([row("a", 1, 1), row("b", 1, 1, { area: "dallas" })], (r) => r.answer)).toThrow();
  });
});

describe("the reference is the site's own number", () => {
  it("gives $372 extra for Budget Power Prime 12 in Houston", () => {
    const refs = references(load("houston"), "houston").map((r) => ({ ...r, answer: null }));
    const p = cheapestPick(refs, (r) => r.advertised.k1000)!;
    expect(`${p.pick.provider} ${p.pick.planName}`.toLowerCase()).toContain("prime 12");
    expect(Math.round(p.extraPerYear)).toBe(372);
    expect(p.place).toBe(69);
  });
  it.each(["houston", "dallas"] as const)("matches the headline in %s", (area) => {
    const plans = load(area);
    const refs = references(plans, area).map((r) => ({ ...r, answer: null }));
    const h = headline(plans.map(toClientPlan), area);
    const p = cheapestPick(refs, (r) => r.advertised.k1000)!;
    expect(p.pick.id).toBe(h.pick!.plan.id);
    expect(p.extraPerYear).toBe(h.gap);
    expect(p.of).toBe(h.ranked.length);
    expect(refs.length).toBe(plans.filter((x) => x.check.status === "verified").length);
    for (const r of h.ranked) expect(refs.find((x) => x.id === r.plan.id)!.reference).toBe(r.annual);
  });
  it("works out the flat rule from the printed 1,000 kWh price", () => {
    const plans = load("houston");
    const r = references(plans, "houston")[0];
    const p = plans.find((x) => x.meta.id === r.id)!;
    expect(r.flatRule).toBeCloseTo((12 * HEADLINE_KWH * p.pricing!.labelAvg.k1000) / 100, 2);
  });
});

describe("the plain prompt", () => {
  it("holds the full label and all 12 months, and nothing about credits or fees", () => {
    const label = `line 1 $& $1\n${"x".repeat(30000)}\nlast line`;
    const text = buildPrompt(label, monthsFor("houston"));
    expect(text).toContain(label);
    expect(text).toContain("January: 779 kWh");
    expect(text.match(/ kWh$/gm)).toHaveLength(12);
    expect(text.endsWith("What would this home pay for the year? End with ANSWER: $<number>")).toBe(true);
    expect(PROMPT).not.toMatch(/credit|fee|delivery|tier|tax/i);
  });
});

describe("askPlain (made-up replies, no network)", () => {
  const reply = (text: string) => new Response(JSON.stringify({
    content: [{ type: "thinking", thinking: "" }, { type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 2000 },
  }));
  it("sends one user message with the app's model and reads the usage", async () => {
    let sent: Record<string, unknown> = {};
    const r = await askPlain("k", "LABEL", monthsFor("dallas"), { fetchImpl: (async (_u: unknown, init?: RequestInit) => { sent = JSON.parse(String(init?.body)); return reply("ANSWER: $1"); }) as typeof fetch });
    expect(sent).toEqual({ ...REQUEST, messages: [{ role: "user", content: buildPrompt("LABEL", monthsFor("dallas")) }] });
    expect(r).toMatchObject({ text: "ANSWER: $1", stopReason: "end_turn", tries: 1 });
    expect(r.dollars).toBeCloseTo(0.0011, 9);
  });
  it("tries again when no reply came, never when a reply is bad", async () => {
    let n = 0;
    const flaky = (async () => { n++; if (n === 1) throw new TypeError("fetch failed"); if (n === 2) return new Response("busy", { status: 529 }); return reply("I can't tell."); }) as unknown as typeof fetch;
    const r = await askPlain("k", "L", [], { fetchImpl: flaky, wait: async () => {} });
    expect([n, r.tries, readAnswer(r.text)]).toEqual([3, 3, null]);
  });
  it("stops at once on a bad request", async () => {
    let n = 0;
    const bad = (async () => { n++; return new Response("no", { status: 400 }); }) as unknown as typeof fetch;
    await expect(askPlain("k", "L", [], { fetchImpl: bad, wait: async () => {} })).rejects.toThrow("400");
    expect(n).toBe(1);
  });
});
