"use client";

import { AlertCircle, Check, CloudUpload, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AutosaveStatus } from "../../hooks/use-autosave";

/**
 * Where the Settings screen says whether changes are saved, since there's no Save button.
 * `blocked`: a box the admin edited needs fixing before it can be saved.
 */
export function SaveStatus({ status, blocked, onRetry, className }: { status: AutosaveStatus; blocked: boolean; onRetry: () => void; className?: string }) {
  const failed = status === "error";
  return (
    <div className={cn("flex h-11 shrink-0 items-center gap-1.5 text-xs font-semibold", className)}>
      <span role="status" className={cn("flex items-center gap-1.5", failed || blocked ? "text-danger" : "text-muted-foreground")}>
        {failed ? (
          <>
            <AlertCircle aria-hidden="true" className="size-4" /> Not saved
          </>
        ) : status === "saving" ? (
          <>
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Saving…
          </>
        ) : blocked ? (
          <>
            <AlertCircle aria-hidden="true" className="size-4" /> <span className="max-sm:sr-only">Not saved: fix the box in red</span>
            <span aria-hidden="true" className="sm:hidden">Not saved</span>
          </>
        ) : status === "saved" ? (
          <>
            <Check aria-hidden="true" className="size-4 text-success" /> <span className="max-sm:sr-only">All changes saved</span>
            <span aria-hidden="true" className="sm:hidden">Saved</span>
          </>
        ) : (
          <>
            <CloudUpload aria-hidden="true" className="size-4" /> <span className="max-sm:sr-only">Changes save automatically</span>
          </>
        )}
      </span>
      {failed && (
        <button type="button" onClick={onRetry} className="rounded-xs px-1.5 py-1 text-foreground underline underline-offset-4 hover:bg-background">
          Try again
        </button>
      )}
    </div>
  );
}
