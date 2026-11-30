import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { inputClasses } from "./input";

type TextareaProps = ComponentProps<"textarea"> & { label: string; hint?: string; error?: string };

export function Textarea({ label, hint, error, className, id, ...props }: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const describedBy = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={textareaId} className="text-xs font-semibold text-foreground">
        {label}
      </label>
      <textarea
        id={textareaId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(inputClasses, "h-auto min-h-24 resize-y py-3", className)}
        {...props}
      />
      {error ? (
        <p id={`${textareaId}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${textareaId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
