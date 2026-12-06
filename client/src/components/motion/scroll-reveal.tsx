"use client";

import { type ElementType, type HTMLAttributes, type RefObject, useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/use-reduced-motion";

/**
 * How content comes into view the first time it's scrolled to:
 * - `rise`: fades and rises into place;
 * - `stagger`: its children do that one after another (cards in a row);
 * - `unveil`: a picture block uncovers upwards while its first child eases out of a zoom.
 */
export type RevealVariant = "rise" | "stagger" | "unveil";

/** Time between one child and the next in a `stagger` (ms). */
const STAGGER_MS = 70;
/** How long each entrance takes (ms), as globals.css draws it ("Scroll reveal"). */
const DURATION_MS: Record<RevealVariant, number> = { rise: 900, stagger: 800, unveil: 1600 };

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
    // A little way onto the screen, so the motion is seen. Everything above the screen counts too:
    // content jumped past (the End key, a link to further down) shows instead of waiting hidden.
    { rootMargin: "1000000px 0px -8% 0px" },
  );
  waiting.set(el, show);
  watcher.observe(el);
}

function forget(el: Element) {
  waiting.delete(el);
  watcher?.unobserve(el);
}

/**
 * Scroll-to-reveal for an element a client component renders; server components use
 * `<Reveal>`. Give the element `data-reveal={variant}` too: globals.css animates it by that.
 *
 * Only content still below the screen is hidden first, so nothing visible flashes; before
 * scripts run, and for anyone who asked for reduced motion, everything simply shows. The
 * animation itself is CSS transitions, which browsers run off the main thread; this only
 * hides the element and says when to show it. It runs once React has hydrated the element:
 * an attribute added any earlier wouldn't match the server's HTML.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, variant: RevealVariant = "rise") {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    // Already on screen (or scrolled past): leave it be.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    const children = Array.from(el.children) as HTMLElement[];
    if (variant === "stagger" && children.length === 0) return;

    if (variant === "stagger") children.forEach((child, index) => child.style.setProperty("--reveal-delay", `${index * STAGGER_MS}ms`));
    el.dataset.revealState = "hidden";
    // Back to the element's own styles (hover effects and the like) once it's in place.
    const settle = () => {
      delete el.dataset.revealState;
      for (const child of children) child.style.removeProperty("--reveal-delay");
    };
    let timer = 0;
    onFirstSight(el, () => {
      el.dataset.revealState = "showing";
      const lastStart = variant === "stagger" ? (children.length - 1) * STAGGER_MS : 0;
      timer = window.setTimeout(settle, lastStart + DURATION_MS[variant]);
    });
    return () => {
      forget(el);
      window.clearTimeout(timer);
      settle();
    };
  }, [ref, variant]);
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
