import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import type { BrandStorySection } from "../../models/homepage.model";

export function BrandStory({ section }: { section: BrandStorySection }) {
  return (
    <section aria-labelledby={`${section.id}-title`} className="bg-editorial-soft">
      <div className="container-page section-y mx-auto max-w-2xl text-center">
        <p className="eyebrow text-editorial">{section.eyebrow}</p>
        <h2 id={`${section.id}-title`} className="heading-display mt-3 text-display-md">
          {section.heading}
        </h2>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{section.body}</p>
        {section.cta && (
          <Link href={section.cta.href} className={buttonClasses({ variant: "secondary", className: "mt-7" })}>
            {section.cta.label}
          </Link>
        )}
      </div>
    </section>
  );
}
