import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import type { ProductSummary } from "@/features/catalog/models/product.model";
import { getProductsBySlugs } from "@/features/catalog/services/catalog.service";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import { heroSlideKey } from "../../lib/assign-section-products";
import type { HeroSection as HeroConfig, HeroSlide } from "../../models/homepage.model";
import { CampaignVisual } from "../campaign-visual";
import { HeroCarousel } from "../hero-carousel";
import { HeroCollage } from "../hero-collage";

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

/**
 * Hero height. Never the full screen: the next section's heading stays in view on first load
 * (phone, tablet and desktop), and it never gets so short that the copy doesn't fit. On desktop
 * it's a minimum: if a slide's copy needs more room, the picture grows with it.
 */
const HEIGHT =
  "h-[min(125vw,calc(100svh-16rem))] min-h-[22rem] sm:h-[min(62.5vw,calc(100svh-16rem))] lg:h-auto lg:min-h-[clamp(22rem,calc(100svh-23rem),38rem)]";

type SectionProducts = Record<string, ProductSummary[]>;

/** The homepage hero: a carousel of campaign slides (photo or product collage beside the copy). */
export async function HeroSection({ section, products }: { section: HeroConfig; products: SectionProducts }) {
  // A product collage with no products to show is left out.
  const slides = section.slides.filter((slide) => slide.visual.kind === "photo" || (products[heroSlideKey(section.id, slide.id)]?.length ?? 0) > 0);
  if (slides.length === 0) return null;

  const spotlightSlugs = slides.flatMap((slide) => (slide.spotlightProductSlug ? [slide.spotlightProductSlug] : []));
  const spotlights = spotlightSlugs.length > 0 ? await getProductsBySlugs(spotlightSlugs) : [];

  return (
    <HeroCarousel
      id={section.id}
      heading={section.heading}
      interval={section.interval}
      slides={slides.map((slide) => ({ name: slide.title, lightControls: tones[slide.tone].lightCopy }))}
    >
      {slides.map((slide, index) => (
        <HeroSlideView
          key={slide.id}
          slide={slide}
          first={index === 0}
          withControls={slides.length > 1}
          spotlight={spotlights.find((product) => product.slug === slide.spotlightProductSlug)}
          products={products[heroSlideKey(section.id, slide.id)] ?? []}
        />
      ))}
    </HeroCarousel>
  );
}

function HeroSlideView({
  slide,
  first,
  withControls,
  spotlight,
  products,
}: {
  slide: HeroSlide;
  first: boolean;
  withControls: boolean;
  spotlight?: ProductSummary;
  products: ProductSummary[];
}) {
  const tone = tones[slide.tone];
  // Each slide's title is a level-2 heading under the page's h1 (which only screen readers and search engines get).
  return (
    // Below lg the visual and copy share one grid cell, so the copy overlays the visual.
    <div className="grid lg:grid-cols-12">
      {/* Visual */}
      <div data-hero-visual className={cn("relative overflow-hidden max-lg:col-start-1 max-lg:row-start-1 lg:col-span-7", HEIGHT, tone.visual)}>
        <div data-hero-media className="absolute inset-0">
          {slide.visual.kind === "photo" ? (
            // Landscape crop from 640px (tablet frames are landscape); drawn garments leave room for overlaid copy on mobile.
            <CampaignVisual
              media={slide.visual.media}
              sizes="(min-width: 1024px) 58vw, 100vw"
              priority={first}
              desktopFrom="(min-width: 640px)"
              artScale={0.86}
              artClassName="bottom-[40%] sm:bottom-[30%] lg:bottom-0"
            />
          ) : (
            <HeroCollage products={products} priority={first} />
          )}
        </div>

        {spotlight && (
          <Link
            href={ROUTES.product(spotlight.slug)}
            className="group absolute right-6 bottom-6 z-20 flex max-w-[15rem] items-center gap-3 bg-background/95 py-2.5 pr-3 pl-3.5 text-foreground backdrop-blur-sm transition-colors hover:bg-background max-lg:hidden"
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

      {/* Copy. Its direct children come in one after another when the slide changes. */}
      <div
        data-hero-copy
        className={cn(
          "relative z-10 flex flex-col justify-end px-4 pt-20 pb-6 max-lg:col-start-1 max-lg:row-start-1 max-lg:self-end sm:px-8 sm:pb-8",
          "lg:col-span-5 lg:justify-center lg:px-12 lg:py-8 2xl:px-16",
          // Room for the slide controls along the bottom of the panel: their height plus a gap.
          withControls && "lg:pb-[4.5rem]",
          tone.overlay,
        )}
      >
        <p className="eyebrow opacity-80 lg:text-editorial lg:opacity-100">{slide.eyebrow}</p>
        {/* Smaller on short desktop screens, so the copy fits beside the picture. */}
        <h2 className="heading-display mt-2 text-display-lg text-balance lg:mt-3 lg:text-[length:min(var(--text-display-lg),6.8svh)]">{slide.title}</h2>
        <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed opacity-85 max-[399px]:hidden lg:mt-4 lg:text-muted-foreground lg:opacity-100">
          {slide.subtitle}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-7">
          <Link
            href={slide.primaryCta.href}
            className={buttonClasses({
              size: "lg",
              // Light button on dark visuals (mobile); the standard black button on desktop's ivory panel.
              className: cn(tone.lightCopy && "max-lg:bg-background max-lg:text-foreground max-lg:hover:bg-surface"),
            })}
          >
            {slide.primaryCta.label}
          </Link>
          {slide.secondaryCta && (
            <Link href={slide.secondaryCta.href} className={buttonClasses({ variant: "link", className: "text-sm max-lg:text-current" })}>
              {slide.secondaryCta.label}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
