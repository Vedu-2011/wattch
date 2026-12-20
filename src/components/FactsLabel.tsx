import type { HeroLabel } from "@/lib/heroLabel";
import { providerTitle } from "@/lib/names";

/**
 * A real plan's Electricity Facts Label, drawn like the printed one: thick black bars, the price table, the price lines.
 * The one line that costs you money gets the yellow marker. The label itself is an English document, so it says so.
 */
export function FactsLabel({ label, note, noteTitle, caption, swipe = true }: {
  label: HeroLabel; note?: string | null; noteTitle?: string; caption?: string; swipe?: boolean;
}) {
  const k = (n: number) => n.toLocaleString("en-US");
  return (
    <figure className="m-0">
      <div lang="en" className="efl px-4 pb-3 pt-3 sm:px-6 sm:pb-4 sm:pt-4">
        <p className="display text-[1.45rem] leading-[0.95] min-[400px]:text-[1.7rem] sm:text-[2.6rem]">Electricity Facts Label</p>
        <p className="mt-1.5 text-sm font-semibold sm:mt-2 sm:text-base">{providerTitle(label.provider)} · {label.utility} service area</p>
        <p className="text-sm sm:text-base">{label.planName}</p>

        <div className="efl-bar-10 mt-2" />
        <table className="w-full text-left text-sm sm:text-base">
          <caption className="sr-only">Average price per kWh</caption>
          <thead>
            <tr className="text-xs font-semibold sm:text-sm">
              <th scope="col" className="py-1.5 font-semibold leading-tight">Average monthly use</th>
              {[500, 1000, 2000].map((u) => <th key={u} scope="col" className="num whitespace-nowrap py-1.5 pl-2 text-right text-[0.7rem] font-medium sm:text-sm">{k(u)} kWh</th>)}
            </tr>
          </thead>
          <tbody>
            <tr className="efl-rule">
              <th scope="row" className="py-1.5 font-bold leading-tight">Average price per kWh</th>
              <td className="num py-1.5 text-right">{label.avg.k500}¢</td>
              <td className="num py-1.5 text-right text-lg font-medium sm:text-xl">{label.avg.k1000}¢</td>
              <td className="num py-1.5 text-right">{label.avg.k2000}¢</td>
            </tr>
          </tbody>
        </table>

        <div className="efl-bar-5" />
        <p className="hidden pt-1.5 text-xs font-semibold sm:block sm:text-sm">The above price disclosure is based on the following price components:</p>
        <ul className="mt-1">
          {label.rows.map((r, i) => (
            <li key={i} className={`${i ? "efl-rule" : ""} flex flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-sm sm:text-[0.95rem]`}>
              {r.hot && label.quote
                ? <span className="serif py-0.5 text-[0.95rem] leading-snug sm:text-base"><span className={`marker ${swipe ? "marker-swipe" : ""}`}>{label.quote}</span></span>
                : <>
                  <span className={r.hot ? "font-semibold" : ""}>{r.hot ? <span className={`marker ${swipe ? "marker-swipe" : ""}`}>{r.name}</span> : r.name}</span>
                  <span className={`num whitespace-nowrap ${r.hot ? "font-medium" : ""}`}>{r.hot ? <span className={`marker ${swipe ? "marker-swipe" : ""}`}>{r.value}</span> : r.value}</span>
                </>}
            </li>
          ))}
        </ul>
        <div className="efl-bar-10 mt-1" />
      </div>
      {(note || caption) && (
        <figcaption className="mt-3 max-w-prose">
          {note && <p className="serif text-base leading-snug sm:text-lg"><b className="font-sans font-extrabold">↑ {noteTitle}:</b> {note}</p>}
          {caption && <p className="mt-1 text-xs text-ink-2">{caption}</p>}
        </figcaption>
      )}
    </figure>
  );
}
