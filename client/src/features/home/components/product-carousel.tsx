"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useReveal } from "@/components/motion/scroll-reveal";
import { cn } from "@/lib/cn";

/**
 * Horizontal product rail. Native scroll-snap on touch (cards peek to signal more);
 * arrow buttons on desktop. Server-rendered cards are passed in as children.
 */
export function ProductCarousel({ label, children }: { label: string; children: ReactNode }) {
  const scroller = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useReveal(scroller, "stagger");

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);

  const page = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "absolute top-[calc(50%-2.5rem)] z-20 hidden size-11 -translate-y-1/2 place-items-center border border-border bg-background text-foreground transition-opacity duration-200 hover:border-foreground disabled:pointer-events-none disabled:opacity-0 lg:grid";

  return (
    <div className="group/rail relative" role="region" aria-roledescription="carousel" aria-label={label}>
      <ul
        ref={scroller}
        data-reveal="stagger"
        onScroll={update}
        // The vertical (and desktop side) padding leaves room for the cards' glass shadow and hover lift,
        // which the scroller would otherwise clip; the matching negative margins keep the layout unchanged.
        className="scroll-row -mx-4 -mt-2 -mb-8 scroll-px-4 gap-3 px-4 pt-2 pb-8 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-5 lg:scroll-px-5 lg:gap-5 lg:px-5"
      >
        {Children.map(children, (child) => (
          <li className="w-[46%] shrink-0 sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)]">{child}</li>
        ))}
      </ul>
      <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label="Previous products" className={cn(arrow, "-left-5")}>
        <ChevronLeft className="size-5" strokeWidth={1.6} />
      </button>
      <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label="Next products" className={cn(arrow, "-right-5")}>
        <ChevronRight className="size-5" strokeWidth={1.6} />
      </button>
    </div>
  );
}
