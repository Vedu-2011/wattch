"use client";
import { useEffect, useState } from "react";

/**
 * Phones only: while neither the first screen, the check box (targetId) nor the usage picker is on screen, a button at the
 * bottom brings you back to the box and puts the cursor in its plan field.
 */
export function StickyCta({ label = "Find my best plan", targetId = "picker" }: { label?: string; targetId?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const els = [document.getElementById("try"), document.getElementById(targetId), document.getElementById("picker")].filter((e): e is HTMLElement => Boolean(e));
    if (!els.length) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.isIntersecting);
      setShow(![...seen.values()].some(Boolean));
    }, { threshold: 0.05 });
    els.forEach((e) => { seen.set(e, true); io.observe(e); });
    return () => io.disconnect();
  }, [targetId]);
  if (!show) return null;
  function go() {
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = document.getElementById(targetId);
    target?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    setTimeout(() => target?.querySelector<HTMLInputElement>("input:not([disabled])")?.focus({ preventScroll: true }), smooth ? 400 : 0);
  }
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:hidden">
      <button type="button" onClick={go} className="w-full rounded-sm bg-marker py-3.5 text-lg font-bold text-ink shadow-[var(--shadow-label)]">
        {label}
      </button>
    </div>
  );
}
