import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** True when the visitor asked their device for less motion (read once, for effects and event handlers). */
export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia(QUERY).matches;

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * True when the visitor has asked their device for less motion, and it follows changes while
 * the page is open. False during SSR and the hydration pass, so the server and the browser
 * render the same markup; components then update to the real setting.
 */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
