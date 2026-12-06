"use client";

import type Lenis from "lenis";
import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/use-reduced-motion";

let current: Lenis | null = null;

/**
 * Scrolls the page to a position or an element, through the smooth scroller when it's on
 * (a native smooth scroll would fight it). `center` puts the element in the middle of the screen.
 */
export function smoothScrollTo(target: number | HTMLElement, { center = false }: { center?: boolean } = {}) {
  if (current) {
    if (typeof target === "number") current.scrollTo(target);
    else current.scrollTo(target, { offset: center ? -(window.innerHeight - target.getBoundingClientRect().height) / 2 : 0 });
    return;
  }
  const behavior = prefersReducedMotion() ? "auto" : "smooth";
  if (typeof target === "number") window.scrollTo({ top: target, behavior });
  else target.scrollIntoView({ behavior, block: center ? "center" : "start" });
}

/**
 * Smooth, eased scrolling with a mouse wheel or trackpad (Lenis), run on GSAP's clock so
 * scroll-linked animations stay in step. Phones and tablets keep their own scrolling, and so
 * does anyone who has asked their device for reduced motion. Lenis and GSAP are loaded here,
 * once the device is known to use them: phones never download them for this.
 *
 * Popups lock the page by setting overflow: hidden on <html>; smooth scrolling pauses while
 * one is open, and anything inside a dialog (or marked data-lenis-prevent) scrolls normally.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReducedMotion()) return;

    let stop: (() => void) | undefined;
    let left = false;
    Promise.all([import("lenis"), import("@/lib/gsap")])
      .then(([{ default: Lenis }, { gsap, ScrollTrigger }]) => {
        if (left) return;
        const lenis = new Lenis({
          // Clicking a link mid-glide stops the glide, so the next page starts where it should.
          stopInertiaOnNavigate: true,
          prevent: (node) => node.matches("dialog, [role='dialog']"),
        });
        current = lenis;
        const stopSync = lenis.on("scroll", ScrollTrigger.update);
        const tick = (time: number) => lenis.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);

        const root = document.documentElement;
        const followLock = () => (root.style.overflow === "hidden" ? lenis.stop() : lenis.start());
        const lockWatcher = new MutationObserver(followLock);
        lockWatcher.observe(root, { attributes: true, attributeFilter: ["style"] });
        followLock();

        stop = () => {
          lockWatcher.disconnect();
          gsap.ticker.remove(tick);
          gsap.ticker.lagSmoothing(500, 33);
          stopSync();
          lenis.destroy();
          current = null;
        };
      })
      // Not loaded (a dropped connection): the page keeps the browser's own scrolling.
      .catch(() => {});

    return () => {
      left = true;
      stop?.();
    };
  }, []);

  return null;
}
