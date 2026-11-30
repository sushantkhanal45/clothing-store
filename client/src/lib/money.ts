// Nepal uses South Asian digit grouping (1,00,000), which the en-IN locale provides.
const npr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Formats an NPR amount for display, e.g. 245000 → "Rs. 2,45,000". */
export function formatNPR(amount: number): string {
  return `Rs. ${npr.format(Math.round(amount))}`;
}

/** Whole-number discount percentage, or 0 when there is no real discount. */
export function discountPercent(sellingPrice: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= sellingPrice) return 0;
  return Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
}
