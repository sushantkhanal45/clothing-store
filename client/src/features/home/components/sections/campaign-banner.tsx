import Link from "next/link";
import { Reveal } from "@/components/motion/scroll-reveal";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { CampaignBannerSection } from "../../models/homepage.model";
import { CampaignVisual } from "../campaign-visual";

const tones = {
  inverse: { block: "bg-inverse text-inverse-foreground", stage: "bg-white/[0.04]" },
  editorial: { block: "bg-editorial text-editorial-foreground", stage: "bg-black/[0.06]" },
};

/** Full-width seasonal/promotional campaign. Copy, label and CTA all come from configuration. */
export function CampaignBanner({ section }: { section: CampaignBannerSection }) {
  const tone = tones[section.tone];
  return (
    <section aria-labelledby={`${section.id}-title`} className="lg:container-page lg:py-4">
      <div className={cn("grid overflow-hidden md:grid-cols-2", tone.block)}>
        <Reveal variant="stagger" className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14 lg:py-16">
          <div className="flex items-center gap-3">
            {section.label && <Badge tone="sale">{section.label}</Badge>}
            <p className="eyebrow opacity-70">{section.eyebrow}</p>
          </div>
          <h2 id={`${section.id}-title`} className="heading-display mt-4 text-display-md text-balance">
            {section.heading}
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed opacity-75">{section.body}</p>
          <Link href={section.cta.href} className={buttonClasses({ variant: "inverse", className: "mt-7 self-start" })}>
            {section.cta.label}
          </Link>
        </Reveal>
        <Reveal variant="unveil" className={cn("relative overflow-hidden aspect-[4/3] md:aspect-auto md:min-h-[24rem]", tone.stage)}>
          <CampaignVisual media={section.media} sizes="(min-width: 768px) 50vw, 100vw" artScale={0.82} />
        </Reveal>
      </div>
    </section>
  );
}
