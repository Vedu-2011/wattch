"use client";
// Home page motion: the load timeline and the four scroll scenes. Text is never faded with opacity: lines rise from
// behind a mask, words fill with -webkit-text-fill-color (their `color` stays full contrast, so axe always passes).
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SplitText } from "gsap/SplitText";
import { EASE, countUpText, endIntroWait, setupGsap, splitFill } from "./gsap";

const FILL = { dim: "rgb(251 245 230 / 0.2)", lit: "rgb(251 245 230 / 1)" } as const; // cream words on the ink band
const PIN_SCREENS = 2.4; // scroll length of the pinned 3-step scene, in screen heights
const STEP_SWAP_SECONDS = 0.45;
const WIDE = "(min-width: 1024px)";

/** The load timeline: both headline lines rise, the number counts up, the highlighter draws under it, then the sub
 *  line comes in. The Check-my-plan box is NOT part of it: it is there and usable from the first paint, so the
 *  answer never waits for an animation (job 020). Ends the CSS hold (html.mw) when done. */
export function heroIntro(): gsap.core.Timeline {
  const gsap = setupGsap();
  const lines = gsap.utils.toArray<HTMLElement>("[data-hero] [data-intro=line]");
  const num = document.querySelector<HTMLElement>("[data-hero] [data-count-text]");
  const sub = document.querySelector<HTMLElement>("[data-hero] [data-intro=sub]");
  const glow = document.querySelector<HTMLElement>("[data-hero] [data-glow]");
  const tl = gsap.timeline({ onComplete: endIntroWait });
  // each piece shows the moment its own move starts, so nothing overlaps while it travels
  if (glow) tl.fromTo(glow, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 1.6, ease: EASE.out }, 0);
  tl.set(lines, { visibility: "visible" }, 0.05);
  // lines rise out of a mask (clip-path), never faded
  tl.fromTo(lines, { yPercent: 70, clipPath: "inset(-10% -6% 100% -6%)" },
    { yPercent: 0, clipPath: "inset(-10% -6% -30% -6%)", duration: 0.85, ease: EASE.rise, stagger: 0.12, clearProps: "clipPath,transform" }, 0.05);
  if (num) {
    const count = countUpText(num, { duration: 1.0 });
    if (count) tl.add(count, 0.2);
    tl.fromTo(num, { "--mark": 0 }, { "--mark": 1, duration: 0.6, ease: EASE.swipe }, 0.75);
  }
  if (sub) tl.set(sub, { visibility: "visible" }, 0.8).fromTo(sub, { y: 18, clipPath: "inset(0 0 100% 0)" },
    { y: 0, clipPath: "inset(0 0 -20% 0)", duration: 0.6, ease: EASE.out, clearProps: "clipPath,transform" }, 0.8);
  return tl;
}

/** (a) The AI-vs-code statement fills word by word as it crosses the screen. */
export function scrubStatement(splits: SplitText[]): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-scrub]").forEach((el) => {
    const words = splitFill(el, splits, FILL.dim);
    gsap.to(words, { webkitTextFillColor: FILL.lit, stagger: 0.08, ease: "none",
      scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 55%", scrub: 0.5 } });
  });
}

/** (b) Wide screens: the 3-step scene pins; the panel on the right swaps as each step lights up. Returns a cleanup. */
export function stepsScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const steps = gsap.utils.toArray<HTMLElement>("[data-step]", sec);
  const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", sec);
  if (panels.length < 3) return () => {};
  sec.classList.add("is-pinned");
  let active = -1;
  const setActive = (i: number) => {
    if (i === active) return;
    active = i;
    steps.forEach((s, k) => s.classList.toggle("is-on", k === i));
    const title = steps[i]?.querySelector<HTMLElement>(".hx-step-title");
    if (title) gsap.fromTo(title, { yPercent: 30, filter: "blur(6px)" },
      { yPercent: 0, filter: "blur(0px)", duration: STEP_SWAP_SECONDS, ease: EASE.out, overwrite: true, clearProps: "filter,transform" });
  };
  setActive(0);
  // each new panel sits on top and is wiped in from the bottom edge; the old one sinks back a little underneath
  const HIDDEN = "inset(100% -10% -10% -10%)";
  const SHOWN = "inset(-10% -10% -10% -10%)";
  panels.forEach((p, k) => gsap.set(p, { zIndex: k + 1 }));
  gsap.set(panels.slice(1), { clipPath: HIDDEN });
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: sec, start: "top top", end: `+=${PIN_SCREENS * 100}%`, pin: true, scrub: 0.6,
      onUpdate: () => { const t = tl.time(); setActive(t < 0.9 ? 0 : t < 1.9 ? 1 : 2); },
    },
  });
  tl.to(panels[0], { y: -40, scale: 0.94, duration: 0.6, ease: "power2.inOut" }, 0.6)
    .to(panels[1], { clipPath: SHOWN, duration: 0.6, ease: "power2.inOut" }, 0.6)
    .to(panels[1], { y: -40, scale: 0.94, duration: 0.6, ease: "power2.inOut" }, 1.6)
    .to(panels[2], { clipPath: SHOWN, duration: 0.6, ease: "power2.inOut" }, 1.6)
    .to({}, { duration: 0.4 }, 2.2);
  const restorePrice = priceReveal(tl, sec);
  return () => {
    restorePrice();
    sec.classList.remove("is-pinned");
    gsap.set(panels, { clearProps: "clipPath,transform,zIndex" });
    steps.forEach((s) => s.classList.remove("is-on"));
  };
}

/** Panel 3: as it wipes in, the sticker gets struck through and the price climbs from the sticker to the real
 *  number, scrubbed with the scroll. Returns a function that puts the final text back. */
function priceReveal(tl: gsap.core.Timeline, sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const price = sec.querySelector<HTMLElement>("[data-price-to]");
  const strike = sec.querySelector<HTMLElement>("[data-price-strike]");
  const priceNode = price?.firstChild;
  if (!price || !priceNode || priceNode.nodeType !== Node.TEXT_NODE) return () => {};
  const from = Number(price.dataset.priceFrom);
  const to = Number(price.dataset.priceTo);
  // the final text is rebuilt from the data, never copied from the page (a re-render may have changed it meanwhile)
  const finalPrice = to.toFixed(1);
  const state = { t: 0 };
  const draw = () => { priceNode.nodeValue = (from + (to - from) * state.t).toFixed(1); };
  // starts only once the panel has fully wiped in (2.2), so no half-shown frame; the dollar line stays fixed
  if (strike) tl.fromTo(strike, { "--strike": "0%" }, { "--strike": "100%", duration: 0.2, ease: "power2.out" }, 2.2);
  tl.fromTo(state, { t: 0 }, { t: 1, duration: 0.45, ease: "power2.out", onUpdate: draw }, 2.3);
  return () => {
    priceNode.nodeValue = finalPrice;
    if (strike) gsap.set(strike, { clearProps: "--strike" });
  };
}

/** (c) The records: the fine-print tiles rise in a quick stagger when the row reaches the screen. */
export function recordsRise(): void {
  const gsap = setupGsap();
  const tiles = gsap.utils.toArray<HTMLElement>("[data-reel]");
  if (!tiles.length) return;
  gsap.from(tiles, { y: 80, rotate: 2, duration: 0.8, ease: EASE.out, stagger: 0.06, clearProps: "transform",
    scrollTrigger: { trigger: tiles[0], start: "top 90%", once: true } });
}

/** (d) The giant pale word behind the closing screen drifts sideways at its own speed. */
export function backgroundWord(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-bgword]").forEach((el) => {
    const sec = el.closest("section") ?? el;
    gsap.fromTo(el, { xPercent: 8 }, { xPercent: -14, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: 0.6 } });
  });
}

/** Each scene after the hero rises like a sheet: its rounded top flattens as it reaches the top. */
export function sheetTops(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-sheet]").forEach((el) => {
    gsap.fromTo(el, { borderRadius: "48px 48px 0px 0px" },
      { borderRadius: "0px 0px 0px 0px", ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "top 15%", scrub: 0.4 } });
  });
}

/** Builds every scroll scene. Wide-only scenes live in a matchMedia, so a resize across 1024 px swaps them cleanly. */
export function homeScenes(splits: SplitText[]): gsap.MatchMedia {
  const gsap = setupGsap();
  scrubStatement(splits);
  recordsRise();
  backgroundWord();
  sheetTops();
  const mm = gsap.matchMedia();
  mm.add(WIDE, () => {
    const sec = document.querySelector<HTMLElement>("[data-steps]");
    return sec ? stepsScene(sec) : undefined;
  });
  ScrollTrigger.refresh();
  return mm;
}
