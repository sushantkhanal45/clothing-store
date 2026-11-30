import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputClasses =
  "h-11 w-full rounded-xs border border-border-strong bg-background px-3.5 text-[0.9375rem] text-foreground placeholder:text-subtle-foreground transition-colors hover:border-foreground/50 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/25 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60 aria-invalid:border-danger";

// ComponentProps includes `ref` (React 19), so form libraries can register the input.
type InputProps = ComponentProps<"input"> & {
  label?: string;
  hint?: string;
  error?: string;
  leading?: ReactNode;
};

/**
 * Text input with optional label, hint and error. 15px text avoids iOS zoom-on-focus
 * while staying compact. Errors are linked with aria-describedby.
 */
export function Input({ label, hint, error, leading, className, id, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="grid gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold text-foreground">
          {label}
        </label>
      )}
      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted-foreground [&_svg]:size-4">
            {leading}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputClasses, Boolean(leading) && "pl-10", className)}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
