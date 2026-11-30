"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { FacetOption, ListingFacets, MultiFacetKey, PriceRangeValue } from "../../models/listing.model";
import { useListing } from "./listing-provider";

const CATEGORY_PREVIEW = 6;

/** All filter groups. Shared by the desktop sidebar and the mobile bottom sheet. */
export function FilterGroups({ facets, hidden = [] }: { facets: ListingFacets; hidden?: MultiFacetKey[] }) {
  const { query, toggle, update } = useListing();
  const [showAllCategories, setShowAllCategories] = useState(false);
  // Hide categories with no matches (they only add noise once a department is chosen), unless selected.
  const relevantCategories = facets.categories.filter((o) => o.count > 0 || query.categories.includes(o.value));
  const categories = showAllCategories ? relevantCategories : relevantCategories.slice(0, CATEGORY_PREVIEW);

  return (
    <div className="divide-y divide-border">
      {!hidden.includes("departments") && (
        <Group title="Department" selected={query.departments.length}>
          <CheckList options={facets.departments} selected={query.departments} onToggle={(value) => toggle("departments", value)} />
        </Group>
      )}

      {!hidden.includes("categories") && relevantCategories.length > 1 && (
      <Group title="Category" selected={query.categories.length}>
        <CheckList options={categories} selected={query.categories} onToggle={(value) => toggle("categories", value)} />
        {relevantCategories.length > CATEGORY_PREVIEW && (
          <button
            type="button"
            onClick={() => setShowAllCategories((v) => !v)}
            className="mt-2 text-xs font-semibold underline underline-offset-4 hover:text-accent"
          >
            {showAllCategories ? "Show fewer" : `Show all ${relevantCategories.length}`}
          </button>
        )}
      </Group>
      )}

      <Group title="Size" selected={query.sizes.length}>
        <div className="flex flex-wrap gap-1.5">
          {facets.sizes.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={query.sizes.includes(option.value)}
              disabled={option.count === 0 && !query.sizes.includes(option.value)}
              onClick={() => toggle("sizes", option.value)}
              className={cn(
                "h-10 min-w-11 rounded-xs border px-3 text-xs font-semibold transition-colors",
                query.sizes.includes(option.value)
                  ? "border-foreground bg-foreground text-background"
                  : "border-border-strong hover:border-foreground",
                "disabled:cursor-not-allowed disabled:border-border disabled:text-subtle-foreground disabled:hover:border-border",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Colour" selected={query.colours.length}>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
          {facets.colours.map((option) => {
            const selected = query.colours.includes(option.value);
            return (
              <li key={option.value}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={option.count === 0 && !selected}
                  onClick={() => toggle("colours", option.value)}
                  className="group flex h-9 w-full items-center gap-2.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full ring-1 ring-black/15 ring-inset transition-shadow",
                      selected && "ring-2 ring-accent ring-offset-2 ring-offset-background",
                    )}
                    style={{ backgroundColor: option.hex }}
                  >
                    {selected && <Check className="size-3.5 text-white mix-blend-difference" strokeWidth={3} />}
                  </span>
                  <span className={cn("truncate", selected && "font-semibold")}>{option.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground tabular">{option.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title="Price" selected={query.price ? 1 : 0}>
        <ul className="grid gap-0.5" role="radiogroup" aria-label="Price">
          {facets.prices.map((option) => {
            const selected = query.price === option.value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={option.count === 0 && !selected}
                  onClick={() => update({ price: selected ? null : (option.value as PriceRangeValue) })}
                  className="flex h-9 w-full items-center gap-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[1.125rem] shrink-0 place-items-center rounded-full border transition-colors",
                      selected ? "border-accent" : "border-border-strong",
                    )}
                  >
                    {selected && <span className="size-2.5 rounded-full bg-accent" />}
                  </span>
                  <span className={cn(selected && "font-semibold")}>{option.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground tabular">{option.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title="Availability" selected={query.inStock ? 1 : 0}>
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
          <span>
            In stock only <span className="text-xs text-muted-foreground tabular">({facets.inStockCount})</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={query.inStock}
            onChange={(event) => update({ inStock: event.target.checked })}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="relative h-6 w-10 shrink-0 rounded-full bg-border-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-background after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
          />
        </label>
      </Group>
    </div>
  );
}

function Group({ title, selected, children }: { title: string; selected: number; children: ReactNode }) {
  return (
    <details open className="group/filter py-4 first:pt-0 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-sm font-bold select-none">
        <span>
          {title}
          {selected > 0 && (
            <span className="ml-2 inline-grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-2xs font-bold text-accent-foreground tabular">
              {selected}
            </span>
          )}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-open/filter:rotate-180" />
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

function CheckList({ options, selected: selectedValues, onToggle }: { options: FacetOption[]; selected: string[]; onToggle: (value: string) => void }) {

  return (
    <ul className="grid gap-0.5">
      {options.map((option) => {
        const selected = selectedValues.includes(option.value);
        return (
          <li key={option.value}>
            <label
              className={cn(
                "flex h-9 cursor-pointer items-center gap-3 text-sm",
                option.count === 0 && !selected && "cursor-not-allowed opacity-40",
              )}
            >
              <input
                type="checkbox"
                checked={selected}
                disabled={option.count === 0 && !selected}
                onChange={() => onToggle(option.value)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="grid size-[1.125rem] shrink-0 place-items-center rounded-xs border border-border-strong transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
              >
                <Check className="size-3 text-accent-foreground" strokeWidth={3} />
              </span>
              <span className={cn("truncate", selected && "font-semibold")}>{option.label}</span>
              <span className="ml-auto text-xs text-muted-foreground tabular">{option.count}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
