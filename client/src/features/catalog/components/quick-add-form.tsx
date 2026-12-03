"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useCart } from "@/features/cart/view-models/use-cart";
import { cn } from "@/lib/cn";
import { photosFor } from "../lib/colour-photos";
import type { ProductSummary } from "../models/product.model";

export type QuickAddProduct = Pick<
  ProductSummary,
  "id" | "slug" | "name" | "sellingPrice" | "sizes" | "variants" | "colours" | "images" | "colourVideoUrl"
>;

type QuickAddFormProps = {
  product: QuickAddProduct;
  /** "compact" for the desktop hover panel, "sheet" for the mobile bottom sheet. */
  layout: "compact" | "sheet";
  onAdded?: (line: { colour: string; size: string }) => void;
};

/**
 * Pick a colour and a size, then press Add to cart. Choosing a size only selects it,
 * so changing your mind never adds a second item.
 */
export function QuickAddForm({ product, layout, onAdded }: QuickAddFormProps) {
  const cart = useCart();
  const singleSize = product.sizes.length === 1;
  const [colour, setColour] = useState(product.colours[0]?.name ?? "");
  const [size, setSize] = useState<string | null>(singleSize ? product.sizes[0]! : null);
  const [added, setAdded] = useState<string | null>(null);

  const stockFor = (s: string) => product.variants.find((v) => v.colour === colour && v.size === s)?.stock ?? 0;
  const variant = size ? product.variants.find((v) => v.colour === colour && v.size === size && v.stock > 0) : undefined;
  const sheet = layout === "sheet";

  function add() {
    if (!variant) return;
    cart.addItem({
      productId: product.id,
      variantId: variant.id,
      slug: product.slug,
      name: product.name,
      size: variant.size,
      colour: variant.colour,
      quantity: 1,
      unitPrice: variant.price ?? product.sellingPrice,
      image: photosFor(product.images, variant.colour)[0],
    });
    const label = singleSize ? variant.colour : `${variant.colour} · ${variant.size}`;
    setAdded(label);
    if (!singleSize) setSize(null);
    window.setTimeout(() => setAdded((current) => (current === label ? null : current)), 1800);
    onAdded?.({ colour: variant.colour, size: variant.size });
  }

  return (
    <div className={cn("grid", sheet ? "gap-5" : "gap-2")}>
      {product.colours.length > 0 && (
        <fieldset>
          <legend className={cn("font-semibold", sheet ? "text-sm" : "text-2xs tracking-wide text-muted-foreground uppercase")}>
            Colour: <span className="font-normal normal-case">{colour}</span>
          </legend>
          {product.colours.length > 1 && (
            <div className={cn("flex flex-wrap", sheet ? "mt-2.5 gap-2.5" : "mt-1.5 gap-2")}>
              {product.colours.map((option) => (
                <button
                  key={option.name}
                  type="button"
                  aria-pressed={colour === option.name}
                  aria-label={option.name}
                  title={option.name}
                  onClick={() => {
                    setColour(option.name);
                    if (!singleSize) setSize(null);
                  }}
                  className={cn(
                    "rounded-full ring-1 ring-black/15 ring-inset transition-shadow",
                    sheet ? "size-9" : "size-5",
                    colour === option.name && "ring-2 ring-accent ring-offset-2 ring-offset-background",
                  )}
                  style={{ backgroundColor: option.hex }}
                />
              ))}
            </div>
          )}
        </fieldset>
      )}

      {!singleSize && (
        <fieldset>
          <legend className={cn("font-semibold", sheet ? "text-sm" : "sr-only")}>
            Size{size && <span className="font-normal text-muted-foreground">: {size}</span>}
          </legend>
          <div className={cn("flex flex-wrap", sheet ? "mt-2.5 gap-2" : "gap-1")}>
            {product.sizes.map((option) => {
              const stock = stockFor(option);
              const selected = size === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={stock < 1}
                  aria-pressed={selected}
                  aria-label={`Size ${option}${stock < 1 ? ", sold out" : ""}`}
                  onClick={() => setSize(selected ? null : option)}
                  className={cn(
                    "rounded-xs border px-2 font-semibold transition-colors",
                    sheet ? "h-11 min-w-12 text-sm" : "h-8 min-w-9 flex-1 text-xs",
                    selected ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground",
                    "disabled:cursor-not-allowed disabled:border-border disabled:bg-transparent disabled:text-subtle-foreground disabled:line-through",
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
          {sheet && size && stockFor(size) > 0 && stockFor(size) <= 3 && (
            <p className="mt-2 text-xs font-semibold text-sale">Only {stockFor(size)} left</p>
          )}
        </fieldset>
      )}

      <button
        type="button"
        onClick={add}
        disabled={!variant && !added}
        className={cn(
          "inline-flex w-full items-center justify-center gap-1.5 rounded-full font-semibold transition-colors",
          sheet ? "h-12 text-[0.9375rem]" : "h-9 text-xs",
          added ? "bg-success text-white" : "bg-foreground text-background hover:bg-foreground/85",
          "disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted-foreground",
        )}
      >
        {added ? (
          <span role="status" className="inline-flex items-center gap-1.5">
            <Check className="size-4" /> Added · {added}
          </span>
        ) : variant ? (
          "Add to cart"
        ) : (
          "Select a size"
        )}
      </button>
    </div>
  );
}
