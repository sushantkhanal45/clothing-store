"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Announcement } from "@/features/store/models/store.model";

const ROTATE_MS = 4500;

/** Slim rotating announcement strip. Pauses on hover/focus and when motion is reduced. */
export function AnnouncementBar({ announcements }: { announcements: Announcement[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (paused || reduceMotion || announcements.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % announcements.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion, announcements.length]);

  if (announcements.length === 0) return null;
  const current = announcements[index % announcements.length]!;

  return (
    <div
      className="bg-inverse text-inverse-foreground"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page relative flex min-h-9 items-center justify-center overflow-hidden py-1 text-center text-[0.6875rem] font-medium tracking-[0.02em] sm:text-[0.75rem]">
        <span className="sr-only">Store announcements:</span>
        <AnimatePresence mode="wait" initial={false}>
          <m.p
            key={index}
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="line-clamp-2 leading-snug"
            aria-live="off"
          >
            {current.href ? (
              <Link href={current.href} className="hover:underline hover:underline-offset-4">
                {current.text}
              </Link>
            ) : (
              current.text
            )}
          </m.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
