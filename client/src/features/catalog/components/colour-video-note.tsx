import { FacebookIcon, InstagramIcon } from "@/components/icons/brand-icons";
import { socialLinks } from "@/config/social.config";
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
 * colours, point shoppers to the store's Instagram/Facebook videos.
 */
export function ColourVideoNote({ colours, videoUrl, className }: ColourVideoNoteProps) {
  if (colours.length < 2) return null;
  const link = "inline-flex items-center gap-1 font-semibold text-foreground underline underline-offset-4 hover:text-accent";

  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      Photo shows {colours[0]!.name}. See the other colours in our{" "}
      {videoUrl ? (
        <a href={videoUrl} target="_blank" rel="noopener noreferrer" className={link}>
          video
        </a>
      ) : (
        <>
          <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" className={link}>
            <InstagramIcon className="size-3.5" /> Instagram
          </a>{" "}
          or{" "}
          <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" className={link}>
            <FacebookIcon className="size-3.5" /> Facebook
          </a>{" "}
          videos
        </>
      )}
      .
    </p>
  );
}
