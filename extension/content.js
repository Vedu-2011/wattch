/*
 * Wattch on Power to Choose: next to each plan's sticker price, the true monthly cost at your usage (set in the
 * popup, 1,100 kWh to start) and a "usage trap" badge when a bill credit or minimum-use fee can bite.
 * Reads only the page it runs on and the plan data shipped inside the extension (plans.js). Sends nothing by itself:
 * your kWh goes to Wattch only in a plan link you click.
 */
(function () {
  "use strict";
  var DATA = globalThis.WattchData;
  var BILL = globalThis.WattchBill;
  if (!DATA || !BILL) return;

  var MIN_KWH = 100;
  var MAX_KWH = 5000;
  var BOX = "wattch-box";
  var kwh = DATA.defaultKwh;

  var REASONS = {
    variable: "Variable price, so no true cost. It can change any month.",
    prepaid: "Prepaid plan, so no true cost.",
    unchecked: "Wattch couldn't check this label's math, so no true cost.",
    delisted: "Wattch read this plan before it left the list.",
  };

  var SAME_PRICE = 0.051; // Power to Choose prints one decimal; anything more is a new price

  /** The row's printed averages, e.g. { k500: 11.1, k1000: 10.2, k2000: 9.7 } (missing ones left out). */
  function pagePrices(tr) {
    var out = {};
    var main = tr.querySelector("td.td-price strong.price");
    if (main) out.k1000 = parseFloat(main.textContent);
    tr.querySelectorAll("td.td-price .unit").forEach(function (u) {
      var m = /^\s*(500|2000)\s*kWh/i.exec(u.textContent);
      var span = u.querySelector("span");
      if (m && span) out["k" + m[1]] = parseFloat(span.textContent);
    });
    return out;
  }

  /** null when the page still shows the prices Wattch read; otherwise the first price that moved, then and now. */
  function priceChange(plan, tr) {
    var now = pagePrices(tr);
    if (!isFinite(now.k1000)) return { kwh: null };
    var keys = ["k1000", "k500", "k2000"];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (isFinite(now[k]) && Math.abs(now[k] - plan.read[k]) > SAME_PRICE) return { kwh: k.slice(1), then: plan.read[k], now: now[k] };
    }
    return null;
  }

  var usd = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
  var clampKwh = function (v) {
    var n = Math.round(Number(v));
    return isFinite(n) && n >= MIN_KWH && n <= MAX_KWH ? n : DATA.defaultKwh;
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function planLink(id) {
    return DATA.site + "/plan/" + encodeURIComponent(id) + "?kwh=" + kwh;
  }

  /** One plan's Wattch box. Returns { node, monthly } (monthly null when there's no true cost). */
  function boxFor(id, tr) {
    var plan = DATA.plans[id];
    var box = el("div", BOX);
    box.setAttribute("data-wattch-id", id);
    box.appendChild(el("span", "wattch-k", "Wattch"));
    if (!plan) {
      box.classList.add("wattch-quiet");
      box.appendChild(el("span", "wattch-note", "Not read by Wattch yet."));
      return { node: box, monthly: null };
    }
    var monthly = null;
    var changed = plan.pricing ? priceChange(plan, tr) : null;
    if (changed) {
      box.classList.add("wattch-quiet", "wattch-changed");
      box.appendChild(el("span", "wattch-note", changed.kwh === null
        ? "Couldn't match this price to the label Wattch read on " + DATA.readOn + ", so no true cost."
        : "New price since " + DATA.readOn + ": " + changed.then.toFixed(1) + "¢ → " + changed.now.toFixed(1) + "¢ at " + Number(changed.kwh).toLocaleString("en-US") + " kWh. No true cost until Wattch reads the new label."));
    } else if (plan.pricing) {
      var shape = DATA.shapes[plan.area] || DATA.shapes.houston;
      var t = BILL.trueMonthly(plan.pricing, kwh, shape);
      monthly = t.monthly;
      var cost = el("span", "wattch-cost");
      cost.appendChild(el("strong", "wattch-money", usd(t.monthly) + "/mo"));
      cost.appendChild(el("span", "wattch-note", "true cost at " + kwh.toLocaleString("en-US") + " kWh · " + t.avgCents.toFixed(1) + "¢ real"));
      box.appendChild(cost);
      box.setAttribute("data-wattch-monthly", String(t.monthly));
      // the site counts credits that need autopay or an add-on; say so, so the number isn't a surprise
      var cond = plan.pricing.credits.filter(function (c) { return c.conditional; });
      if (cond.length) {
        var off = cond.reduce(function (s, c) { return s + c.dollars; }, 0);
        box.appendChild(el("span", "wattch-note wattch-cond", "Counts a " + usd(off) + " credit that needs autopay or an add-on."));
      }
    } else {
      box.classList.add("wattch-quiet");
      box.appendChild(el("span", "wattch-note", REASONS[plan.why] || REASONS.unchecked));
    }
    if (plan.traps.length) {
      var badge = el("span", "wattch-trap", changed ? "Usage trap on its " + DATA.readOn + " label" : "Usage trap");
      badge.title = plan.traps.map(function (x) { return x.label; }).join(", ");
      box.appendChild(badge);
      box.appendChild(el("span", "wattch-note", plan.traps.map(function (x) { return x.label; }).join(" · ")));
    }
    var a = el("a", "wattch-link", monthly !== null ? "Why this number" : "What Wattch read on " + DATA.readOn);
    a.href = planLink(id);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    box.appendChild(a);
    return { node: box, monthly: monthly };
  }

  function rows() {
    return Array.prototype.slice.call(document.querySelectorAll("input.chkcompare")).map(function (input) {
      var tr = input.closest("tr");
      return { id: String(input.value || "").trim(), tr: tr, cell: tr && (tr.querySelector("td.td-price") || tr.querySelector("td.td-plan")) };
    }).filter(function (r) { return r.id && r.cell; });
  }

  function render() {
    observer.disconnect();
    document.querySelectorAll("." + BOX).forEach(function (b) { b.remove(); });
    document.querySelectorAll(".wattch-best-row").forEach(function (r) { r.classList.remove("wattch-best-row"); });
    var best = null;
    rows().forEach(function (r) {
      var made = boxFor(r.id, r.tr);
      r.cell.appendChild(made.node);
      if (made.monthly !== null && (!best || made.monthly < best.monthly)) best = { monthly: made.monthly, node: made.node, tr: r.tr };
    });
    if (best) {
      best.tr.classList.add("wattch-best-row");
      best.node.insertBefore(el("span", "wattch-best", "Lowest true cost on this page"), best.node.children[1]);
    }
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Power to Choose redraws the table when you filter or page; redraw our boxes when new rows show up.
  var timer = null;
  var observer = new MutationObserver(function () {
    var missing = rows().some(function (r) { return !r.cell.querySelector("." + BOX); });
    if (!missing) return;
    clearTimeout(timer);
    timer = setTimeout(render, 150);
  });

  function start(stored) {
    kwh = clampKwh(stored);
    render();
  }

  if (globalThis.chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ kwh: DATA.defaultKwh }, function (v) { start(v.kwh); });
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === "local" && changes.kwh) start(changes.kwh.newValue);
    });
  } else {
    start(DATA.defaultKwh);
  }
})();
