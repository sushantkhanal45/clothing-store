"use client";

import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import type { ProductImage } from "@/features/catalog/models/product.model";
import { gsap, useGSAP } from "@/lib/gsap";
import { formatNPR } from "@/lib/money";

export type OfferSlide = {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  /** "women", "men"… (for the department chips). */
  department: string;
  image?: ProductImage;
  sellingPrice: number;
  originalPrice?: number;
  discount: number;
};

/** Seconds each product takes to pass by; the loop's speed scales with the number of products. */
const SECONDS_PER_PRODUCT = 4.5;
/** Movement beyond this many pixels is a swipe, not a tap. */
const DRAG_THRESHOLD = 6;
/** After a swipe, gliding resumes after this long. */
const RESUME_AFTER_MS = 1500;

/**
 * Product images gliding continuously from right to left in an endless loop. The list
 * is rendered as many times as it takes to fill the screen (at least twice); when the
 * strip has moved by one copy it jumps back seamlessly.
 *
 * - Swipe or drag it either way (vertical swipes still scroll the page). A swipe never
 *   counts as a tap, so it doesn't open a product by accident.
 * - Pauses while hovered (mouse) or focused, and for a moment after a swipe.
 * - With reduced motion it doesn't move by itself but can still be swiped.
 * - `animateIn` (after a department chip is picked): the strip slides in from the right.
 */
export function OfferTrack({ slides, label, animateIn = false }: { slides: OfferSlide[]; label: string; animateIn?: boolean }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const glideRef = useRef<HTMLDivElement>(null);
  const firstCopyRef = useRef<HTMLUListElement>(null);
  const reduceMotion = useReducedMotion();
  const looping = slides.length > 1;
  // Copies of the list in the strip: enough that it never shows a gap, even with only two or three deals.
  const [copies, setCopies] = useState(2);

  // Animation state lives in refs: it changes every frame and shouldn't re-render React.
  const offset = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);
  const resumeAt = useRef(0);
  const drag = useRef<{ pointerId: number; startX: number; startY: number; startOffset: number; moved: boolean; horizontal?: boolean } | null>(null);
  const suppressClick = useRef(false);

  // One copy's width (the loop length), measured and re-measured on resize (the observer also reports once at the start).
  const copyWidth = useRef(0);
  useEffect(() => {
    const first = firstCopyRef.current;
    const viewport = viewportRef.current;
    if (!first || !viewport || !looping) return;
    const observer = new ResizeObserver(() => {
      copyWidth.current = first.offsetWidth;
      if (copyWidth.current > 0) setCopies(Math.max(2, Math.ceil(viewport.clientWidth / copyWidth.current) + 1));
    });
    observer.observe(first);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [looping]);

  // A new choice of deals slides in from the right.
  useGSAP(
    () => {
      if (!animateIn || reduceMotion || !trackRef.current) return;
      gsap.from(trackRef.current, { autoAlpha: 0, x: 72, duration: 0.7, ease: "power3.out", clearProps: "all" });
    },
    { scope: viewportRef },
  );

  const apply = () => {
    const width = copyWidth.current;
    if (width > 0) {
      // Keep the offset within one copy so the loop never runs out.
      while (offset.current <= -width) offset.current += width;
      while (offset.current > 0) offset.current -= width;
    }
    if (glideRef.current) glideRef.current.style.transform = `translate3d(${offset.current}px, 0, 0)`;
  };

  // Gliding loop.
  useEffect(() => {
    if (!looping) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      const idle = !drag.current && !hovered.current && !focused.current && now >= resumeAt.current;
      if (!reduceMotion && idle && copyWidth.current > 0) {
        offset.current -= (copyWidth.current / (slides.length * SECONDS_PER_PRODUCT)) * dt;
        apply();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [looping, reduceMotion, slides.length]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!looping || (event.pointerType === "mouse" && event.button !== 0)) return;
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startOffset: offset.current, moved: false };
    suppressClick.current = false;
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    const dx = event.clientX - d.startX;
    const dy = event.clientY - d.startY;
    if (d.horizontal === undefined) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      // First clear movement decides: sideways = swipe the strip, up/down = let the page scroll.
      d.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!d.horizontal) {
        drag.current = null;
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    d.moved = true;
    offset.current = d.startOffset + dx;
    apply();
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    if (d.moved) {
      suppressClick.current = true;
      resumeAt.current = performance.now() + RESUME_AFTER_MS;
    }
    drag.current = null;
  };

  const renderSlides = (copy: number) =>
    slides.map((slide) => (
      <li key={slide.id} className="w-[62vw] shrink-0 pr-5 sm:w-[38vw] sm:pr-8 md:w-[28vw] lg:w-[19rem] lg:pr-10">
        <Link href={ROUTES.product(slide.slug)} tabIndex={copy > 0 ? -1 : undefined} draggable={false} className="group block">
          <div className="relative aspect-[4/5] overflow-hidden [&_img]:pointer-events-none">
            {slide.image && (
              <ProductMedia
                image={slide.image}
                sizes="(min-width: 1024px) 19rem, (min-width: 768px) 28vw, (min-width: 640px) 38vw, 62vw"
                className="transition-transform duration-700 group-hover:scale-105"
              />
            )}
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-3">
            <h3 className="truncate text-[0.8125rem] font-semibold tracking-[0.12em] uppercase">{slide.name}</h3>
            <p className="shrink-0 text-sm font-semibold tabular">{formatNPR(slide.sellingPrice)}</p>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-white/40 pt-2 text-sm text-white/75">
            <span className="truncate">{slide.categoryName}</span>
            {slide.originalPrice && slide.discount > 0 && (
              <span className="shrink-0 text-xs tabular">
                <span className="line-through">{formatNPR(slide.originalPrice)}</span>
                <span className="ml-1.5 font-semibold text-[#ffb38a]">−{slide.discount}%</span>
              </span>
            )}
          </div>
        </Link>
      </li>
    ));

  return (
    <div
      ref={viewportRef}
      className={cn("mt-8 cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing lg:mt-10", !looping && "flex justify-center")}
      onPointerEnter={(event) => event.pointerType === "mouse" && (hovered.current = true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && (hovered.current = false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        // The pointer moved: this was a swipe, not a tap.
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }}
      // Keyboard focus pauses it; a mouse press on a product (to drag) shouldn't leave it paused.
      onFocus={(event) => (focused.current = event.target.matches(":focus-visible"))}
      onBlur={() => (focused.current = false)}
    >
      {/* Two layers: the outer one slides in after a chip is picked, the inner one glides. */}
      <div ref={trackRef}>
        <div ref={glideRef} className="flex w-max pb-2 will-change-transform">
          <ul ref={firstCopyRef} aria-label={label} className="flex">
            {renderSlides(0)}
          </ul>
          {/* Repeats for the endless loop: hidden from screen readers and skipped by Tab. */}
          {looping &&
            Array.from({ length: copies - 1 }, (_, index) => (
              <ul key={index} aria-hidden="true" className="flex">
                {renderSlides(index + 1)}
              </ul>
            ))}
        </div>
      </div>
    </div>
  );
}
