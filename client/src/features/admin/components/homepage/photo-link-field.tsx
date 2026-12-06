"use client";

import { isPhotoUrl } from "@clothing-store/shared";
import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { resizable } from "@/lib/images";

/**
 * A homepage photo link, with a small preview of the photo. Warns when the link isn't a full
 * https:// link or a photo on this site, or doesn't open a photo (the link of the page a photo
 * is on, say). Publishing still works: the shop shows the link as it is.
 */
export function PhotoLinkField({
  label,
  value,
  onChange,
  placeholder,
  labelClassName = "text-sm",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  labelClassName?: string;
}) {
  const id = useId();
  // The last link that didn't open as a photo, so a typo in a pasted link gets noticed.
  const [broken, setBroken] = useState<string | null>(null);
  const link = value.trim();
  const preview = isPhotoUrl(link) && broken !== link ? link : null;
  const problem = !link
    ? null
    : !isPhotoUrl(link)
      ? "Use a full link starting with https://"
      : broken === link
        ? "This link doesn't open a photo. Use the link of the photo itself, not of the page it's on."
        : null;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="flex items-center gap-3">
        <div className="relative size-10 shrink-0 overflow-hidden rounded-md border border-border bg-surface">
          {preview ? (
            <Image
              key={preview}
              src={preview}
              alt=""
              fill
              sizes="40px"
              unoptimized={!resizable(preview)}
              onError={() => setBroken(preview)}
              className="object-cover"
            />
          ) : (
            <span className="grid size-full place-items-center text-subtle-foreground">
              <ImageOff className="size-4" />
            </span>
          )}
        </div>
        <input
          id={id}
          inputMode="url"
          spellCheck={false}
          className={cn(
            "h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm",
            problem && "border-danger",
          )}
          value={value}
          placeholder={placeholder}
          maxLength={2048}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-xs font-semibold text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
