"use client";

import { type ReactNode, useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/use-reduced-motion";

/**
 * A decorative layer, such as a section's background photo, that drifts by up to `amount`% of
 * its height as its section crosses the screen. Mouse and trackpad devices only, and never with
 * reduced motion. Make it taller than its section (e.g. -inset-y-[8%]) so no edge shows.
 *
 * It uses GSAP's ScrollTrigger: only the home page uses it, and that page loads GSAP for its
 * hero anyway (lib/gsap.ts).
 */
export function Parallax({ amount = 10, className, children }: { amount?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const el = ref.current;
    const section = el?.parentElement;
    if (!el || !section || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    gsap.fromTo(
      el,
      { yPercent: -amount / 2 },
      { yPercent: amount / 2, ease: "none", scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true } },
    );
    // Where the drift starts and ends depends on where the section sits, which moves as the
    // page above it loads.
    let timer = 0;
    const page = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 200);
    });
    page.observe(document.body);
    return () => {
      page.disconnect();
      window.clearTimeout(timer);
    };
  });
  return (
    <div ref={ref} aria-hidden="true" data-parallax={amount} className={className}>
      {children}
    </div>
  );
}
