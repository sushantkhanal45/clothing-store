"use client";

import { ArrowRight, ArrowUpRight, Search, TrendingUp, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "@/lib/use-hydrated";
import { ProductMedia } from "@/features/catalog/components/product-media";
import type { NavLink } from "@/features/store/models/store.model";
import { cn } from "@/lib/cn";
import { discountPercent, formatNPR } from "@/lib/money";
import { searchItems } from "../lib/match";
import type { SearchItem } from "../models/search.model";
import { ROUTES } from "@/constants/routes";

type SearchIslandProps = {
  items: SearchItem[];
  popularSearches: string[];
  categories: NavLink[];
  /** "desktop" shows a wide pill and owns the "/" and Ctrl/⌘K shortcuts. */
  variant: "desktop" | "mobile";
};

const ISLAND_SPRING: Transition = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 };

/**
 * Search as a "dynamic island": a compact black pill that morphs into a floating
 * search panel. Suggestions are instant (client-side over a small index); pressing
 * Enter goes to the full search page.
 */
export function SearchIsland({ items, popularSearches, categories, variant }: SearchIslandProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const layoutId = `search-island-${variant}`;
  const resultsId = useId();
  const hydrated = useHydrated();

  const results = useMemo(() => searchItems(items, query), [items, query]);
  const trending = useMemo(() => items.filter((item) => item.trending).slice(0, 4), [items]);
  const transition = reduceMotion ? { duration: 0 } : ISLAND_SPRING;

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // Keyboard shortcuts (desktop only): "/" or Ctrl/⌘+K.
  useEffect(() => {
    if (variant !== "desktop") return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey))) {
        if (!window.matchMedia("(min-width: 64rem)").matches) return;
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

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

  return (
    <LayoutGroup id={layoutId}>
      {/* Placeholder keeps the header from shifting while the pill is "lifted" into the panel. */}
      <div className={cn("relative", variant === "desktop" ? "h-11 w-full max-w-[26rem]" : "h-9 w-[6.5rem] max-[359px]:w-9")}>
        {!open && (
          <motion.button
            ref={triggerRef}
            type="button"
            layoutId={layoutId}
            transition={transition}
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-label="Search products"
            style={{ borderRadius: 999 }}
            className={cn(
              "absolute inset-0 flex items-center gap-2.5 bg-inverse text-inverse-foreground shadow-[0_6px_20px_-8px_rgba(25,25,25,0.55)] transition-[box-shadow] hover:shadow-[0_8px_24px_-8px_rgba(25,25,25,0.7)]",
              variant === "desktop" ? "px-4" : "px-3.5 max-[359px]:px-0 max-[359px]:justify-center",
            )}
          >
            <motion.span layout="position" className={cn("flex min-w-0 flex-1 items-center", variant === "desktop" ? "gap-2.5" : "gap-2 max-[359px]:flex-none")}>
              <Search aria-hidden="true" className={cn("shrink-0", variant === "desktop" ? "size-4" : "size-[1.05rem]")} strokeWidth={2} />
              <span className={cn("truncate text-left", variant === "desktop" ? "text-sm text-inverse-foreground/65" : "text-[0.8125rem] font-semibold max-[359px]:hidden")}>
                {variant === "desktop" ? "Search kurta, jeans, sneakers…" : "Search"}
              </span>
              {variant === "desktop" && (
                <kbd aria-hidden="true" className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-white/12 px-2 font-sans text-[0.6875rem] font-semibold text-inverse-foreground/80">
                  /
                </kbd>
              )}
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
              className="fixed inset-0 z-50 bg-[rgb(25_25_25/0.28)] backdrop-blur-[3px]"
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
              style={{ borderRadius: 28 }}
              className={cn(
                "fixed z-50 flex flex-col overflow-hidden bg-inverse text-inverse-foreground shadow-[0_30px_80px_-24px_rgba(0,0,0,0.6)]",
                "inset-x-2 top-[max(0.5rem,env(safe-area-inset-top))] max-h-[calc(100dvh-1rem)]",
                "lg:inset-x-0 lg:top-3 lg:mx-auto lg:w-[min(44rem,calc(100vw-2rem))] lg:max-h-[min(40rem,calc(100dvh-1.5rem))]",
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
                  className="flex items-center gap-3 border-b border-white/10 py-2 pr-2 pl-5"
                >
                  <Search aria-hidden="true" className="size-5 shrink-0 text-inverse-foreground/60" strokeWidth={1.8} />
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
                    className="h-12 min-w-0 flex-1 bg-transparent text-base text-inverse-foreground placeholder:text-inverse-foreground/45 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {hasQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        inputRef.current?.focus();
                      }}
                      className="h-8 shrink-0 rounded-full px-3 text-xs font-semibold text-inverse-foreground/70 hover:bg-white/10 hover:text-inverse-foreground"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close search"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
                  >
                    <X className="size-4" strokeWidth={2} />
                  </button>
                </form>

                <div id={resultsId} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-4 sm:px-4">
                  <p className="sr-only" role="status" aria-live="polite">
                    {hasQuery ? `${results.length} suggestions` : ""}
                  </p>

                  {hasQuery ? (
                    results.length > 0 ? (
                      <ul className="grid gap-0.5">
                        {results.map((item) => (
                          <li key={item.id}>
                            <ResultRow item={item} onSelect={() => setOpen(false)} />
                          </li>
                        ))}
                        <li className="mt-2 px-2">
                          <button
                            type="button"
                            data-island-option
                            onClick={() => submit(query)}
                            className="flex h-11 w-full items-center justify-between rounded-full bg-white/8 px-4 text-sm font-semibold transition-colors hover:bg-white/14 focus-visible:bg-white/14"
                          >
                            <span className="truncate">See all results for “{query.trim()}”</span>
                            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                          </button>
                        </li>
                      </ul>
                    ) : (
                      <div className="px-2 py-8 text-center">
                        <p className="text-sm font-semibold">No matches for “{query.trim()}”</p>
                        <p className="mt-1 text-xs text-inverse-foreground/55">Try a category or a popular search below.</p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                          {popularSearches.map((term) => (
                            <Chip key={term} label={term} onClick={() => setQuery(term)} />
                          ))}
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 px-2">
                      <section>
                        <h2 className="eyebrow mb-2.5 text-inverse-foreground/50">Popular searches</h2>
                        <div className="flex flex-wrap gap-2">
                          {popularSearches.map((term) => (
                            <Chip key={term} label={term} icon onClick={() => setQuery(term)} />
                          ))}
                        </div>
                      </section>

                      <section>
                        <h2 className="eyebrow mb-1.5 text-inverse-foreground/50">Shop by category</h2>
                        <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
                          {categories.map((category) => (
                            <li key={category.href}>
                              <Link
                                href={category.href}
                                data-island-option
                                onClick={() => setOpen(false)}
                                className="group flex h-10 items-center justify-between rounded-lg px-2 -mx-2 text-sm transition-colors hover:bg-white/6 focus-visible:bg-white/8"
                              >
                                {category.label}
                                <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>

                      {trending.length > 0 && (
                        <section>
                          <h2 className="eyebrow mb-2.5 flex items-center gap-1.5 text-inverse-foreground/50">
                            <TrendingUp aria-hidden="true" className="size-3.5" /> Trending now
                          </h2>
                          <ul className="scroll-row -mx-2 gap-2.5 px-2 sm:grid sm:grid-cols-4 sm:overflow-visible">
                            {trending.map((item) => (
                              <li key={item.id} className="w-[38%] shrink-0 sm:w-auto">
                                <Link
                                  href={ROUTES.product(item.slug)}
                                  data-island-option
                                  onClick={() => setOpen(false)}
                                  className="group block rounded-2xl focus-visible:outline-offset-4"
                                >
                                  <span className="relative block aspect-[3/4] overflow-hidden rounded-2xl">
                                    {item.image && <ProductMedia image={item.image} sizes="160px" className="transition-transform duration-500 group-hover:scale-105" />}
                                  </span>
                                  <span className="mt-2 block truncate text-xs font-semibold">{item.name}</span>
                                  <span className="tabular block text-xs text-inverse-foreground/60">{formatNPR(item.sellingPrice)}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}
                </div>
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

function Chip({ label, icon, onClick }: { label: string; icon?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-[0.8125rem] font-medium transition-colors hover:bg-white/16 focus-visible:bg-white/16"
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
      className="group flex items-center gap-3.5 rounded-2xl p-2 transition-colors hover:bg-white/6 focus-visible:bg-white/8"
    >
      <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-xl">
        {item.image && <ProductMedia image={item.image} sizes="48px" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{item.name}</span>
        <span className="block text-xs text-inverse-foreground/55">{item.categoryName}</span>
      </span>
      <span className="tabular shrink-0 text-right text-sm">
        <span className={cn("block font-semibold", discount > 0 && "text-sale-surface")}>{formatNPR(item.sellingPrice)}</span>
        {discount > 0 && <span className="block text-2xs text-inverse-foreground/50 line-through">{formatNPR(item.originalPrice!)}</span>}
      </span>
    </Link>
  );
}
