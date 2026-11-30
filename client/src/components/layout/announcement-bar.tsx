"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const ROTATE_MS = 4500;

/** Slim rotating announcement strip. Pauses on hover/focus and when motion is reduced. */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (paused || reduceMotion || messages.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % messages.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion, messages.length]);

  if (messages.length === 0) return null;

  return (
    <div
      className="bg-inverse text-inverse-foreground"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page relative flex h-9 items-center justify-center overflow-hidden text-center text-[0.6875rem] sm:text-[0.75rem] font-medium tracking-[0.02em]">
        <span className="sr-only">Store announcements:</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={index}
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="truncate"
            aria-live="off"
          >
            {messages[index]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
