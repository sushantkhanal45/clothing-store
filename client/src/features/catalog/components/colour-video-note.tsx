"use client";

import { Fragment } from "react";
import { useStoreSocial } from "@/features/store/components/store-social-provider";
import { socialProfiles } from "@/features/store/lib/social-profiles";
import { cn } from "@/lib/cn";
import type { ProductColour } from "../models/product.model";

type ColourVideoNoteProps = {
  colours: ProductColour[];
  /** Product's own video, when the store has posted one. */
  videoUrl?: string;
  className?: string;
};

/**
 * Photos show the first colour only (per-colour photos come later). For the other
 * colours, point shoppers to the product's video or the store's social pages.
 */
export function ColourVideoNote({ colours, videoUrl, className }: ColourVideoNoteProps) {
  const profiles = socialProfiles(useStoreSocial());
  if (colours.length < 2) return null;
  const link = "inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4 hover:text-accent";

  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      Photo shows {colours[0]!.name}.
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
