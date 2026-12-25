import { ImageResponse } from "next/og";
import { CARD_WORDS as W } from "@/lib/cardWords";
import { compareYear, notFirm } from "@/lib/compare";
import { areaOf, clientPlans, labelCounts, planById } from "@/lib/plans/data";
import { countShort } from "@/lib/countWords";
import { realTouShares } from "@/lib/meter";
import { anyFilter, filterOpts, parseWallParams } from "@/lib/params";
import { modeledLine } from "@/lib/modeledWords";
import { AREAS } from "@/lib/plans/ptc";
import { reveal, standing, whyLine, yearFor } from "@/lib/rank";
import { providerTitle } from "@/lib/names";


const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Share card for one result (1200×630). Every number is computed here by the same code as the page. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { kwh, seasons, months, meter, filters, withConditional, area, lang } = parseWallParams((k) => sp.get(k));
  const t = W[lang];
  // what the plan and compare cards' yearly dollars were priced on, in the corner of the card
  const basis = months ? t.mine : modeledLine(lang, kwh, seasons);
  const opts = { seasons, months, meter, area, includeConditional: withConditional, ...filterOpts(filters) };
  // ?plan=<id> (plan pages): that plan's real cost and rank, when it's ranked; otherwise the general card below
  const planId = sp.get("plan");
  const st = planId ? standing(clientPlans(area), planId, kwh, opts) : null;
  // ?a=&b= (compare pages): the same yearly totals the compare page shows, when both plans are ranked ones in the same area
  // (a variable/prepaid/unverified plan has no firm yearly number, so the card falls back to the general one)
  const pa = planById(sp.get("a") ?? ""), pb = planById(sp.get("b") ?? "");
  if (!planId && pa?.pricing && pb?.pricing && !notFirm(pa) && !notFirm(pb) && areaOf(pa.meta.id) === areaOf(pb.meta.id)) {
    const ar = areaOf(pa.meta.id) ?? "houston";
    const c = compareYear(pa.pricing, pb.pricing, months ?? yearFor(kwh, seasons, ar), { includeConditional: withConditional, sharesA: realTouShares(pa.meta.id, pa.pricing, meter), sharesB: realTouShares(pb.meta.id, pb.pricing, meter) });
    return compareCard(c, pa.meta.planName, pb.meta.planName, t, `${basis} · ${AREAS[ar].city}`);
  }
  if (st) return planCard(st, t, `${basis} · ${AREAS[area].city}${anyFilter(filters) ? t.filtered : ""}`);
  // the general card: the lowest advertised price vs your best (only computed when no plan/compare card was returned)
  const r = reveal(clientPlans(area), kwh, opts);
  const big = r.pick && r.gap >= 1;
  const why = r.pick ? whyLine(r.pick.plan.pricing!, r.pick.months, lang) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#111110", color: "#ffffff", padding: "56px 64px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Brand />
          <div style={{ display: "flex", fontSize: 26, color: "#ffe500" }}>{months ? `${t.mine} · ` : big ? "" : `${t.perMonth(kwh.toLocaleString("en-US"))} · `}{AREAS[area].city}{anyFilter(filters) ? t.filtered : ""}</div>
        </div>
        {big ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 148, fontWeight: 800, color: "#ffe500", lineHeight: 1 }}>{money(r.gap)}</div>
            <div style={{ display: "flex", fontSize: 42, fontWeight: 700, lineHeight: 1.15, marginTop: 8 }}>{t.more(r.tied)}</div>
            {!months && <div style={{ display: "flex", fontSize: 32, fontWeight: 700, marginTop: 10, color: "#ffe500" }}>{modeledLine(lang, kwh, seasons)}</div>}
            {why && <div style={{ display: "flex", fontSize: 26, marginTop: 14, color: "#d4d5d0" }}>{why}</div>}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 40, color: "#ffe500" }}>{t.best}</div>
            <div style={{ display: "flex", fontSize: 80, fontWeight: 800, lineHeight: 1.05 }}>{r.best?.plan.planName ?? "—"}</div>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 26, color: "#d4d5d0" }}>
          <div style={{ display: "flex" }}>{r.best ? t.my1(r.best.plan.planName, money(r.best.annual)) : ""}</div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22 }}>
            <div style={{ display: "flex" }}>{countShort(labelCounts(area), lang)}</div>
            <div style={{ display: "flex" }}>getwattch.vercel.app</div>
          </div>
        </div>
      </div>
    ),
    SIZE,
  );
}

/**
 * The bolt and the name. The bolt is drawn here on purpose: a "⚡" character makes the picture maker download the drawing
 * from another company's server for every card, and a card would fail whenever that server did.
 */
function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 800 }}>
      <svg width="40" height="40" viewBox="0 0 40 40" style={{ marginRight: 10 }}><path d="M27 1 4 21.5h13L11 39 36 17.5H22.5z" fill="#ffac33" stroke="#ffac33" strokeWidth="2" strokeLinejoin="round" /></svg>
      Wattch
    </div>
  );
}

const SIZE = { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600" } };

/** One plan's card: what it's advertised at, what it really costs this home, and where it ranks. */
function planCard(st: NonNullable<ReturnType<typeof standing>>, t: (typeof W)["en" | "es"], top: string) {
  const { me, position, of } = st, gap = Math.round(st.gap);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#111110", color: "#ffffff", padding: "56px 64px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Brand />
          <div style={{ display: "flex", fontSize: 24, color: "#ffe500" }}>{top}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, lineHeight: 1.05 }}>{me.plan.planName}</div>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 18 }}>
            <div style={{ display: "flex", fontSize: 36, color: "#d4d5d0" }}>{t.advertised(me.plan.ptc.k1000)}</div>
            <div style={{ display: "flex", fontSize: 96, fontWeight: 800, color: "#ffe500", marginLeft: 18, lineHeight: 1 }}>{money(me.annual)}</div>
            <div style={{ display: "flex", fontSize: 36, color: "#d4d5d0" }}>{t.perYear}</div>
          </div>
          <div style={{ display: "flex", fontSize: 32, marginTop: 18 }}>{position === 1 ? t.isBest : `${t.rankOf(position, of)} · ${gap >= 1 ? t.vsBest(money(gap)) : t.nearBest}`}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#d4d5d0" }}>
          <div style={{ display: "flex" }}>{providerTitle(me.plan.provider)}</div>
          <div style={{ display: "flex" }}>getwattch.vercel.app</div>
        </div>
      </div>
    ),
    SIZE,
  );
}

/** Two plans side by side: who saves what over the year (compareYear, same as the compare page). */
function compareCard(c: ReturnType<typeof compareYear>, nameA: string, nameB: string, t: (typeof W)["en" | "es"], top: string) {
  const d = Math.round(Math.abs(c.diff));
  const [win, lose] = c.diff > 0 ? [nameA, nameB] : [nameB, nameA];
  const box = (name: string, total: number, hot: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "22px 26px", borderRadius: 24, background: hot ? "#ffe500" : "#2e2620", color: hot ? "#111110" : "#ffffff" }}>
      <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>{name}</div>
      <div style={{ display: "flex", fontSize: 56, fontWeight: 800, marginTop: 6 }}>{money(total)}{t.perYear}</div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#111110", color: "#ffffff", padding: "56px 64px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Brand />
          <div style={{ display: "flex", fontSize: 24, color: "#ffe500" }}>{top}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {d >= 1
            ? <div style={{ display: "flex", flexWrap: "wrap", fontSize: 52, fontWeight: 800, lineHeight: 1.15 }}><span style={{ color: "#ffe500" }}>{win}</span>&nbsp;{t.saves(money(d))}</div>
            : <div style={{ display: "flex", fontSize: 52, fontWeight: 800 }}>{t.sameCost}</div>}
          {d >= 1 && <div style={{ display: "flex", fontSize: 30, color: "#d4d5d0", marginTop: 8 }}>{t.over(lose)}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 20 }}>
            {box(nameA, c.totalA, c.diff > 0)}
            {box(nameB, c.totalB, c.diff < 0)}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 26, color: "#d4d5d0", marginTop: 18 }}>getwattch.vercel.app</div>
        </div>
      </div>
    ),
    SIZE,
  );
}
