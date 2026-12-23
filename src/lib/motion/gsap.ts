"use client";
// The one place GSAP is set up (house motion system, _coord/design/MOTION-SYSTEM.md; base: cosmo-hacks--redesign).
// GSAP and every plugin used here are free, including SplitText and CustomEase (GSAP "no charge" standard license).
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** "rise" = headline lines (slow out, long soft landing), "out" = UI entrances, "swipe" = the highlighter stroke. */
export const EASE = { rise: "wt-rise", out: "wt-out", swipe: "wt-swipe" } as const;

let ready = false;

export function setupGsap(): typeof gsap {
  if (ready || typeof window === "undefined") return gsap;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
  CustomEase.create(EASE.rise, "0.65,0,0.35,1");
  CustomEase.create(EASE.out, "0.23,1,0.32,1");
  CustomEase.create(EASE.swipe, "0.6,0.05,0.3,1");
  ready = true;
  return gsap;
}

/** True when the person asked for less motion: everything shows its final state at once. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The intro runs only when the head script marked the page and its safety timer hasn't fired yet. */
export function introAllowed(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("mw") && !prefersReducedMotion();
}

export function endIntroWait(): void {
  document.documentElement.classList.remove("mw");
}

/**
 * Counts the first number in an element's text up from 0 ("$372 more a year" → "$0 more…" → "$372 more…").
 * The server already printed the final text, so no-JS, screenshots and screen readers always get the real number.
 * It edits the existing text node's value (never replaces it), so React still owns the node; `restoreCount` puts the
 * real text back if the tween is killed early.
 */
export function countUpText(el: HTMLElement, opts: { duration?: number } = {}) {
  const g = setupGsap();
  const node = el.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const final = node.nodeValue ?? "";
  el.dataset.final = final;
  const m = final.match(/\d[\d,]*/);
  if (!m) return null;
  const to = Number(m[0].replace(/,/g, ""));
  const state = { v: 0 };
  const show = (v: number) => { node.nodeValue = final.replace(m[0], Math.round(v).toLocaleString("en-US")); };
  return g.fromTo(state, { v: 0 }, { v: to, duration: opts.duration ?? 1.0, ease: "power3.out", immediateRender: true,
    onStart: () => show(0), onUpdate: () => show(state.v), onComplete: () => { node.nodeValue = final; } });
}

export function restoreCount(): void {
  document.querySelectorAll<HTMLElement>("[data-count-text][data-final]").forEach((el) => {
    if (el.firstChild?.nodeType === Node.TEXT_NODE) el.firstChild.nodeValue = el.dataset.final ?? el.firstChild.nodeValue;
  });
}

/** Splits text into words for a scrubbed fill: only -webkit-text-fill-color changes, `color` stays full (axe-safe). */
export function splitFill(el: HTMLElement, splits: SplitText[], dim: string): HTMLElement[] {
  setupGsap();
  const split = SplitText.create(el, { type: "words", aria: "none" });
  splits.push(split);
  const words = split.words as HTMLElement[];
  gsap.set(words, { webkitTextFillColor: dim });
  return words;
}
