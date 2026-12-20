/*
 * Wattch bill math, plain JavaScript (no build step, no remote code).
 * A line-for-line copy of src/lib/bill (monthlyBill, annualCost) and src/lib/seasons (seasonalYear).
 * src/lib/extensionBill.test.ts checks it gives the same yearly cost as the site for every plan.
 */
(function (root) {
  "use strict";
  var cents = function (d) { return Math.round(d * 100) / 100; };

  function energyDollars(p, kwh) {
    if (p.touPeriods.length > 0) {
      return p.touPeriods.reduce(function (s, t) { return s + (kwh * t.share * t.cents) / 100; }, 0);
    }
    var tiers = p.energyTiers.slice().sort(function (a, b) { return a.fromKwh - b.fromKwh; });
    var total = 0;
    for (var i = 0; i < tiers.length; i++) {
      var start = tiers[i].fromKwh;
      var end = i + 1 < tiers.length ? tiers[i + 1].fromKwh : Infinity;
      var used = Math.max(0, Math.min(kwh, end) - start);
      total += (used * tiers[i].cents) / 100;
    }
    return total;
  }

  /** One month's bill before taxes. Conditional credits (autopay and the like) count, as on the site. */
  function monthlyBill(p, kwh) {
    var sum = energyDollars(p, kwh) + p.baseChargeDollars + (kwh * p.tduCentsPerKwh) / 100 + p.tduMonthlyDollars;
    p.usageFees.forEach(function (f) { if (kwh < f.belowKwh) sum += f.dollars; });
    p.amortizedFees.forEach(function (f) { sum += f.dollars / f.months; });
    p.credits.forEach(function (c) {
      if (kwh >= c.minKwh && (c.maxKwh === null || kwh <= c.maxKwh)) sum -= c.dollars;
    });
    return cents(sum);
  }

  function annualCost(p, months) {
    return cents(months.reduce(function (s, kwh) { return s + monthlyBill(p, kwh); }, 0));
  }

  function seasonalYear(avgKwh, shape) {
    return shape.map(function (s) { return Math.round(avgKwh * s); });
  }

  /** The site's "true monthly cost": a real year shaped like the area's, divided by 12. */
  function trueMonthly(p, avgKwh, shape) {
    var months = seasonalYear(avgKwh, shape);
    var annual = annualCost(p, months);
    var used = months.reduce(function (s, m) { return s + m; }, 0);
    return { annual: annual, monthly: Math.round((annual / 12) * 100) / 100, avgCents: used > 0 ? Math.round((annual / used) * 1000) / 10 : 0 };
  }

  root.WattchBill = { monthlyBill: monthlyBill, annualCost: annualCost, seasonalYear: seasonalYear, trueMonthly: trueMonthly };
})(typeof globalThis !== "undefined" ? globalThis : this);
