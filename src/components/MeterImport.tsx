"use client";
import { useRef, useState } from "react";
import { MONTHS_BY_LANG } from "@/lib/i18n";
import { MAX_FILE_BYTES, type MeterProfile, hasTimeOfDay, readMeterFile } from "@/lib/meter";
import { METER_WORDS, SMT_GUIDE_URL, SMT_URL } from "@/lib/meterWords";

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

/** "2025-12" → "Dec 2025" */
function monthLabel(key: string | undefined, names: readonly string[]): string {
  const m = /^(\d{4})-(\d{2})$/.exec(key ?? "");
  return m ? `${names[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : key ?? "";
}

/**
 * "Use my real meter data": read a Smart Meter Texas usage file here in the browser and price plans with it.
 * The file is never sent anywhere: it's read with the File API, turned into 12 monthly totals plus a few time-of-day
 * percentages, and the text is dropped.
 */
export function MeterImport({ meter, onUse, onClear, lang = "en" }: { meter: MeterProfile | null; onUse: (p: MeterProfile) => void; onClear: () => void; lang?: "en" | "es" }) {
  const t = METER_WORDS[lang];
  const names = MONTHS_BY_LANG[lang];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function load(file: File | undefined) {
    if (!file) return;
    setErr(null);
    if (file.size > MAX_FILE_BYTES) { setErr(t.errors.tooBig); return; }
    setBusy(true);
    try {
      const text = await file.text();
      const r = readMeterFile(text);
      if (!r.ok) { setErr(r.error === "short" ? t.errors.short(r.have ?? 0) : t.errors[r.error]); return; }
      onUse(r.profile);
    } catch {
      setErr(t.errors.read);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = ""; // the same file can be picked again
    }
  }

  const shown = meter;
  const summary = meter && shown ? (
    <div role="status" className="mt-2 w-full rounded-2xl bg-ok-2 px-3 py-2 text-sm">
      <p className="font-semibold">{t.loaded}</p>
      {shown.from && shown.to && <p className="num">{t.ok(monthLabel(shown.from, names), monthLabel(shown.to, names), sum(shown.months))}</p>}
      {!hasTimeOfDay(shown) && <p className="mt-1">{t.dailyOnly}</p>}
    </div>
  ) : null;

  if (!open) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}
          className="rounded-sm bg-tint px-4 py-2 text-sm font-semibold hover:bg-marker-2 focus-visible:outline-2 focus-visible:outline-marker">
          {meter ? t.change : t.use}
        </button>
        {meter && <button type="button" onClick={onClear} className="text-sm font-medium underline underline-offset-4">{t.back}</button>}
        {summary}
      </>
    );
  }
  return (
    <div className="w-full rounded-2xl bg-tint p-4">
      <p className="text-sm font-semibold">{t.title}</p>
      <p className="mt-1 text-sm text-ink-2">{t.intro}</p>
      <h3 className="mt-3 text-sm font-semibold">{t.stepsTitle}</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
        {t.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a className="font-medium underline underline-offset-4" href={SMT_URL} target="_blank" rel="noreferrer">{t.siteLink}</a>
        <a className="font-medium underline underline-offset-4" href={SMT_GUIDE_URL} target="_blank" rel="noreferrer" lang="en">{t.guideLink}</a>
      </p>
      <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm font-medium">{t.privacy}</p>
      <label className="mt-3 block text-sm font-semibold">
        {t.pick}
        <input ref={input} type="file" accept=".csv,.txt,text/csv,text/plain" disabled={busy}
          onChange={(e) => void load(e.target.files?.[0])}
          className="mt-1 block w-full text-sm font-normal file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-paper" />
      </label>
      {busy && <p role="status" className="mt-2 text-sm text-ink-2">{t.reading}</p>}
      {err && <p role="alert" className="mt-2 rounded-xl bg-loss-2 px-3 py-2 text-sm text-loss">{err}</p>}
      {meter && !err && !busy && summary}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(false)} className="rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-paper">{t.close}</button>
      </div>
    </div>
  );
}
