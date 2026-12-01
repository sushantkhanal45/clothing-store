"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClasses } from "@/components/ui/button";

/**
 * Shown instead of a page that failed to load, most often because the API or its
 * database is down. The header, footer and navigation stay usable.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const message = error instanceof Error ? error.message : null;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <h1 className="heading-display text-display-sm">We can&apos;t load the shop right now</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Something went wrong on our side. Please try again in a moment. Your cart is saved.
        </p>
        {isDev && message && (
          <p className="mt-4 rounded-xs bg-surface p-3 text-left text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Developer note:</span> {message}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => retry()}>
            <RefreshCw className="size-4" /> Try again
          </Button>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>
            Go to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
