import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <p className="eyebrow text-muted-foreground">404</p>
        <h1 className="heading-display mt-3 text-display-md">We couldn&apos;t find that page</h1>
        <p className="mt-3 text-[0.9375rem] text-muted-foreground">The link may be out of date, or the product may no longer be available.</p>
        <Link href={ROUTES.home} className={buttonClasses({ className: "mt-7" })}>
          Go to homepage
        </Link>
      </div>
    </div>
  );
}
