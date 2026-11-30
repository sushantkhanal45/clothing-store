import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "new" | "sale" | "bestseller" | "soon" | "muted" | "accent";

const tones: Record<BadgeTone, string> = {
  new: "bg-background text-foreground",
  sale: "bg-sale-surface text-sale-foreground",
  bestseller: "bg-editorial text-editorial-foreground",
  soon: "bg-foreground text-background",
  muted: "bg-surface text-muted-foreground",
  accent: "bg-accent text-accent-foreground",
};

/** Small uppercase product label: New, Sale, Bestseller, Coming soon. */
export function Badge({ tone = "muted", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-xs px-1.5 text-[0.625rem] font-bold uppercase leading-none tracking-[0.08em]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
