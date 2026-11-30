import { cn } from "@/lib/cn";
import { discountPercent, formatNPR } from "@/lib/money";

type PriceProps = {
  sellingPrice: number;
  originalPrice?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizes = {
  sm: "text-[0.8125rem] sm:text-sm",
  md: "text-[0.9375rem]",
  lg: "text-xl",
};

/** Selling price, struck-through original price and discount label, in NPR. */
export function Price({ sellingPrice, originalPrice, size = "sm", className }: PriceProps) {
  const discount = discountPercent(sellingPrice, originalPrice);
  return (
    <p className={cn("tabular flex flex-wrap items-baseline gap-x-2 gap-y-0.5", sizes[size], className)}>
      <span className={cn("font-bold", discount > 0 && "text-sale")}>
        {discount > 0 && <span className="sr-only">Sale price </span>}
        {formatNPR(sellingPrice)}
      </span>
      {discount > 0 && (
        <>
          <s className="text-[0.85em] font-medium text-muted-foreground decoration-1">
            <span className="sr-only">Original price </span>
            {formatNPR(originalPrice!)}
          </s>
          <span className="text-[0.8em] font-bold text-sale">-{discount}%</span>
        </>
      )}
    </p>
  );
}
