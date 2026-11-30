import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { GarmentComposition } from "@/features/catalog/components/garment-art";
import { getProductsByIds } from "@/features/catalog/services/catalog.service";
import { cn } from "@/lib/cn";
import { formatNPR } from "@/lib/money";
import type { HeroSection as HeroConfig } from "../../models/homepage.model";

const visualTones = {
  editorial: "bg-editorial text-editorial-foreground",
  inverse: "bg-inverse text-inverse-foreground",
  surface: "bg-surface-strong text-foreground",
};

export async function HeroSection({ section }: { section: HeroConfig }) {
  const [spotlight] = section.spotlightProductId ? await getProductsByIds([section.spotlightProductId]) : [];

  return (
    <section aria-labelledby={`${section.id}-title`} className="lg:container-page lg:pt-5">
      <div className="grid bg-surface lg:grid-cols-12">
        {/* Visual */}
        <div className={cn("relative aspect-[4/5] overflow-hidden sm:aspect-[16/11] lg:col-span-7 lg:aspect-auto lg:min-h-[36rem]", visualTones[section.tone])}>
          {section.media.desktopUrl || section.media.mobileUrl ? (
            <picture>
              {section.media.desktopUrl && <source media="(min-width: 1024px)" srcSet={section.media.desktopUrl} />}
              <Image src={(section.media.mobileUrl ?? section.media.desktopUrl)!} alt={section.media.alt} fill priority sizes="(min-width:1024px) 58vw, 100vw" className="object-cover" />
            </picture>
          ) : (
            <div role="img" aria-label={section.media.alt} className="absolute inset-0">
              <GarmentComposition items={section.media.art ?? []} scale={0.86} />
            </div>
          )}

          {spotlight && (
            <Link
              href={`/products/${spotlight.slug}`}
              className="group absolute right-3 bottom-3 flex max-w-[15rem] items-center gap-3 bg-background/95 py-2.5 pr-3 pl-3.5 text-foreground backdrop-blur-sm transition-colors hover:bg-background lg:right-6 lg:bottom-6"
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
        <div className="flex flex-col justify-center px-4 py-8 sm:px-8 sm:py-10 lg:col-span-5 lg:px-12 xl:px-16">
          <p className="eyebrow text-editorial">{section.eyebrow}</p>
          <h1 id={`${section.id}-title`} className="heading-display mt-3 text-display-lg text-balance">
            {section.title}
          </h1>
          <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-muted-foreground">{section.subtitle}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={section.primaryCta.href} className={buttonClasses({ size: "lg", className: "max-sm:w-full" })}>
              {section.primaryCta.label}
            </Link>
            {section.secondaryCta && (
              <Link href={section.secondaryCta.href} className={buttonClasses({ variant: "link", className: "text-sm" })}>
                {section.secondaryCta.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
