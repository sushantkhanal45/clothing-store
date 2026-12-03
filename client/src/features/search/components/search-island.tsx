"use client";

import { ArrowRight, ArrowUpRight, Search, TrendingUp, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, type Transition, type Variants } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "@/lib/use-hydrated";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { ProductMedia } from "@/features/catalog/components/product-media";
import type { NavLink } from "@/features/store/models/store.model";
import { cn } from "@/lib/cn";
import { discountPercent, formatNPR } from "@/lib/money";
import { useSuggestions } from "../hooks/use-suggestions";
import type { SearchItem } from "../models/search.model";
import { ROUTES } from "@/constants/routes";

type SearchIslandProps = {
  /** "Trending now", shown before the shopper types. Suggestions for what they type come from the server. */
  trending: SearchItem[];
  popularSearches: string[];
  categories: NavLink[];
  /**
   * "desktop": a pill at the right of the header (before wishlist and cart) that opens into a
   * panel over the right of the page, and owns the "/" and Ctrl/⌘K shortcuts.
   * "mobile": a small pill that opens a panel across the top of the screen.
   */
  variant: "desktop" | "mobile";
};

const ISLAND_SPRING: Transition = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 };

/** Where the desktop panel sits: its top lines up with the pill, its right edge with the header's icons. */
type PanelAnchor = { top: number; right: number };

/** Once the pill has opened, the panel's sections fade up one after another. */
const SECTIONS: Variants = { hidden: {}, shown: { transition: { delayChildren: 0.12, staggerChildren: 0.06 } } };
const SECTION: Variants = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
};

/** How long each popular search shows in the desktop pill. */
const HINT_SECONDS = 2.6;

/**
 * Search as a "dynamic island": a light, frosted-glass pill that morphs into a floating
 * glass search panel. Suggestions come from the shop's server as the shopper types
 * (useSuggestions); pressing Enter goes to the full search page.
 */
export function SearchIsland({ trending, popularSearches, categories, variant }: SearchIslandProps) {
  const desktop = variant === "desktop";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [anchor, setAnchor] = useState<PanelAnchor | null>(null);
  const router = useRouter();
  const reduceMotion = usePrefersReducedMotion();
  const slotRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const layoutId = `search-island-${variant}`;
  const resultsId = useId();
  const hydrated = useHydrated();

  const suggestions = useSuggestions(query);
  const results = suggestions.items;
  const transition = reduceMotion ? { duration: 0 } : ISLAND_SPRING;

  /** Lines the desktop panel up with the pill (the header may sit below the announcement bar or at the very top). */
  const measure = useCallback(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const pill = slot.getBoundingClientRect();
    const group = slot.closest("[data-search-anchor]")?.getBoundingClientRect() ?? pill;
    setAnchor({ top: Math.round(pill.top), right: Math.max(8, Math.round(document.documentElement.clientWidth - group.right)) });
  }, []);

  const openSearch = useCallback(() => {
    if (desktop) measure();
    setOpen(true);
  }, [desktop, measure]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // Keyboard shortcuts (desktop only): "/" or Ctrl/⌘+K.
  useEffect(() => {
    if (!desktop) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey))) {
        if (!window.matchMedia("(min-width: 64rem)").matches) return;
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desktop, openSearch]);

  // While open: lock page scroll and focus the input.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      root.style.overflow = previous;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  // Desktop: keep the panel lined up on resize; close it if the window narrows to the mobile layout.
  useEffect(() => {
    if (!open || !desktop) return;
    const onResize = () => (window.matchMedia("(min-width: 64rem)").matches ? measure() : close());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, desktop, measure, close]);

  const submit = (value: string) => {
    const q = value.trim();
    if (!q) return;
    setOpen(false);
    setQuery("");
    router.push(ROUTES.searchFor(q));
  };

  // Escape closes; Tab stays inside the panel; arrow keys move through results.
  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    const focusables = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>("input, button, a[href]") ?? [],
    );
    if (event.key === "Tab" && focusables.length > 0) {
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const links = Array.from(panelRef.current?.querySelectorAll<HTMLElement>("[data-island-option]") ?? []);
      if (links.length === 0) return;
      event.preventDefault();
      const index = links.indexOf(document.activeElement as HTMLElement);
      const next =
        event.key === "ArrowDown" ? (index + 1) % links.length : index <= 0 ? links.length - 1 : index - 1;
      links[next]?.focus();
    }
  };

  const hasQuery = query.trim().length > 0;
  // Desktop: the panel opens from the pill, over the right of the page. Mobile: across the top.
  const panelStyle: CSSProperties =
    desktop && anchor
      ? {
          borderRadius: 26,
          top: anchor.top,
          right: anchor.right,
          width: `min(44rem, calc(100vw - ${anchor.right}px - 2rem))`,
          maxHeight: `calc(100dvh - ${anchor.top}px - 1rem)`,
        }
      : { borderRadius: 28 };

  return (
    <LayoutGroup id={layoutId}>
      {/* Placeholder keeps the header from shifting while the pill is "lifted" into the panel. */}
      <div ref={slotRef} className={cn("relative", desktop ? "h-11 w-[15.5rem] xl:w-[18.5rem]" : "h-9 w-[6.5rem] max-[359px]:w-9")}>
        {!open && (
          <motion.button
            ref={triggerRef}
            type="button"
            layoutId={layoutId}
            transition={transition}
            onClick={openSearch}
            aria-haspopup="dialog"
            aria-label="Search products"
            style={{ borderRadius: 999 }}
            className={cn(
              "absolute inset-0 flex items-center gap-2.5 bg-white/70 text-foreground ring-1 ring-black/25 backdrop-blur-xl backdrop-saturate-150 shadow-[0_6px_22px_-10px_rgba(25,25,25,0.28)] transition-[box-shadow,background-color] hover:bg-white/90 hover:ring-black/40 hover:shadow-[0_8px_26px_-10px_rgba(25,25,25,0.34)]",
              desktop ? "pr-2 pl-4" : "px-3.5 max-[359px]:px-0 max-[359px]:justify-center",
            )}
          >
            <motion.span layout="position" className={cn("flex min-w-0 flex-1 items-center", desktop ? "gap-2.5" : "gap-2 max-[359px]:flex-none")}>
              <Search aria-hidden="true" className={cn("shrink-0", desktop ? "size-4" : "size-[1.05rem]")} strokeWidth={2} />
              {desktop ? (
                <SearchHint terms={popularSearches} still={reduceMotion} />
              ) : (
                <span className="truncate text-left text-[0.8125rem] font-semibold max-[359px]:hidden">Search</span>
              )}
              {desktop && <Kbd className="ml-auto">/</Kbd>}
            </motion.span>
          </motion.button>
        )}
      </div>

      {/* Portalled to <body>: the header's backdrop-filter would otherwise trap position:fixed. */}
      {hydrated &&
        createPortal(
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              onClick={close}
              className={cn(
                "fixed inset-0 z-50 backdrop-blur-[6px]",
                // Desktop: darker toward the panel on the right.
                desktop ? "bg-[linear-gradient(to_left,rgb(25_25_25/0.3),rgb(25_25_25/0.1))]" : "bg-[rgb(25_25_25/0.16)]",
              )}
            />
            <motion.div
              key="panel"
              ref={panelRef}
              layoutId={layoutId}
              transition={transition}
              role="dialog"
              aria-modal="true"
              aria-label="Search products"
              onKeyDown={onPanelKeyDown}
              style={panelStyle}
              className={cn(
                "fixed z-50 flex flex-col overflow-hidden bg-white/[0.86] text-foreground ring-1 ring-black/[0.06] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_30px_80px_-24px_rgba(25,25,25,0.35)]",
                !desktop && "inset-x-2 top-[max(0.5rem,env(safe-area-inset-top))] max-h-[calc(100dvh-1rem)]",
              )}
            >
              <motion.div
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: reduceMotion ? 0 : 0.14, duration: 0.2 } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                className="flex min-h-0 flex-1 flex-col"
              >
                {/* Input row */}
                <form
                  role="search"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submit(query);
                  }}
                  className={cn("flex items-center gap-3 border-b border-black/[0.07] py-2 pr-2", desktop ? "pl-4" : "pl-5")}
                >
                  <Search aria-hidden="true" className="size-5 shrink-0 text-accent" strokeWidth={2} />
                  <label htmlFor={`${resultsId}-input`} className="sr-only">
                    Search products
                  </label>
                  <input
                    ref={inputRef}
                    id={`${resultsId}-input`}
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                    enterKeyHint="search"
                    placeholder="What are you looking for?"
                    aria-controls={resultsId}
                    className="h-12 min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-subtle-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {hasQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      className="h-8 shrink-0 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:bg-black/5 hover:text-foreground"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close search"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-black/[0.05] transition-colors hover:bg-black/10"
                  >
                    <X className="size-4" strokeWidth={2} />
                  </button>
                </form>

                {/* data-lenis-prevent: this list scrolls by itself, not the page behind it. */}
                <div id={resultsId} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-4 sm:px-4">
                  <p className="sr-only" role="status" aria-live="polite">
                    {!hasQuery || suggestions.loading
                      ? ""
                      : suggestions.failed
                        ? "Suggestions aren't available. Press Enter to search."
                        : `${results.length} ${results.length === 1 ? "suggestion" : "suggestions"}`}
                  </p>

                  {hasQuery ? (
                    results.length > 0 || suggestions.loading || suggestions.failed ? (
                      <ul aria-busy={suggestions.loading} className={cn("grid gap-0.5 transition-opacity", suggestions.loading && results.length > 0 && "opacity-60")}>
                        {results.map((item) => (
                          <li key={item.id}>
                            <ResultRow item={item} onSelect={() => setOpen(false)} />
                          </li>
                        ))}
                        {suggestions.failed && (
                          <li className="px-2 pt-2 pb-1 text-xs text-muted-foreground">Suggestions aren&apos;t available right now, but searching still works.</li>
                        )}
                        <li className={cn("px-2", results.length > 0 && "mt-2")}>
                          <button
                            type="button"
                            data-island-option
                            onClick={() => submit(query)}
                            className="flex h-11 w-full items-center justify-between rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground/85 focus-visible:bg-foreground/85"
                          >
                            <span className="truncate">See all results for “{query.trim()}”</span>
                            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                          </button>
                        </li>
                      </ul>
                    ) : (
                      <div className="px-2 py-8 text-center">
                        <p className="text-sm font-semibold">No matches for “{query.trim()}”</p>
                        <p className="mt-1 text-xs text-muted-foreground">Try a category or a popular search below.</p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                          {popularSearches.map((term) => (
                            <Chip key={term} label={term} onClick={() => setQuery(term)} />
                          ))}
                        </div>
                      </div>
                    )
                  ) : (
                    <motion.div
                      variants={SECTIONS}
                      initial={reduceMotion ? false : "hidden"}
                      animate="shown"
                      className={cn("grid gap-6 px-2", desktop ? "grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-x-8" : "grid-cols-[minmax(0,1fr)]")}
                    >
                      <div className="grid content-start gap-6">
                        <motion.section variants={SECTION}>
                          <h2 className="eyebrow mb-2.5 text-muted-foreground">Popular searches</h2>
                          <div className="flex flex-wrap gap-2">
                            {popularSearches.map((term) => (
                              <Chip key={term} label={term} icon onClick={() => setQuery(term)} />
                            ))}
                          </div>
                        </motion.section>

                        <motion.section variants={SECTION}>
                          <h2 className="eyebrow mb-1.5 text-muted-foreground">Shop by category</h2>
                          <ul className={cn("grid grid-cols-2 gap-x-4", !desktop && "sm:grid-cols-3")}>
                            {categories.map((category) => (
                              <li key={category.href}>
                                <Link
                                  href={category.href}
                                  data-island-option
                                  onClick={() => setOpen(false)}
                                  className="group -mx-2 flex h-10 items-center justify-between rounded-lg px-2 text-sm transition-colors hover:bg-black/[0.04] focus-visible:bg-black/[0.06]"
                                >
                                  {category.label}
                                  <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </motion.section>
                      </div>

                      {trending.length > 0 && (
                        <motion.section variants={SECTION}>
                          <h2 className="eyebrow mb-2.5 flex items-center gap-1.5 text-muted-foreground">
                            <TrendingUp aria-hidden="true" className="size-3.5" /> Trending now
                          </h2>
                          <ul className={desktop ? "grid grid-cols-2 gap-3" : "scroll-row -mx-2 gap-2.5 px-2 sm:grid sm:grid-cols-4 sm:overflow-visible"}>
                            {trending.map((item) => (
                              <li key={item.id} className={desktop ? undefined : "w-[38%] shrink-0 sm:w-auto"}>
                                <Link
                                  href={ROUTES.product(item.slug)}
                                  data-island-option
                                  onClick={() => setOpen(false)}
                                  className="group block rounded-2xl focus-visible:outline-offset-4"
                                >
                                  <span className={cn("relative block overflow-hidden rounded-2xl", desktop ? "aspect-[4/5]" : "aspect-[3/4]")}>
                                    {item.image && <ProductMedia image={item.image} sizes={desktop ? "220px" : "160px"} className="transition-transform duration-500 group-hover:scale-105" />}
                                  </span>
                                  <span className="mt-2 block truncate text-xs font-semibold">{item.name}</span>
                                  <span className="tabular block text-xs text-muted-foreground">{formatNPR(item.sellingPrice)}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </motion.section>
                      )}
                    </motion.div>
                  )}
                </div>

                {desktop && (
                  <p aria-hidden="true" className="flex items-center gap-4 border-t border-black/[0.06] px-5 py-2.5 text-[0.6875rem] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Kbd>↵</Kbd> search
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Kbd>↑</Kbd>
                      <Kbd>↓</Kbd> move
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Kbd>esc</Kbd> close
                    </span>
                  </p>
                )}
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </LayoutGroup>
  );
}

/** "Search for …" with the store's popular searches taking turns (a fixed line when motion is reduced). */
function SearchHint({ terms, still }: { terms: string[]; still: boolean }) {
  const [index, setIndex] = useState(0);
  const rotating = !still && terms.length > 1;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % terms.length), HINT_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [rotating, terms.length]);

  if (!rotating) return <span className="truncate text-left text-sm text-muted-foreground">Search products…</span>;

  return (
    <span aria-hidden="true" className="flex min-w-0 flex-1 items-center gap-1 text-left text-sm text-muted-foreground">
      <span className="shrink-0">Search for</span>
      <span className="relative h-5 min-w-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.span
            key={terms[index]}
            initial={{ y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "-110%", opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 truncate leading-5 font-medium text-foreground/80"
          >
            {terms[index]}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}

function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd aria-hidden="true" className={cn("grid h-6 min-w-6 place-items-center rounded-full bg-black/[0.06] px-2 font-sans text-[0.6875rem] font-semibold text-muted-foreground", className)}>
      {children}
    </kbd>
  );
}

function Chip({ label, icon, onClick }: { label: string; icon?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/70 px-3.5 text-[0.8125rem] font-medium ring-1 ring-black/[0.08] transition-colors hover:bg-white hover:ring-black/20 focus-visible:bg-white"
    >
      {icon && <Search aria-hidden="true" className="size-3.5 opacity-60" />}
      {label}
    </button>
  );
}

function ResultRow({ item, onSelect }: { item: SearchItem; onSelect: () => void }) {
  const discount = discountPercent(item.sellingPrice, item.originalPrice);
  return (
    <Link
      href={ROUTES.product(item.slug)}
      data-island-option
      onClick={onSelect}
      className="group flex items-center gap-3.5 rounded-2xl p-2 transition-colors hover:bg-black/[0.04] focus-visible:bg-black/[0.06]"
    >
      <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-xl">
        {item.image && <ProductMedia image={item.image} sizes="48px" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{item.name}</span>
        <span className="block text-xs text-muted-foreground">{item.categoryName}</span>
      </span>
      <span className="tabular shrink-0 text-right text-sm">
        <span className={cn("block font-semibold", discount > 0 && "text-sale")}>{formatNPR(item.sellingPrice)}</span>
        {discount > 0 && <span className="block text-2xs text-muted-foreground line-through">{formatNPR(item.originalPrice!)}</span>}
      </span>
    </Link>
  );
}
