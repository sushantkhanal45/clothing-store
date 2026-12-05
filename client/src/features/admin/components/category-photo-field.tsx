"use client";

import { categoryPhotoSchema } from "@clothing-store/shared";
import { ImageOff, Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resizable } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { listProducts } from "../services/admin-products";

/** A link the shop would show: https://…, or a photo on this site (/images/…). */
const isPhoto = (link: string) => link !== "" && categoryPhotoSchema.safeParse(link).success;

/** How many of its products' photos to offer. */
const PICKS = 10;

type Picks = { status: "loading" } | { status: "error" } | { status: "ready"; photos: { url: string; product: string }[] };

/**
 * A department's or category's photo, shown on the homepage's Shop by category tiles: paste a
 * link, or pick the photo of one of its products. `slug` is set for one that has products.
 * Uploading photos needs image hosting (still to come).
 */
export function CategoryPhotoField({
  value,
  onChange,
  slug,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  slug: string | null;
  error?: string;
}) {
  // The last link that didn't open as a photo, so a typo in a pasted link gets noticed.
  const [broken, setBroken] = useState<string | null>(null);
  const link = value.trim();
  const preview = isPhoto(link) ? link : null;

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1.5 text-xs font-semibold">Photo (optional)</legend>
      <div className="flex items-start gap-4">
        <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-sm border border-border bg-surface">
          {preview ? (
            <Image
              key={preview}
              src={preview}
              alt=""
              fill
              sizes="80px"
              unoptimized={!resizable(preview)}
              onError={() => setBroken(preview)}
              className="object-cover"
            />
          ) : (
            <span className="grid size-full place-items-center text-subtle-foreground">
              <ImageOff className="size-5" />
            </span>
          )}
        </div>
        <div className="grid min-w-0 flex-1 gap-2 text-xs text-muted-foreground">
          <p>Shown on the homepage&apos;s Shop by category tiles. Without one, the tile shows a photo of a product in it.</p>
          {preview && broken === preview && (
            <p role="alert" className="font-semibold text-danger">
              This link doesn&apos;t open a photo. Use the link of the photo itself, not of the page it&apos;s on.
            </p>
          )}
          {link && (
            <div>
              <Button variant="ghost" size="sm" onClick={() => onChange("")}>
                <Trash2 /> Remove photo
              </Button>
            </div>
          )}
        </div>
      </div>
      <Input
        aria-label="Photo link"
        type="url"
        inputMode="url"
        placeholder="Paste a photo link: https://…"
        maxLength={500}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
        hint="Photo upload is coming. Until then, use photos you have the right to use. Portrait 3:4 works best."
      />
      {slug && <ProductPhotos key={slug} slug={slug} chosen={link} onPick={onChange} />}
    </fieldset>
  );
}

/** Photos of the newest products in the department or category, to pick one from. */
function ProductPhotos({ slug, chosen, onPick }: { slug: string; chosen: string; onPick: (url: string) => void }) {
  const [picks, setPicks] = useState<Picks>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    listProducts({ category: slug }, controller.signal)
      .then(({ products }) => {
        const urls = products.map((product) => ({ url: product.image?.url ?? "", product: product.name })).filter((photo) => isPhoto(photo.url));
        const photos = urls.filter((photo, index) => urls.findIndex((other) => other.url === photo.url) === index).slice(0, PICKS);
        setPicks({ status: "ready", photos });
      })
      .catch(() => {
        if (!controller.signal.aborted) setPicks({ status: "error" });
      });
    return () => controller.abort();
  }, [slug]);

  if (picks.status === "loading") return <div aria-busy="true" aria-label="Loading its products' photos" className="h-14 animate-pulse rounded-sm bg-surface" />;
  if (picks.status === "error") return <p className="text-xs text-muted-foreground">Couldn&apos;t load its products&apos; photos. You can still paste a link.</p>;
  if (picks.photos.length === 0) return null;

  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold">Or use the photo of one of its products</p>
      <ul className="grid grid-cols-5 gap-2">
        {picks.photos.map((photo) => {
          const isChosen = photo.url === chosen;
          return (
            <li key={photo.url}>
              <button
                type="button"
                aria-pressed={isChosen}
                aria-label={`Use the photo of ${photo.product}`}
                title={photo.product}
                onClick={() => onPick(photo.url)}
                className={cn(
                  "relative block aspect-[3/4] w-full overflow-hidden rounded-xs border bg-surface transition-colors",
                  isChosen ? "border-accent ring-2 ring-accent" : "border-border hover:border-foreground/50",
                )}
              >
                <Image src={photo.url} alt="" fill sizes="72px" unoptimized={!resizable(photo.url)} className="object-cover" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
