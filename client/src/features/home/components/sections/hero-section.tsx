import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { GarmentComposition } from "@/features/catalog/components/garment-art";
import { getProductsByIds } from "@/features/catalog/services/catalog.service";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import type { HeroSection as HeroConfig } from "../../models/homepage.model";

/**
 * Per-tone colours. On mobile/tablet the copy sits on the visual, so it takes the
 * visual's colours plus a gradient; on desktop it moves to its own ivory panel.
 */
const tones = {
  editorial: {
    visual: "bg-editorial text-editorial-foreground",
    overlay: "max-lg:bg-gradient-to-t max-lg:from-editorial max-lg:from-55% max-lg:to-transparent max-lg:text-editorial-foreground",
    lightCopy: true,
  },
  inverse: {
    visual: "bg-inverse text-inverse-foreground",
    overlay: "max-lg:bg-gradient-to-t max-lg:from-inverse max-lg:from-55% max-lg:to-transparent max-lg:text-inverse-foreground",
    lightCopy: true,
  },
  surface: {
    visual: "bg-surface-strong text-foreground",
    overlay: "max-lg:bg-gradient-to-t max-lg:from-surface-strong max-lg:from-55% max-lg:to-transparent max-lg:text-foreground",
    lightCopy: false,
  },
};

export async function HeroSection({ section }: { section: HeroConfig }) {
  const [spotlight] = section.spotlightProductId ? await getProductsByIds([section.spotlightProductId]) : [];
  const tone = tones[section.tone];

  return (
    <section aria-labelledby={`${section.id}-title`} className="lg:container-page lg:pt-5">
      {/* Below lg the visual and copy share one grid cell, so the copy overlays the visual. */}
      <div className="grid bg-surface lg:grid-cols-12">
        {/* Visual */}
        <div
          className={cn(
            "relative aspect-[4/5] overflow-hidden max-lg:col-start-1 max-lg:row-start-1 sm:aspect-[16/10] lg:col-span-7 lg:aspect-auto lg:min-h-[36rem]",
            tone.visual,
          )}
        >
          {section.media.desktopUrl || section.media.mobileUrl ? (
            <picture>
              {section.media.desktopUrl && <source media="(min-width: 1024px)" srcSet={section.media.desktopUrl} />}
              <Image src={(section.media.mobileUrl ?? section.media.desktopUrl)!} alt={section.media.alt} fill priority sizes="(min-width:1024px) 58vw, 100vw" className="object-cover" />
            </picture>
          ) : (
            // Garments sit in the top part on mobile, leaving room for the overlaid copy.
            <div role="img" aria-label={section.media.alt} className="absolute inset-x-0 top-0 bottom-[40%] sm:bottom-[30%] lg:bottom-0">
              <GarmentComposition items={section.media.art ?? []} scale={0.86} />
            </div>
          )}

          {spotlight && (
            <Link
              href={`/products/${spotlight.slug}`}
              className="group absolute top-3 right-3 z-20 flex max-w-[13rem] max-sm:hidden items-center gap-3 bg-background/95 py-2 pr-2.5 pl-3 text-foreground backdrop-blur-sm transition-colors hover:bg-background lg:top-auto lg:right-6 lg:bottom-6 lg:max-w-[15rem] lg:py-2.5 lg:pr-3 lg:pl-3.5"
            >
              <span className="min-w-0">
                <span className="eyebrow block text-muted-foreground">In the campaign</span>
                <span className="block truncate text-[0.8125rem] font-semibold">{spotlight.name}</span>
                <span className="tabular block text-[0.8125rem]">{formatNPR(spotlight.sellingPrice)}</span>
              </span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>

        {/* Copy */}
        <div
          className={cn(
            "relative z-10 flex flex-col justify-end px-4 pt-20 pb-6 max-lg:col-start-1 max-lg:row-start-1 max-lg:self-end sm:px-8 sm:pb-8",
            "lg:col-span-5 lg:justify-center lg:px-12 lg:py-0 xl:px-16",
            tone.overlay,
          )}
        >
          <p className="eyebrow opacity-80 lg:text-editorial lg:opacity-100">{section.eyebrow}</p>
          <h1 id={`${section.id}-title`} className="heading-display mt-2 text-display-lg text-balance lg:mt-3">
            {section.title}
          </h1>
          <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed opacity-85 max-[399px]:hidden lg:mt-4 lg:text-muted-foreground lg:opacity-100">
            {section.subtitle}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-7">
            <Link
              href={section.primaryCta.href}
              className={buttonClasses({
                size: "lg",
                // Light button on dark visuals (mobile); the standard black button on desktop's ivory panel.
                className: cn(tone.lightCopy && "max-lg:bg-background max-lg:text-foreground max-lg:hover:bg-surface"),
              })}
            >
              {section.primaryCta.label}
            </Link>
            {section.secondaryCta && (
              <Link
                href={section.secondaryCta.href}
                className={buttonClasses({ variant: "link", className: "text-sm max-lg:text-current" })}
              >
                {section.secondaryCta.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
