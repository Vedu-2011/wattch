"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SplitText } from "gsap/SplitText";
import { endIntroWait, introAllowed, prefersReducedMotion, restoreCount, setupGsap } from "@/lib/motion/gsap";
import { heroIntro, homeScenes } from "@/lib/motion/home";

const LENIS_LERP = 0.11;
const LIGHT_FOLLOW_SECONDS = 0.9;

/**
 * Home-page motion: Lenis smooth scroll on the GSAP ticker, the load timeline (wide screens, first paint only) and the
 * scroll scenes. Reduced motion = nothing runs; the page is already in its final state (server-rendered).
 */
export function HomeMotion() {
  useEffect(() => {
    if (prefersReducedMotion()) { endIntroWait(); return; }
    const gsap = setupGsap();
    const lenis = new Lenis({ autoRaf: false, lerp: LENIS_LERP, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const splits: SplitText[] = [];
    const ctx = gsap.context(() => {
      if (introAllowed()) heroIntro();
    });
    // scenes measure the page; wait for fonts so pins start in the right place
    let mm: gsap.MatchMedia | null = null;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      mm = homeScenes(splits);
    });
    // a soft warm light follows the mouse (fine pointers only)
    const light = document.querySelector<HTMLElement>("[data-light]");
    let move: ((e: PointerEvent) => void) | null = null;
    if (light && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const x = gsap.quickTo(light, "x", { duration: LIGHT_FOLLOW_SECONDS, ease: "power3.out" });
      const y = gsap.quickTo(light, "y", { duration: LIGHT_FOLLOW_SECONDS, ease: "power3.out" });
      move = (e: PointerEvent) => { light.classList.add("is-on"); x(e.clientX); y(e.clientY); };
      window.addEventListener("pointermove", move, { passive: true });
    }
    return () => {
      cancelled = true;
      if (move) window.removeEventListener("pointermove", move);
      mm?.revert();
      ctx.revert();
      restoreCount();
      splits.forEach((s) => s.revert());
      ScrollTrigger.getAll().forEach((t) => t.kill());
      gsap.ticker.remove(tick);
      lenis.destroy();
      endIntroWait();
    };
  }, []);
  return <div className="hx-light" aria-hidden="true" data-light />;
}
