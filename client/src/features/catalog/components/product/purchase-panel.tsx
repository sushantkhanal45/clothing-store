"use client";

import { Check, Heart, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { smoothScrollTo } from "@/components/motion/smooth-scroll";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { Button } from "@/components/ui/button";
import { CART_MAX_QUANTITY } from "@/constants/app";
import { ROUTES } from "@/constants/routes";
import { useCart, useWishlist } from "@/features/cart/view-models/use-cart";
import { whatsappLink } from "@/lib/social";
import { cn } from "@/lib/cn";
import { ColourVideoNote } from "../colour-video-note";
import { photosFor } from "../../lib/colour-photos";
import { useSelectedColour } from "./selected-colour";
import { formatNPR } from "@/lib/money";
import type { ProductSummary } from "../../models/product.model";
import { Price } from "../price";

type PurchasePanelProps = {
  product: ProductSummary;
  /** Store WhatsApp number for "Ask about this product". */
  whatsapp?: string;
};

const LOW_STOCK = 3;

/**
 * Colour, size and quantity selection with Add to cart / Buy now.
 * Also renders the sticky mobile add-to-cart bar (above the bottom tab bar).
 */
export function PurchasePanel({ product, whatsapp }: PurchasePanelProps) {
  const cart = useCart();
  const wishlist = useWishlist();
  const router = useRouter();
  const sizeSectionRef = useRef<HTMLFieldSetElement>(null);

  // Shared with the gallery, which shows the picked colour's photos.
  const [colour, setColour] = useSelectedColour(product.colours[0]?.name ?? "");
  const singleSize = product.sizes.length === 1;
  const [size, setSize] = useState<string | null>(singleSize ? product.sizes[0]! : null);
  const [quantity, setQuantity] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  const orderable = product.availability === "ACTIVE";
  const stockFor = (s: string) => product.variants.find((v) => v.colour === colour && v.size === s)?.stock ?? 0;
  const variant = size ? product.variants.find((v) => v.colour === colour && v.size === size) : undefined;
  const maxQuantity = Math.min(variant?.stock ?? CART_MAX_QUANTITY, CART_MAX_QUANTITY);
  const saved = wishlist.has(product.id);

  function requireSize(): boolean {
    if (variant) return true;
    setSizeError(true);
    if (sizeSectionRef.current) smoothScrollTo(sizeSectionRef.current, { center: true });
    return false;
  }

  function addToCart(): boolean {
    if (!orderable || !requireSize() || !variant) return false;
    cart.addItem({
      productId: product.id,
      variantId: variant.id,
      slug: product.slug,
      name: product.name,
      size: variant.size,
      colour: variant.colour,
      quantity,
      unitPrice: variant.price ?? product.sellingPrice,
      image: photosFor(product.images, variant.colour)[0],
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2500);
    return true;
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text: `${product.name} · ${formatNPR(product.sellingPrice)}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus("Link copied");
        window.setTimeout(() => setShareStatus(null), 2000);
      }
    } catch {
      // Share sheet dismissed: nothing to do.
    }
  }

  const askText = `Hi! I'd like to know more about ${product.name} (${product.sku}).`;
  const statusLabel =
    product.availability === "OUT_OF_STOCK" ? "Out of stock" : product.availability === "COMING_SOON" ? "Coming soon" : null;

  return (
    <div className="grid gap-6">
      {/* Colour */}
      {product.colours.length > 0 && (
        <fieldset>
          <legend className="text-sm font-semibold">
            Colour: <span className="font-normal text-muted-foreground">{colour}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {product.colours.map((option) => (
              <button
                key={option.name}
                type="button"
                aria-pressed={colour === option.name}
                aria-label={option.name}
                title={option.name}
                onClick={() => {
                  setColour(option.name);
                  setSize(singleSize ? product.sizes[0]! : null);
                  setQuantity(1);
                }}
                className={cn(
                  "size-9 rounded-full ring-1 ring-black/15 ring-inset transition-shadow",
                  colour === option.name && "ring-2 ring-accent ring-offset-2 ring-offset-background",
                )}
                style={{ backgroundColor: option.hex }}
              />
            ))}
          </div>
          <ColourVideoNote colours={product.colours} images={product.images} videoUrl={product.colourVideoUrl} className="mt-3" />
        </fieldset>
      )}

      {/* Size */}
      {!singleSize && (
        <fieldset ref={sizeSectionRef} aria-describedby={sizeError ? "size-error" : undefined}>
          <div className="flex items-baseline justify-between">
            <legend className="text-sm font-semibold">
              Size{size && <span className="font-normal text-muted-foreground">: {size}</span>}
            </legend>
            <Link href={`${ROUTES.policies}#sizing`} className="text-xs font-semibold underline underline-offset-4 hover:text-accent">
              Size guide
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.sizes.map((option) => {
              const stock = stockFor(option);
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={size === option}
                  disabled={stock < 1 || !orderable}
                  onClick={() => {
                    setSize(option);
                    setSizeError(false);
                    setQuantity(1);
                  }}
                  className={cn(
                    "h-11 min-w-12 rounded-xs border px-3 text-sm font-semibold transition-colors",
                    size === option ? "border-foreground bg-foreground text-background" : "border-border-strong hover:border-foreground",
                    sizeError && size !== option && "border-danger",
                    "disabled:cursor-not-allowed disabled:border-border disabled:text-subtle-foreground disabled:line-through",
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
          {sizeError && (
            <p id="size-error" role="alert" className="mt-2 text-xs font-semibold text-danger">
              Please choose a size.
            </p>
          )}
          {variant && variant.stock <= LOW_STOCK && (
            <p className="mt-2 text-xs font-semibold text-sale">Only {variant.stock} left in this size</p>
          )}
        </fieldset>
      )}

      {/* Quantity + actions */}
      {orderable ? (
        <div className="grid gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 items-center rounded-xs border border-border-strong" role="group" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
                className="grid size-12 place-items-center disabled:text-subtle-foreground"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                disabled={quantity >= maxQuantity}
                aria-label="Increase quantity"
                className="grid size-12 place-items-center disabled:text-subtle-foreground"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <Button size="lg" className="h-12 flex-1" onClick={addToCart}>
              {added ? (
                <>
                  <Check /> Added to cart
                </>
              ) : (
                <>
                  <ShoppingBag /> Add to cart
                </>
              )}
            </Button>
          </div>
          <Button
            size="lg"
            variant="secondary"
            className="h-12"
            onClick={() => {
              if (addToCart()) router.push(ROUTES.checkout);
            }}
          >
            Buy now
          </Button>
          {added && (
            <p role="status" className="text-sm">
              Added to your cart.{" "}
              <Link href={ROUTES.cart} className="font-semibold underline underline-offset-4 hover:text-accent">
                View cart
              </Link>
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-xs bg-surface p-4 text-sm">
          <p className="font-semibold">{statusLabel}</p>
          <p className="mt-1 text-muted-foreground">
            {product.availability === "COMING_SOON"
              ? "This piece is arriving soon. Save it to your wishlist or ask us on WhatsApp to be told when it lands."
              : "This piece is sold out right now. Save it to your wishlist or ask us on WhatsApp about restocks."}
          </p>
        </div>
      )}

      {/* Secondary actions */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
        <button type="button" onClick={() => wishlist.toggle(product.id)} aria-pressed={saved} className="inline-flex items-center gap-2 hover:text-accent">
          <Heart className={cn("size-4", saved && "fill-accent text-accent")} />
          {saved ? "Saved to wishlist" : "Save to wishlist"}
        </button>
        {whatsapp && (
          <a href={whatsappLink(whatsapp, askText)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-accent">
            <WhatsAppIcon className="size-4" /> Ask on WhatsApp
          </a>
        )}
        <button type="button" onClick={share} className="inline-flex items-center gap-2 hover:text-accent">
          <Share2 className="size-4" /> {shareStatus ?? "Share"}
        </button>
      </div>

      {/* Sticky mobile bar, sitting just above the bottom tab bar. */}
      {orderable && (
        <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] z-30 border-t border-border bg-background/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-muted-foreground">{size ? `${colour} · ${size}` : "Choose a size"}</p>
              <Price sellingPrice={product.sellingPrice} originalPrice={product.originalPrice} />
            </div>
            <Button className="h-11 px-6" onClick={addToCart}>
              {added ? "Added" : "Add to cart"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
