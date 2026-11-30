"use client";

import { ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { ColourVideoNote } from "./colour-video-note";
import { Price } from "./price";
import { ProductMedia } from "./product-media";
import { QuickAddForm, type QuickAddProduct } from "./quick-add-form";

type QuickAddSheetProps = {
  product: QuickAddProduct & { originalPrice?: number };
};

/**
 * Touch screens: a bag button on the card opens a bottom sheet to choose colour and
 * size and add to cart without leaving the page. (Desktop uses the hover panel.)
 */
export function QuickAddSheet({ product }: QuickAddSheetProps) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    // Also unlock scrolling if the sheet unmounts without closing (e.g. "View cart" navigates away).
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAdded(false);
          setOpen(true);
        }}
        aria-label={`Add ${product.name} to cart`}
        className="absolute right-2 bottom-2 z-20 grid size-9 place-items-center rounded-full bg-background/95 text-foreground shadow-sm ring-1 ring-black/5 backdrop-blur-sm active:scale-95 [@media(hover:hover)]:lg:hidden"
      >
        <ShoppingBag className="size-4" strokeWidth={1.9} />
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          aria-label={`Add ${product.name} to cart`}
          onClose={() => {
            document.documentElement.style.overflow = "";
            setOpen(false);
          }}
          onClick={(event) => event.target === dialogRef.current && close()}
          className={cn(
            "fixed inset-x-0 top-auto bottom-0 m-0 flex max-h-[88dvh] w-full max-w-none flex-col rounded-t-3xl bg-background p-0 text-foreground",
            "translate-y-full transition-[translate,overlay,display] transition-discrete duration-300 ease-out open:translate-y-0 starting:open:translate-y-full",
            "backdrop:bg-black/40",
          )}
        >
          <div className="flex shrink-0 flex-col items-center px-4 pt-2.5">
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-border-strong" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex gap-3.5 border-b border-border pb-4">
              <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden bg-surface">
                {product.images[0] && <ProductMedia image={product.images[0]} sizes="80px" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold">{product.name}</p>
                <Price sellingPrice={product.sellingPrice} originalPrice={product.originalPrice} className="mt-1" />
                <Link href={ROUTES.product(product.slug)} className="mt-2 inline-block text-xs font-semibold underline underline-offset-4">
                  View full details
                </Link>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface">
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="grid gap-4 pt-4">
              <QuickAddForm product={product} layout="sheet" onAdded={() => setAdded(true)} />
              <ColourVideoNote colours={product.colours} videoUrl={product.colourVideoUrl} />
              {added && (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={close} className="h-11 rounded-full border border-border-strong text-sm font-semibold">
                    Keep shopping
                  </button>
                  <Link href={ROUTES.cart} className="grid h-11 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                    View cart
                  </Link>
                </div>
              )}
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
