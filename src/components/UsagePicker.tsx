"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Lang, words } from "@/lib/i18n";
import type { Area } from "@/lib/plans/ptc";
import { TEXAS_AVG_KWH } from "@/lib/seasons";

const PRESET_KWH = [600, 1100, 2100];

export function UsagePicker({ initial = 1100, lang = "en", area: areaProp, onArea }: { initial?: number; lang?: Lang; area?: Area; onArea?: (a: Area) => void }) {
  const w = words(lang);
  const router = useRouter();
  const [kwh, setKwh] = useState(String(initial));
  const [own, setOwn] = useState<Area>("houston");
  // controlled when the home page passes area/onArea (its stats switch too); otherwise it keeps its own choice
  const area = areaProp ?? own;
  const setArea = (a: Area) => { setOwn(a); onArea?.(a); };
  const n = Math.round(Number(kwh));
  const valid = Number.isFinite(n) && n >= 100 && n <= 5000;
  return (
    <form id="picker"
      className="scroll-mt-24 rounded-3xl bg-paper p-5 sm:p-6 shadow-[var(--shadow-label)]"
      onSubmit={(e) => { e.preventDefault(); if (valid) router.push(`/wall?kwh=${n}${area === "dallas" ? "&area=dallas" : ""}${lang === "es" ? "&lang=es" : ""}`); }}
    >
      <fieldset className="mb-4">
        <legend className="text-sm font-semibold text-ink-2">{w.areaQ}</legend>
        <div role="radiogroup" aria-label={w.areaQ} className="mt-2 flex flex-wrap gap-2">
          {(["houston", "dallas"] as const).map((a) => (
            <button key={a} type="button" role="radio" aria-checked={area === a} onClick={() => setArea(a)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${area === a ? "bg-ink text-paper" : "bg-tint hover:bg-marker-2"}`}>
              {a === "houston" ? w.areaHouston : w.areaDallas}
            </button>
          ))}
        </div>
      </fieldset>
      <label htmlFor="kwh" className="block text-base font-semibold">{w.pickerQ}</label>
      <p className="mt-1 text-sm text-ink-2">{w.pickerHint(TEXAS_AVG_KWH)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {PRESET_KWH.map((p, i) => (
          <button type="button" key={p} onClick={() => setKwh(String(p))}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${n === p ? "bg-ink text-paper" : "bg-tint hover:bg-marker-2"}`}>
            {w.presets[i]} <span className="num opacity-70">· {p.toLocaleString("en-US")}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center rounded-2xl bg-tint px-4 focus-within:ring-2 focus-within:ring-ink">
          <input id="kwh" inputMode="numeric" value={kwh} onChange={(e) => setKwh(e.target.value.replace(/[^0-9]/g, ""))}
            className="num w-full min-w-0 bg-transparent py-3 text-2xl font-semibold outline-none" aria-describedby="kwh-unit" />
          <span id="kwh-unit" className="text-ink-2">kWh</span>
        </div>
        <button disabled={!valid} className="rounded-2xl bg-marker px-5 py-3.5 text-base font-bold text-ink shadow-[var(--shadow-rule)] transition hover:brightness-95 disabled:opacity-40">
          {w.readEvery}
        </button>
      </div>
      {!valid && kwh !== "" && <p className="mt-2 text-sm text-loss">{w.pickerBad}</p>}
    </form>
  );
}
