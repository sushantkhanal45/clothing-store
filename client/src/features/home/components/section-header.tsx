import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion/scroll-reveal";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

type SectionHeaderProps = {
  id: string;
  heading: string;
  eyebrow?: string;
  badge?: string;
  viewAll?: { label: string; href: string };
  className?: string;
};

export function SectionHeader({ id, heading, eyebrow, badge, viewAll, className }: SectionHeaderProps) {
  return (
    <Reveal className={cn("mb-5 flex items-end justify-between gap-4 lg:mb-7", className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-2 text-muted-foreground">{eyebrow}</p>}
        <div className="flex items-center gap-3">
          <h2 id={id} className="heading-display text-display-sm">
            {heading}
          </h2>
          {badge && <Badge tone="sale">{badge}</Badge>}
        </div>
      </div>
      {viewAll && (
        <Link
          href={viewAll.href}
          className="group inline-flex shrink-0 items-center gap-1.5 pb-1 text-[0.8125rem] font-semibold underline decoration-border-strong decoration-1 underline-offset-[6px] transition-colors hover:decoration-foreground"
        >
          {viewAll.label}
          <span className="sr-only"> {heading.toLowerCase()}</span>
          <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </Reveal>
  );
}
