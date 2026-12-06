import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { aboutPage } from "@/config/pages.config";
import { IMAGES } from "@/constants/images";
import { ROUTES } from "@/constants/routes";
import { resizable } from "@/lib/images";

export const metadata: Metadata = { title: "About us", description: aboutPage.intro, alternates: { canonical: ROUTES.about } };

export default function AboutPage() {
  return (
    <div className="pb-16 lg:pb-24">
      <section className="container-page grid gap-8 pt-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pt-14">
        <div className="lg:col-span-6">
          <p className="eyebrow text-editorial">{aboutPage.eyebrow}</p>
          <h1 className="heading-display mt-3 text-display-lg">{aboutPage.title}</h1>
          <p className="mt-5 max-w-lg text-[0.9375rem] leading-relaxed text-muted-foreground lg:text-base">{aboutPage.intro}</p>
        </div>
        <div className="relative aspect-[4/5] overflow-hidden bg-surface lg:col-span-6">
          <Image src={IMAGES.campaigns.festiveEdit} alt="Festive wear from the collection" fill sizes="(min-width: 1024px) 45vw, 100vw" unoptimized={!resizable(IMAGES.campaigns.festiveEdit)} className="object-cover" priority />
        </div>
      </section>

      <section aria-label="In numbers" className="container-page mt-12 lg:mt-20">
        <dl className="grid grid-cols-3 divide-x divide-border border-y border-border">
          {aboutPage.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse px-3 py-6 text-center lg:py-8">
              <dt className="mt-1 text-xs text-muted-foreground lg:text-sm">{stat.label}</dt>
              <dd className="heading-display text-display-sm">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container-page mt-12 grid gap-10 lg:mt-20 lg:grid-cols-3">
        {aboutPage.sections.map((section) => (
          <div key={section.heading}>
            <h2 className="heading-display text-2xl">{section.heading}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
          </div>
        ))}
      </section>

      <div className="container-page mt-12 flex flex-wrap gap-3 lg:mt-16">
        <Link href={ROUTES.shop} className={buttonClasses()}>
          Shop the collection
        </Link>
        <Link href={ROUTES.contact} className={buttonClasses({ variant: "secondary" })}>
          Get in touch
        </Link>
      </div>
    </div>
  );
}
