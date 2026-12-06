"use client";

import { LazyMotion } from "motion/react";
import type { ReactNode } from "react";

const loadFeatures = () => import("./motion-features").then((module) => module.default);

/**
 * The shop's animated parts (header, search, wishlist hearts) use motion's light `m` components
 * (import * as m from "motion/react-m"); their animation code, over 100 KB, loads from here once
 * the page is up instead of with every page's first scripts. Until it arrives they show their
 * resting state. `strict`: in development, a full `motion` component in here throws, as it
 * would bring all that code back onto every page.
 */
export function MotionFeatures({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
