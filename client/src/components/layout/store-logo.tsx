import Link from "next/link";
import { cn } from "@/lib/cn";

/** Wordmark fallback until a store uploads its logo through the media library. */
export function StoreLogo({ name, href, className }: { name: string; href: string; className?: string }) {
  return (
    <Link href={href} className={cn("heading-display inline-flex items-baseline text-[1.375rem] leading-none font-semibold tracking-[-0.02em] lg:text-[1.625rem]", className)}>
      {name}
      <span aria-hidden="true" className="ml-0.5 text-accent">.</span>
    </Link>
  );
}
