import { ORDER_SOURCE_LABELS, ORDER_STATUS_LABELS, PAYMENT_METHODS, type DeliveryZone, type OrderSource, type OrderStatus } from "@clothing-store/shared";
import type { PillTone } from "@/components/admin/ui";

export const orderStatusLabel = (status: OrderStatus) => ORDER_STATUS_LABELS[status];

export const orderStatusTone = (status: OrderStatus): PillTone =>
  ({ PENDING: "amber", CONFIRMED: "violet", SHIPPED: "violet", DELIVERED: "green", CANCELLED: "red" } as const)[status];

/** What the button says for moving an order to this status. */
export const ORDER_ACTION_LABELS: Record<OrderStatus, string> = {
  PENDING: "Mark as new",
  CONFIRMED: "Confirm order",
  SHIPPED: "Mark shipped",
  DELIVERED: "Mark delivered",
  CANCELLED: "Cancel order",
};

/** The progress bar on the order page (Cancelled is shown separately). */
export const ORDER_STEPS: OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

export const paymentLabel = (method: string) => PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;

/** Where an order goes, short enough for a list. */
export const zoneLabel = (zone: DeliveryZone) => (zone === "INSIDE_VALLEY" ? "Inside Valley" : "Outside Valley");

/** Where an order came from, e.g. "WhatsApp". */
export const orderSourceLabel = (source: OrderSource) => ORDER_SOURCE_LABELS[source];

// The store is in Nepal, so times are shown in Nepal time whatever the admin's computer says.
const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kathmandu",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** e.g. "1 Dec 2026, 10:42 am" */
export const formatOrderDate = (iso: string) => dateTime.format(new Date(iso)).replace(" at ", ", ");

/** A Nepal mobile number (98XXXXXXXX) as a wa.me link, to message the customer. */
export const customerWhatsApp = (phone: string) => `https://wa.me/977${phone.replace(/\D/g, "").replace(/^977/, "")}`;
