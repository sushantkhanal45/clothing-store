import { LOW_STOCK_AT, PRODUCT_STATUS_LABELS, type ProductAvailability } from "@clothing-store/shared";
import type { PillTone } from "@/components/admin/ui";

export const productStatusLabel = (status: ProductAvailability) => PRODUCT_STATUS_LABELS[status].label;

export function productStatusTone(status: ProductAvailability): PillTone {
  switch (status) {
    case "ACTIVE":
      return "green";
    case "COMING_SOON":
      return "violet";
    case "OUT_OF_STOCK":
      return "red";
    case "DRAFT":
      return "amber";
    case "ARCHIVED":
      return "grey";
  }
}

/** "12 in stock · 1 sold out · 2 low" for a product row, as plain text. */
export function stockSummary({ totalStock, soldOut, lowStock }: { totalStock: number; soldOut: number; lowStock: number }) {
  const parts = [`${totalStock.toLocaleString("en-IN")} in stock`];
  if (soldOut) parts.push(`${soldOut} sold out`);
  if (lowStock) parts.push(`${lowStock} low`);
  return parts.join(" · ");
}

/** Colour for one size/colour's stock number. */
export const stockTone = (stock: number) => (stock === 0 ? "text-danger" : stock <= LOW_STOCK_AT ? "text-sale" : undefined);
