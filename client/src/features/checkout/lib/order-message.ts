import { formatNPR } from "@/lib/money";
import { DELIVERY_ZONE_LABELS, PAYMENT_METHODS, type PlacedOrder } from "@clothing-store/shared";

const NEWLINE = String.fromCharCode(10);

/** Plain-text order summary for the store's WhatsApp chat. */
export function buildOrderMessage(order: PlacedOrder, storeName: string): string {
  const { customer } = order;
  const payment = PAYMENT_METHODS.find((method) => method.value === customer.paymentMethod)?.label ?? customer.paymentMethod;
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
    `Address: ${customer.address}`,
    `Area: ${DELIVERY_ZONE_LABELS[customer.zone]}`,
    `Payment: ${payment}`,
  ];
  return lines.join(NEWLINE);
}
