"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NavItem } from "@/features/store/models/store.model";
import { cn } from "@/lib/cn";

const OPEN_DELAY_MS = 90;
const CLOSE_DELAY_MS = 140;

const promoTones = {
  editorial: "bg-editorial text-editorial-foreground",
  inverse: "bg-inverse text-inverse-foreground",
  surface: "bg-surface text-foreground",
};

/**
 * Desktop category bar with mega menus. Opens on hover (with intent delays) and on
 * keyboard focus; Escape closes. Panels sit in DOM order after their trigger so Tab
 * flows naturally into the menu links.
 */
export function CategoryNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLElement>(null);

  const schedule = (next: string | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(null);
        navRef.current?.querySelector<HTMLElement>(`[data-nav-trigger="${open}"]`)?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <nav
      ref={navRef}
      aria-label="Shop categories"
      className="relative hidden border-t border-border lg:block"
      onMouseLeave={() => schedule(null, CLOSE_DELAY_MS)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(null);
      }}
    >
      <ul className="container-page flex h-12 items-center justify-center gap-1">
        {items.map((item) => {
          const hasMenu = Boolean(item.groups?.length);
          const isOpen = open === item.label;
          return (
            <li key={item.label} onMouseEnter={() => schedule(hasMenu ? item.label : null, open ? 0 : OPEN_DELAY_MS)}>
              <Link
                href={item.href}
                data-nav-trigger={item.label}
                aria-expanded={hasMenu ? isOpen : undefined}
                onFocus={() => setOpen(hasMenu ? item.label : null)}
                onClick={() => setOpen(null)}
                className={cn(
                  "relative flex h-12 items-center px-3.5 text-[0.8125rem] font-semibold tracking-[0.02em] transition-colors",
                  "after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-200",
                  isOpen && "after:scale-x-100",
                  item.emphasis === "sale" ? "text-sale" : "text-foreground hover:text-accent",
                )}
              >
                {item.label}
              </Link>

              {hasMenu && (
                <AnimatePresence>
                  {isOpen && (
                    <m.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className="absolute inset-x-0 top-full z-30 border-y border-border bg-background shadow-[0_24px_40px_-32px_rgba(25,25,25,0.35)]"
                      onMouseEnter={() => schedule(item.label, 0)}
                    >
                      <div className="container-page grid grid-cols-12 gap-8 py-8">
                        <div className="col-span-8 grid grid-cols-3 gap-8">
                          {item.groups!.map((group) => (
                            <div key={group.title}>
                              <p className="eyebrow mb-4 text-muted-foreground">{group.title}</p>
                              <ul className="grid gap-2.5">
                                {group.links.map((link) => (
                                  <li key={link.href}>
                                    <Link
                                      href={link.href}
                                      onClick={() => setOpen(null)}
                                      className="text-sm text-foreground transition-colors hover:text-accent"
                                    >
                                      {link.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                          <div>
                            <p className="eyebrow mb-4 text-muted-foreground">Explore</p>
                            <Link
                              href={item.href}
                              onClick={() => setOpen(null)}
                              className="inline-flex items-center gap-1.5 text-sm font-semibold underline decoration-1 underline-offset-4 hover:text-accent"
                            >
                              Shop all {item.label.toLowerCase()} <ArrowRight className="size-3.5" />
                            </Link>
                          </div>
                        </div>
                        {item.promo && (
                          <Link
                            href={item.promo.href}
                            onClick={() => setOpen(null)}
                            className={cn(
                              "group/promo col-span-4 flex min-h-44 flex-col justify-end p-6 transition-opacity hover:opacity-95",
                              promoTones[item.promo.tone],
                            )}
                          >
                            <span className="eyebrow opacity-80">{item.promo.eyebrow}</span>
                            <span className="heading-display mt-2 text-2xl leading-tight">{item.promo.title}</span>
                            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                              Shop now
                              <ArrowRight className="size-3.5 transition-transform group-hover/promo:translate-x-1" />
                            </span>
                          </Link>
                        )}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
