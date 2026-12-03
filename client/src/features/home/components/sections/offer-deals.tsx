"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Cta } from "../../models/homepage.model";
import { OfferTrack, type OfferSlide } from "./offer-track";

/** A department chip above the deals: its slug, name and how many deals it has. */
export type DealFilter = { value: string; label: string; count: number };

/**
 * The gliding deals, plus (when there are deals in more than one department) chips to show
 * one department's deals. Picking a chip glides in just those deals, and the "View all"
 * link opens the sale page filtered the same way.
 */
export function OfferDeals({ slides, filters, label, viewAll }: { slides: OfferSlide[]; filters: DealFilter[]; label: string; viewAll?: Cta }) {
  const [department, setDepartment] = useState<string | null>(null);
  // Set once a chip has been used, so the new strip slides in (and nothing moves on page load).
  const [picked, setPicked] = useState(false);

  const current = filters.find((filter) => filter.value === department);
  const shown = current ? slides.filter((slide) => slide.department === current.value) : slides;

  const choose = (value: string | null) => {
    if (value === department) return;
    setDepartment(value);
    setPicked(true);
  };

  return (
    <>
      {filters.length > 1 && (
        <div className="container-page mt-6 flex justify-center lg:mt-7">
          <div role="group" aria-label="Show deals for" className="scroll-row -mx-4 gap-2 px-4 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
            <DealChip label="All" count={slides.length} pressed={!current} onClick={() => choose(null)} />
            {filters.map((filter) => (
              <DealChip key={filter.value} label={filter.label} count={filter.count} pressed={current?.value === filter.value} onClick={() => choose(filter.value)} />
            ))}
          </div>
        </div>
      )}
      <p role="status" className="sr-only">
        {picked ? `Showing ${shown.length} ${shown.length === 1 ? "deal" : "deals"}${current ? ` for ${current.label}` : ""}` : ""}
      </p>

      {/* A new key per choice: the strip starts again with just those deals. */}
      <OfferTrack key={current?.value ?? "all"} slides={shown} label={current ? `${label}: ${current.label}` : label} animateIn={picked} />

      {viewAll && (
        <div className="container-page flex justify-center pt-6 pb-10 lg:pb-14">
          <Link
            href={current ? `${viewAll.href}?department=${encodeURIComponent(current.value)}` : viewAll.href}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-6 text-sm font-semibold ring-1 ring-white/40 backdrop-blur-md transition-colors hover:bg-white hover:text-foreground"
          >
            {current ? `View all ${current.label} deals` : viewAll.label} <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}
    </>
  );
}

function DealChip({ label, count, pressed, onClick }: { label: string; count: number; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[0.8125rem] font-semibold ring-1 backdrop-blur-md transition-colors",
        pressed ? "bg-white text-foreground ring-white" : "bg-white/10 text-white ring-white/35 hover:bg-white/20 hover:ring-white/60",
      )}
    >
      {label}
      <span aria-hidden="true" className={cn("tabular text-[0.6875rem] font-bold", pressed ? "text-muted-foreground" : "text-white/70")}>
        {count}
      </span>
      <span className="sr-only">
        , {count} {count === 1 ? "deal" : "deals"}
      </span>
    </button>
  );
}
