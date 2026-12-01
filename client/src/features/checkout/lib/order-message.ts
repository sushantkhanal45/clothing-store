import { formatNPR } from "@/lib/money";
import type { PlacedOrder } from "@clothing-store/shared";

const NEWLINE = String.fromCharCode(10);

/** Plain-text order summary for the store's WhatsApp chat. */
export function buildOrderMessage(order: PlacedOrder, storeName: string): string {
  const { customer } = order;
  const lines = [
    `Hi ${storeName}! I just placed order ${order.orderNumber}.`,
    "",
    ...order.items.map((item) => `• ${item.name} (${item.colour}, ${item.size}) × ${item.quantity}: ${formatNPR(item.unitPrice * item.quantity)}`),
    "",
    `Subtotal: ${formatNPR(order.subtotal)}`,
    `Delivery: ${order.deliveryFee === 0 ? "Free" : formatNPR(order.deliveryFee)}`,
    `Total: ${formatNPR(order.total)}`,
    "",
    `Name: ${customer.fullName}`,
    `Phone: ${customer.phone}`,
    `Address: ${formatAddress(order)}`,
  ];
  return lines.join(NEWLINE);
}

export function formatAddress(order: PlacedOrder): string {
  const { customer: c } = order;
  // Shoppers often type "near …" themselves (the field's hint suggests it), so don't double it.
  const landmark = c.landmark && (/^near\b/i.test(c.landmark) ? c.landmark : `near ${c.landmark}`);
  return [c.tole, `${c.municipality}-${c.ward}`, c.district, `${c.province} Province`, landmark]
    .filter(Boolean)
    .join(", ");
}

