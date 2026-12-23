import { describe, expect, it } from "vitest";
import { sample, textCreditKwh, textFee, textTerm, wilson } from "./stats";

describe("wilson", () => {
  it("matches the textbook 95% interval for 8 of 10", () => {
    const ci = wilson(8, 10);
    expect(ci.low).toBeCloseTo(0.4902, 3);
    expect(ci.high).toBeCloseTo(0.9433, 3);
  });
  it("stays inside 0..1 at the edges", () => {
    expect(wilson(10, 10).high).toBeCloseTo(1, 9);
    expect(wilson(0, 10).low).toBe(0);
    expect(wilson(0, 0)).toEqual({ low: 0, high: 0 });
  });
});

describe("sample", () => {
  it("is the same every time for the same seed and never repeats an item", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const a = sample(items, 40, 20261222);
    expect(sample(items, 40, 20261222)).toEqual(a);
    expect(new Set(a).size).toBe(40);
    expect(sample(items, 40, 7)).not.toEqual(a);
  });
});

describe("label text readers", () => {
  const champion = "Disclosure Chart Type of Product Fixed Rate Contract Term 24 Month(s) Do I have a termination fee or any fees associated with terminating service? Yes, Early Termination Fee: $250.00 If applicable";
  it("finds contract length and a flat fee", () => {
    expect(textTerm(champion)).toBe(24);
    expect(textFee(champion)).toEqual({ dollars: 250, perMonthRemaining: false });
  });
  it("finds a per-month-remaining fee", () => {
    expect(textFee("Early Termination Fee: $20 per month remaining on the contract")).toEqual({ dollars: 20, perMonthRemaining: true });
    // real label phrasings (BKV, Rhythm, SmartEnergy) that an earlier pattern missed
    const q = "Do I have a termination fee or any fees associated with terminating service? ";
    expect(textFee(q + "$20.00 early termination fee per month remaining in the Initial Term")).toEqual({ dollars: 20, perMonthRemaining: true });
    expect(textFee(q + "Yes, a termination fee will be assessed if this Contract is canceled prior to the end of the Contract term in the amount of $20.00 (twenty dollars) for each whole month remaining")).toEqual({ dollars: 20, perMonthRemaining: true });
    expect(textFee(q + "An early termination fee in the amount of $20 (twenty dollars) for each whole month remaining in the contract term")).toEqual({ dollars: 20, perMonthRemaining: true });
    // a monthly base charge elsewhere must not be read as a per-month fee
    expect(textFee("Base charge $9.95 per month. Early termination fee: $150")).toEqual({ dollars: 150, perMonthRemaining: false });
  });
  it("reads 'no fee' as $0 and gives null when nothing is printed", () => {
    expect(textFee("Do I have a termination fee or any fees associated with terminating service? No")).toEqual({ dollars: 0, perMonthRemaining: false });
    expect(textTerm("nothing here")).toBeNull();
    expect(textFee("nothing here")).toBeNull();
  });
  it("collects kWh amounts near 'credit'", () => {
    expect(textCreditKwh("A $100 usage credit applies when usage is 1,000 kWh or more. Average 500 kWh")).toEqual([1000]);
    // real label phrasings (Constellation, Dallas small-commercial)
    expect(textCreditKwh("Average Monthly Use 500kWh 1,000kWh 2,000kWh Average price per kWh 17.5¢ 13.5¢ 14.3¢ ... Residential Usage Credit 35.00 $ per bill month if usage >= 1000kWh Additional Residential Usage Credit 15.00 $ per bill month if usage >= 2000kWh")).toEqual([1000, 2000]);
    expect(textCreditKwh("if your monthly usage is greater than 1,000 kWh, then you will receive a $100 monthly service fee credit")).toEqual([1000]);
    // the 500 / 1,000 / 2,000 average-price table alone is not a credit threshold
    expect(textCreditKwh("BILL CREDIT plan. Average Monthly Use 500kWh 1,000kWh 2,000kWh")).toEqual([]);
  });
});
