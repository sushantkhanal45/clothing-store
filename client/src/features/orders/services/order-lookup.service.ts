import type { OrderLookup, OrderLookupInput } from "@clothing-store/shared";

/** Why a lookup failed, with a message to show the shopper. `field` is set when one input is wrong. */
export class OrderLookupError extends Error {
  constructor(
    message: string,
    public readonly field?: "orderNumber" | "phone",
  ) {
    super(message);
    this.name = "OrderLookupError";
  }
}

type ErrorBody = { error?: { message?: string; details?: { path?: (string | number)[]; message?: string }[] } };

/**
 * POST /api/v1/orders/lookup (forwarded to Express by next.config.ts). Both the order number
 * and the phone must match; otherwise the API answers 404 without saying which was wrong.
 */
export async function lookupOrder(input: OrderLookupInput): Promise<OrderLookup> {
  let response: Response;
  try {
    response = await fetch("/api/v1/orders/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
  } catch {
    throw new OrderLookupError("We couldn't reach the shop. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as ({ order?: OrderLookup } & ErrorBody) | null;
  if (response.ok && body?.order) return body.order;

  const issue = response.status === 400 ? body?.error?.details?.[0] : undefined;
  const field = issue?.path?.[0];
  if (issue?.message && (field === "orderNumber" || field === "phone")) throw new OrderLookupError(issue.message, field);
  if (response.status === 404 || response.status === 429) throw new OrderLookupError(body?.error?.message ?? "We couldn't find that order.");
  throw new OrderLookupError("Something went wrong. Please try again in a moment.");
}
