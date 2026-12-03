"use client";

import { Fragment } from "react";
import { useStoreSocial } from "@/features/store/components/store-social-provider";
import { socialProfiles } from "@/features/store/lib/social-profiles";
import { cn } from "@/lib/cn";
import { coloursInPhotos } from "../lib/colour-photos";
import type { ProductColour, ProductImage } from "../models/product.model";

type ColourVideoNoteProps = {
  colours: ProductColour[];
  images: ProductImage[];
  /** Product's own video, when the store has posted one. */
  videoUrl?: string;
  className?: string;
};

/**
 * When the photos don't show every colour (a colour can have its own photos; the rest show the
 * first colour), says which they show and points shoppers to the product's video or the store's
 * social pages for the others.
 */
export function ColourVideoNote({ colours, images, videoUrl, className }: ColourVideoNoteProps) {
  const profiles = socialProfiles(useStoreSocial());
  if (colours.length < 2) return null;
  const shown = coloursInPhotos(colours, images);
  if (shown.length === colours.length) return null;
  const names = (shown.length ? shown : colours.slice(0, 1)).map((c) => c.name);
  const link = "inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4 hover:text-accent";

  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      {names.length === 1 ? `Photo shows ${names[0]}.` : `Photos show ${names.slice(0, -1).join(", ")} and ${names.at(-1)}.`}
      {videoUrl ? (
        <>
          {" "}See the other colours in our{" "}
          <a href={videoUrl} target="_blank" rel="noopener noreferrer" className={link}>
            video
          </a>
          .
        </>
      ) : profiles.length > 0 ? (
        <>
          {" "}See the other colours in our{" "}
          {profiles.map(({ key, label, href, Icon }, index) => (
            <Fragment key={key}>
              {index > 0 && (index === profiles.length - 1 ? " or " : ", ")}
              <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
                <Icon className="size-3.5" /> {label}
              </a>
            </Fragment>
          ))}{" "}
          videos.
        </>
      ) : null}
    </p>
  );
}
