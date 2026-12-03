"use client";

import { PAYMENT_METHODS, type PaymentMethod } from "@clothing-store/shared";
import { Card, Toggle } from "@/components/admin/ui";

const WHAT_HAPPENS: Record<PaymentMethod, string> = {
  cod: "Customers pay in cash when the order arrives.",
  esewa: "Customers pay after you confirm the order and send your eSewa details.",
  khalti: "Customers pay after you confirm the order and send your Khalti details.",
};

/**
 * Settings › Delivery & payment: the ways customers can choose to pay at checkout.
 * Saved as soon as a switch changes; at least one stays on.
 */
export function PaymentCard({ methods, onChange }: { methods: PaymentMethod[]; onChange: (method: PaymentMethod, on: boolean) => void }) {
  const lastOne = methods.length === 1;
  return (
    <Card title="Ways to pay" description="What customers can choose at checkout. A way you turn off disappears from the shop straight away.">
      <ul className="grid divide-y divide-border">
        {PAYMENT_METHODS.map((method) => {
          const on = methods.includes(method.value);
          return (
            <li key={method.value} className="py-3.5 first:pt-0 last:pb-0">
              <Toggle
                label={method.label}
                description={on && lastOne ? `${WHAT_HAPPENS[method.value]} Keep at least one way to pay on.` : WHAT_HAPPENS[method.value]}
                checked={on}
                disabled={on && lastOne}
                onChange={(next) => onChange(method.value, next)}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
