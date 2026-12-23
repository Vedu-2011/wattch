"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACTION_WORDS } from "@/components/home/actionWords";
import type { TrapCard } from "@/lib/hero";
import type { HeroLabel } from "@/lib/heroLabel";
import type { Lang } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";

/** The WebGL card is only fetched on wide screens with motion allowed; it never blocks the box. */
const LabelCard3D = dynamic(() => import("@/components/home/LabelCard3D").then((m) => m.LabelCard3D), { ssr: false });
/** ms after the 3D card is ready: flip to the real price, then back to the label */
const AUTO_FLIPS = [1400, 5200];
const WIDE_3D = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

type Props = { label: HeroLabel; card: TrapCard; kwh: number; lang: Lang };

/** What both faces print. The WebGL card draws the same words onto its two sides. */
export type CardFaces = {
  title: string; who: string; plan: string; avgHead: string; avg: [string, string, string]; hot: string | null;
  really: string; real: string; sticker: string; stickerWord: string; more: string;
};

export function cardFaces({ label, card, kwh, lang }: Props): CardFaces {
  const t = ACTION_WORDS[lang];
  const hot = label.rows.find((r) => r.hot);
  return {
    title: "Electricity Facts Label",
    who: `${providerTitle(label.provider)} · ${label.utility}`,
    plan: label.planName,
    avgHead: "Average price per kWh",
    avg: [`${label.avg.k500}¢`, `${label.avg.k1000}¢`, `${label.avg.k2000}¢`],
    hot: label.quote ?? (hot ? `${hot.name}: ${hot.value}` : null),
    really: t.cardReally(kwh),
    real: `${card.real.toFixed(1)}¢`,
    sticker: `${card.sticker.toFixed(1)}¢`,
    stickerWord: t.cardSticker,
    more: t.cardMore(card.over),
  };
}

let webglChecked: boolean | null = null;
/** Tests for WebGL2 once per page and frees the test context right away (browsers cap live contexts at ~16). */
function hasWebgl(): boolean {
  if (webglChecked !== null) return webglChecked;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webglChecked = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglChecked = false;
  }
  return webglChecked;
}

/**
 * The hero's one object: the plan's own Electricity Facts Label, lit and tilted. It flips to show what it really costs.
 * Phones and reduced motion get this HTML card (tap to flip); wide screens lay the WebGL card over it once it's ready.
 */
export function HeroCard(props: Props) {
  const t = ACTION_WORDS[props.lang];
  const { label, card, kwh, lang } = props;
  const f = useMemo(() => cardFaces({ label, card, kwh, lang }), [label, card, kwh, lang]);
  const [flipped, setFlipped] = useState(false);
  const touched = useRef(false);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(WIDE_3D);
    const update = () => setWebgl(mq.matches && hasWebgl());
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  // once the WebGL card is up it shows its back (the real price) once, then turns back, unless someone flips it first
  useEffect(() => {
    if (!ready) return;
    const timers = AUTO_FLIPS.map((ms, i) => window.setTimeout(() => { if (!touched.current) setFlipped(i % 2 === 0); }, ms));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [ready]);
  const flip = () => { touched.current = true; setFlipped((v) => !v); };

  return (
    <div className={`hx-card ${webgl && ready ? "is-3d" : ""}`} data-card>
      <button type="button" className={`hx-card-flip ${flipped ? "is-flipped" : ""}`} aria-pressed={flipped}
        onClick={flip}>
        <span className="sr-only">{`${t.cardFlip}. ${f.plan}: ${f.really}, ${f.real}; ${f.sticker} ${f.stickerWord}. ${f.more}.`}</span>
        <span className="hx-card-inner" aria-hidden="true">
          <span className="hx-face hx-face-front" lang="en">
            <span className="display hx-face-title">{f.title}</span>
            <span className="hx-face-who">{f.who}</span>
            <span className="hx-face-plan">{f.plan}</span>
            <span className="hx-face-bar" />
            <span className="hx-face-row"><b>{f.avgHead}</b></span>
            <span className="hx-face-avg num">
              <span>{f.avg[0]}</span><span className="hx-face-mid">{f.avg[1]}</span><span>{f.avg[2]}</span>
            </span>
            <span className="hx-face-bar hx-face-bar-thin" />
            {f.hot && <span className="hx-face-hot">{f.hot}</span>}
          </span>
          <span className="hx-face hx-face-back">
            <span className="hx-face-really">{f.really}</span>
            <span className="num hx-face-real">{f.real}</span>
            <span className="num hx-face-sticker"><s>{f.sticker}</s> {f.stickerWord}</span>
            <span className="hx-face-more">{f.more}</span>
          </span>
        </span>
      </button>
      <span className="hx-card-hint" aria-hidden="true">{flipped ? t.cardBack : t.cardFlip} ↻</span>
      {webgl && (
        <div className="hx-card-gl" aria-hidden="true">
          <LabelCard3D faces={f} flipped={flipped} onReady={() => setReady(true)} onFlip={flip} />
        </div>
      )}
    </div>
  );
}
