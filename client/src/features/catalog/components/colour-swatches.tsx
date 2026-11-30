import type { ProductColour } from "../models/product.model";

const MAX_VISIBLE = 4;

/** Compact colour indicators for product cards. */
export function ColourSwatches({ colours }: { colours: ProductColour[] }) {
  if (colours.length === 0) return null;
  const visible = colours.slice(0, MAX_VISIBLE);
  const hidden = colours.length - visible.length;

  return (
    <div className="flex items-center gap-1.5">
      <span className="sr-only">Available in {colours.map((colour) => colour.name).join(", ")}</span>
      {visible.map((colour) => (
        <span
          key={colour.name}
          aria-hidden="true"
          title={colour.name}
          className="size-3 rounded-full ring-1 ring-black/12 ring-inset"
          style={{ backgroundColor: colour.hex }}
        />
      ))}
      {hidden > 0 && (
        <span aria-hidden="true" className="text-2xs font-medium text-muted-foreground">
          +{hidden}
        </span>
      )}
    </div>
  );
}
