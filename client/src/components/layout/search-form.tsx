import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

type SearchFormProps = {
  action: string;
  autoFocus?: boolean;
  className?: string;
  inputClassName?: string;
};

/**
 * Plain GET form to the store's search page: works before hydration and without JS.
 * Live suggestions and product previews layer on top in Phase 3.
 */
export function SearchForm({ action, autoFocus, className, inputClassName }: SearchFormProps) {
  return (
    <form action={action} role="search" className={cn("relative", className)}>
      <label htmlFor={autoFocus ? "search-mobile" : "search-desktop"} className="sr-only">
        Search products
      </label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={autoFocus ? "search-mobile" : "search-desktop"}
        name="q"
        type="search"
        autoComplete="off"
        autoFocus={autoFocus}
        enterKeyHint="search"
        placeholder="Search for kurta, jeans, sneakers…"
        className={cn(
          "h-11 w-full rounded-xs border border-transparent bg-surface pr-4 pl-10 text-[0.9375rem] text-foreground placeholder:text-muted-foreground transition-colors focus:border-foreground focus:bg-background focus:outline-none",
          inputClassName,
        )}
      />
    </form>
  );
}
