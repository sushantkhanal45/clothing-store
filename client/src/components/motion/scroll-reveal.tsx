"use client";

import { type ElementType, type HTMLAttributes, type ReactNode, type RefObject, useRef } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * How content comes into view the first time it's scrolled to:
 * - `rise`: fades and rises into place;
 * - `stagger`: its children do that one after another (cards in a row);
 * - `unveil`: a picture block uncovers upwards while its first child eases out of a zoom.
 */
export type RevealVariant = "rise" | "stagger" | "unveil";

/** How far (px) content rises into place. */
const RISE = 36;

// One observer for every element waiting to be revealed.
const waiting = new Map<Element, () => void>();
let watcher: IntersectionObserver | undefined;

function onFirstSight(el: Element, show: () => void) {
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const showIt = waiting.get(entry.target);
        forget(entry.target);
        showIt?.();
      }
    },
    // A little way onto the screen, so the motion is seen.
    { rootMargin: "0px 0px -8% 0px" },
  );
  waiting.set(el, show);
  watcher.observe(el);
}

function forget(el: Element) {
  waiting.delete(el);
  watcher?.unobserve(el);
}

/** The entrance, paused. Building it applies the hidden starting state. */
function entrance(el: HTMLElement, variant: RevealVariant) {
  const timeline = gsap.timeline({ paused: true });
  if (variant === "unveil") {
    timeline.fromTo(el, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.15, ease: "power3.inOut", clearProps: "clipPath" });
    if (el.firstElementChild) {
      timeline.fromTo(el.firstElementChild, { scale: 1.18 }, { scale: 1, duration: 1.6, ease: "power2.out", clearProps: "transform" }, 0);
    }
    return timeline;
  }
  const shown = { autoAlpha: 1, y: 0, ease: "power3.out", clearProps: "opacity,visibility,transform" };
  if (variant === "stagger") timeline.fromTo(el.children, { autoAlpha: 0, y: RISE }, { ...shown, duration: 0.8, stagger: 0.07 });
  else timeline.fromTo(el, { autoAlpha: 0, y: RISE }, { ...shown, duration: 0.9 });
  return timeline;
}

/**
 * Scroll-to-reveal (GSAP) for an element a client component renders; server components use
 * `<Reveal>`. Give the element `data-reveal={variant}` too, so it's easy to find.
 *
 * Only content still below the screen is hidden first, so nothing visible flashes; before
 * scripts run, and for anyone who asked for reduced motion, everything simply shows. It runs
 * once React has hydrated the element: styles added any earlier wouldn't match the server's HTML.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, variant: RevealVariant = "rise") {
  useGSAP(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    // Already on screen (or scrolled past): leave it be.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    if (variant === "stagger" && el.children.length === 0) return;
    const show = entrance(el, variant);
    onFirstSight(el, () => show.play());
    return () => forget(el);
  });
}

type RevealProps = HTMLAttributes<HTMLElement> & {
  /** The element to render. */
  as?: "div" | "ul" | "ol";
  variant?: RevealVariant;
};

/** A block (or list) that comes into view as it's scrolled to. See useReveal. */
export function Reveal({ as = "div", variant = "rise", ...props }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref, variant);
  // One ref type for the three tags.
  const Element = as as ElementType;
  return <Element ref={ref} data-reveal={variant} {...props} />;
}

/**
 * A decorative layer, such as a section's background photo, that drifts by up to `amount`% of
 * its height as its section crosses the screen. Mouse and trackpad devices only, and never with
 * reduced motion. Make it taller than its section (e.g. -inset-y-[8%]) so no edge shows.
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
