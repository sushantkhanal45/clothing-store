"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Children, useCallback, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { gsap, useGSAP } from "@/lib/gsap";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

type SlideInfo = {
  /** Read out on the slide's button ("Slide 2: Dressed for every ceremony"). */
  name: string;
  /** The slide's visual is dark, so controls drawn over it (phones) are white. */
  lightControls: boolean;
};

/** Why the slideshow is waiting for now (it carries on once none apply). */
type Hold = "hover" | "focus" | "offscreen" | "hidden";

/** A sideways swipe at least this long (px) changes the slide. */
const SWIPE_DISTANCE = 48;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The hero's slides, one at a time (each slide is server-rendered and passed in as a child).
 * Every `interval` seconds the next slide wipes in, its picture settling and its copy coming
 * in line by line (GSAP). The bars show the time left and pick a slide; desktop also has
 * previous/next buttons, and touch screens can swipe.
 *
 * It waits while the mouse is over it, while it has keyboard focus, while it's scrolled out of
 * view or the tab is hidden, and after the shopper presses pause. With reduced motion it never
 * moves by itself and slides change without animation.
 */
export function HeroCarousel({
  id,
  heading,
  interval,
  slides,
  children,
}: {
  id: string;
  heading: string;
  interval: number;
  slides: SlideInfo[];
  children: ReactNode;
}) {
  const items = Children.toArray(children);
  const count = items.length;
  const rootRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const still = usePrefersReducedMotion();

  // Animation state lives in refs: timers and gestures shouldn't re-render React.
  const activeRef = useRef(0);
  const pausedRef = useRef(false);
  const holds = useRef(new Set<Hold>());
  const clock = useRef<gsap.core.Tween | null>(null);
  const change = useRef<gsap.core.Timeline | null>(null);
  const swipe = useRef<{ pointerId: number; x: number; y: number; sideways?: boolean } | null>(null);
  const swiped = useRef(false);

  /** Runs or stops the countdown to the next slide. */
  const syncClock = useCallback(() => {
    const tween = clock.current;
    if (!tween) return;
    if (pausedRef.current || holds.current.size > 0) tween.pause();
    else tween.resume();
  }, []);

  const hold = useCallback(
    (reason: Hold, on: boolean) => {
      if (on) holds.current.add(reason);
      else holds.current.delete(reason);
      syncClock();
    },
    [syncClock],
  );

  function go(target: number, direction: 1 | -1) {
    const root = rootRef.current;
    if (!root || count < 2) return;
    const next = ((target % count) + count) % count;
    const current = activeRef.current;
    if (next === current) return;
    const slideEls = root.querySelectorAll<HTMLElement>("[data-hero-slide]");
    const from = slideEls[current];
    const to = slideEls[next];
    if (!from || !to) return;
    // A change still running finishes at once, so quick clicks never leave two slides half-shown.
    change.current?.progress(1).kill();
    change.current = changeSlide(from, to, direction, still);
    activeRef.current = next;
    setActive(next);
  }

  const advance = useEffectEvent(() => go(activeRef.current + 1, 1));
  const onSeen = useEffectEvent((visible: boolean) => hold("offscreen", !visible));
  const onTabVisibility = useEffectEvent(() => hold("hidden", document.hidden));

  // The countdown for the slide on show, drawn as its bar filling up.
  useEffect(() => {
    if (count < 2) return;
    const bar = rootRef.current?.querySelectorAll<HTMLElement>("[data-hero-progress]")[active];
    if (!bar) return;
    if (still) {
      gsap.set(bar, { scaleX: 1 });
      return () => void gsap.set(bar, { scaleX: 0 });
    }
    const tween = gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: interval, ease: "none", onComplete: () => advance() });
    clock.current = tween;
    syncClock();
    return () => {
      tween.kill();
      if (clock.current === tween) clock.current = null;
      gsap.set(bar, { scaleX: 0 });
    };
  }, [active, still, count, interval, syncClock]);

  useEffect(() => {
    pausedRef.current = paused;
    syncClock();
  }, [paused, syncClock]);

  // Wait while scrolled out of view or while the tab is in the background.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || count < 2) return;
    const observer = new IntersectionObserver(([entry]) => onSeen(Boolean(entry?.isIntersecting)), { threshold: 0.3 });
    observer.observe(root);
    const onVisibility = () => onTabVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [count]);

  useEffect(() => () => void change.current?.kill(), []);

  // The first picture settles in once on load (the copy is already there, so nothing flashes).
  useGSAP(
    () => {
      if (still) return;
      const media = rootRef.current?.querySelector("[data-hero-slide] [data-hero-media]");
      if (media) gsap.fromTo(media, { scale: 1.08 }, { scale: 1, duration: 1.8, ease: "power2.out" });
    },
    { scope: rootRef },
  );

  // Touch: a clear sideways swipe changes slide; up/down still scrolls the page.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" || count < 2) return;
    swipe.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    swiped.current = false;
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.pointerId !== event.pointerId || s.sideways !== undefined) return;
    const dx = event.clientX - s.x;
    const dy = event.clientY - s.y;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    s.sideways = Math.abs(dx) > Math.abs(dy);
    if (!s.sideways) swipe.current = null;
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.pointerId !== event.pointerId || !s.sideways) return;
    const dx = event.clientX - s.x;
    if (Math.abs(dx) < SWIPE_DISTANCE) return;
    swiped.current = true;
    go(activeRef.current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  };

  const onControlsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    go(activeRef.current + direction, direction);
  };

  const autoplay = count > 1 && !still && !paused;
  const lightControls = slides[active]?.lightControls ?? false;

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-labelledby={`${id}-title`}
      className="lg:container-page lg:pt-5"
      onPointerEnter={(event) => event.pointerType === "mouse" && hold("hover", true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && hold("hover", false)}
      // Keyboard focus waits; a mouse click on a control doesn't.
      onFocus={(event) => hold("focus", event.target.matches(":focus-visible"))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hold("focus", false);
      }}
    >
      <h1 id={`${id}-title`} className="sr-only">
        {heading}
      </h1>
      <div className="relative overflow-hidden bg-surface">
        <div
          className="grid touch-pan-y"
          aria-live={autoplay ? "off" : "polite"}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
          onClickCapture={(event) => {
            if (!swiped.current) return;
            // That was a swipe, not a tap on a link.
            event.preventDefault();
            event.stopPropagation();
            swiped.current = false;
          }}
        >
          {items.map((item, index) => (
            <div
              key={index}
              data-hero-slide
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${count}`}
              aria-hidden={index === active ? undefined : true}
              inert={index !== active}
              // Stacked in one grid cell, each filling it. Before the script runs only the first shows; after that GSAP shows and hides them.
              className={cn("grid [grid-area:1/1]", index > 0 && "invisible opacity-0")}
            >
              {item}
            </div>
          ))}
        </div>

        {count > 1 && (
          <div
            onKeyDown={onControlsKeyDown}
            className={cn(
              // Phones and tablets: across the top of the picture. Desktop: along the bottom of the copy panel.
              "absolute inset-x-0 top-0 z-30 flex items-center gap-2 px-4 pt-3 pb-8 sm:px-8 sm:pt-4",
              lightControls ? "max-lg:bg-gradient-to-b max-lg:from-black/35 max-lg:to-transparent max-lg:text-white" : "max-lg:text-foreground",
              "lg:inset-x-auto lg:top-auto lg:right-0 lg:bottom-0 lg:w-5/12 lg:gap-3 lg:px-12 lg:pt-0 lg:pb-6 lg:text-foreground 2xl:px-16",
            )}
          >
            <span aria-hidden="true" className="tabular hidden shrink-0 text-xs font-semibold lg:block">
              {pad(active + 1)}
              <span className="text-muted-foreground"> / {pad(count)}</span>
            </span>
            <ol className="flex flex-1 items-center gap-1.5">
              {slides.map((slide, index) => (
                <li key={index} className="flex-1">
                  <button
                    type="button"
                    onClick={() => go(index, index > activeRef.current ? 1 : -1)}
                    aria-label={`Slide ${index + 1}: ${slide.name}`}
                    aria-current={index === active ? "true" : undefined}
                    className="group block h-6 w-full"
                  >
                    <span className="relative block h-[3px] overflow-hidden rounded-full bg-current/25 transition-colors group-hover:bg-current/45">
                      <span data-hero-progress className="absolute inset-0 origin-left scale-x-0 rounded-full bg-current" />
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {!still && (
              <button
                type="button"
                onClick={() => setPaused((current) => !current)}
                aria-label={paused ? "Play slideshow" : "Pause slideshow"}
                className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-current/10"
              >
                {paused ? <Play aria-hidden="true" className="size-3.5 fill-current" /> : <Pause aria-hidden="true" className="size-3.5 fill-current" />}
              </button>
            )}
            <div className="hidden items-center gap-1.5 lg:flex">
              <button
                type="button"
                onClick={() => go(activeRef.current - 1, -1)}
                aria-label="Previous slide"
                className="grid size-9 place-items-center rounded-full border border-border-strong transition-colors hover:border-foreground hover:bg-background"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => go(activeRef.current + 1, 1)}
                aria-label="Next slide"
                className="grid size-9 place-items-center rounded-full border border-border-strong transition-colors hover:border-foreground hover:bg-background"
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * The incoming slide wipes in from the side it comes from while the outgoing copy lifts away;
 * the new picture settles from slightly zoomed in and its copy comes in line by line.
 */
function changeSlide(from: HTMLElement, to: HTMLElement, direction: 1 | -1, instant: boolean): gsap.core.Timeline | null {
  const fromCopy = from.querySelectorAll("[data-hero-copy] > *");
  if (instant) {
    gsap.set(from, { autoAlpha: 0, zIndex: 0 });
    gsap.set(to, { autoAlpha: 1, zIndex: 1 });
    return null;
  }

  gsap.set(from, { zIndex: 1 });
  gsap.set(to, { zIndex: 2, autoAlpha: 1 });
  const timeline = gsap.timeline({
    onComplete: () => {
      gsap.set(from, { autoAlpha: 0, zIndex: 0 });
      gsap.set(fromCopy, { clearProps: "opacity,visibility,transform" });
      gsap.set(to, { clearProps: "clipPath" });
    },
  });
  timeline
    .fromTo(
      to,
      { clipPath: direction > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.05, ease: "power3.inOut" },
      0,
    )
    .to(fromCopy, { autoAlpha: 0, y: -14, duration: 0.35, stagger: 0.04, ease: "power2.in" }, 0)
    .fromTo(to.querySelector("[data-hero-media]"), { scale: 1.12 }, { scale: 1, duration: 1.6, ease: "power2.out" }, 0)
    .fromTo(to.querySelectorAll("[data-hero-copy] > *"), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.75, stagger: 0.08, ease: "power3.out" }, 0.42);

  const cards = to.querySelectorAll("[data-hero-card]");
  if (cards.length > 0) {
    timeline.fromTo(
      cards,
      { autoAlpha: 0, y: 60, rotate: (index: number) => [-5, 4, -3][index % 3] ?? 0 },
      { autoAlpha: 1, y: 0, rotate: 0, duration: 0.95, stagger: 0.1, ease: "power3.out" },
      0.3,
    );
  }
  return timeline;
}
