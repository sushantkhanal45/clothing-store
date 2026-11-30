import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";

export function ComingSoonView() {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <p className="eyebrow text-editorial">In progress</p>
        <h1 className="heading-display mt-3 text-display-md">This page is on its way</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
          We&apos;re still building this part of the store. In the meantime, the homepage has our latest pieces.
        </p>
        <Link href={ROUTES.home} className={buttonClasses({ className: "mt-7" })}>
          Back to homepage
        </Link>
      </div>
    </div>
  );
}
