import Image, { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { GarmentComposition } from "@/features/catalog/components/garment-art";
import { cn } from "@/lib/cn";
import { resizable } from "@/lib/images";
import type { CampaignMedia } from "../models/homepage.model";

type CampaignVisualProps = {
  media: CampaignMedia;
  /** Responsive `sizes` hint for the photo. */
  sizes: string;
  priority?: boolean;
  /** Scale of the drawn fallback composition. */
  artScale?: number;
  /** Extra classes for the drawn fallback's area (e.g. to leave room for overlaid copy). */
  artClassName?: string;
  /** Media query from which the desktop photo is used (when both crops exist). */
  desktopFrom?: string;
  /** Overlays positioned over the visual in percentages (e.g. shop-the-look hotspots). */
  children?: ReactNode;
  className?: string;
};

/**
 * Fills its positioned parent with the campaign photo, or the drawn garment
 * composition when no photo is set. With both desktop and mobile photos, each
 * device downloads only its own crop (art direction via <picture>).
 */
export function CampaignVisual({ media, sizes, priority, artScale, artClassName, desktopFrom = "(min-width: 1024px)", children, className }: CampaignVisualProps) {
  const desktop = media.desktopUrl;
  const mobile = media.mobileUrl;
  const src = desktop || mobile;
  // Which part of the photo survives the crop (centre by default).
  const focus = media.focus ? { objectPosition: media.focus } : undefined;

  if (!src) {
    return (
      <div role="img" aria-label={media.alt} className={cn("absolute inset-0", artClassName, className)}>
        <GarmentComposition items={media.art ?? []} scale={artScale}>
          {children}
        </GarmentComposition>
      </div>
    );
  }

  const photo =
    desktop && mobile ? (
      <ArtDirectedPhoto desktop={desktop} mobile={mobile} desktopFrom={desktopFrom} alt={media.alt} sizes={sizes} priority={priority} focus={media.focus} />
    ) : (
      <Image src={src} alt={media.alt} fill sizes={sizes} priority={priority} unoptimized={!resizable(src)} className="object-cover" style={focus} />
    );

  return (
    <div className={cn("absolute inset-0", className)}>
      {photo}
      {children && <div className="absolute inset-0">{children}</div>}
    </div>
  );
}

function ArtDirectedPhoto({ desktop, mobile, desktopFrom, alt, sizes, priority, focus }: { desktop: string; mobile: string; desktopFrom: string; alt: string; sizes: string; priority?: boolean; focus?: string }) {
  const common = { alt, sizes, fill: true, priority };
  const { props: desktopProps } = getImageProps({ ...common, src: desktop, unoptimized: !resizable(desktop) });
  const { props: mobileProps } = getImageProps({ ...common, src: mobile, unoptimized: !resizable(mobile) });
  const { srcSet: mobileSrcSet, style, ...rest } = mobileProps;

  // A photo shown as it is has no srcSet (one size only), so its <source> offers the photo itself.
  // Each <source> needs `sizes` to pick the right width: without it the browser assumes the full screen.
  return (
    <picture>
      <source media={desktopFrom} srcSet={desktopProps.srcSet ?? desktopProps.src} sizes={sizes} />
      <source srcSet={mobileSrcSet ?? rest.src} sizes={sizes} />
      {/* Art direction needs a plain <img> inside <picture> (Next.js docs: getImageProps). alt is in the spread props. */}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img {...rest} style={focus ? { ...style, objectPosition: focus } : style} className="object-cover" />
    </picture>
  );
}
