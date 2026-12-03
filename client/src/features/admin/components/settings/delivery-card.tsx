"use client";

import { KATHMANDU_VALLEY_DISTRICTS, type DeliverySettings } from "@clothing-store/shared";
import type { ChangeEvent } from "react";
import { Card, Toggle } from "@/components/admin/ui";
import { Input } from "@/components/ui/input";
import { chargeText, valleyChargeText } from "@/features/store/lib/delivery-text";
import type { DeliveryForm, Errors } from "../../lib/settings-form";

type TextKey = Exclude<keyof DeliveryForm, "freeDelivery">;

/**
 * Settings › Delivery & payment: what delivery costs and how long it takes, for Kathmandu Valley
 * and the rest of Nepal, and free valley delivery over an amount. Saved as the admin edits;
 * new orders are charged the new fees straight away.
 */
export function DeliveryCard({
  form,
  errors,
  preview,
  onChange,
  onBlur,
}: {
  form: DeliveryForm;
  /** Problems to show, by box. */
  errors: Errors;
  /** What the shop shows now (the saved values, with any box being fixed left as it was). */
  preview: DeliverySettings;
  onChange: (next: DeliveryForm, options?: { now?: boolean }) => void;
  onBlur: (key: TextKey) => void;
}) {
  const box = (key: TextKey) => ({
    name: key,
    value: form[key],
    error: errors[key],
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange({ ...form, [key]: event.target.value }),
    onBlur: () => onBlur(key),
  });
  const rupees = { inputMode: "numeric" as const, leading: <span className="text-sm">Rs.</span>, autoComplete: "off" };

  return (
    <Card title="Delivery" description="What customers pay for delivery, and how long it takes. New orders use these straight away.">
      <div className="grid gap-6">
        <section aria-labelledby="valley-delivery" className="grid gap-3">
          <div>
            <h3 id="valley-delivery" className="text-sm font-semibold">
              Kathmandu Valley
            </h3>
            <p className="text-xs text-muted-foreground">{KATHMANDU_VALLEY_DISTRICTS.join(", ")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Delivery fee" {...rupees} {...box("insideValleyFee")} />
            <Input label="Delivery time" placeholder="1 to 2 working days" {...box("insideValleyTime")} />
          </div>
        </section>

        <section aria-labelledby="nepal-delivery" className="grid gap-3 border-t border-border pt-5">
          <div>
            <h3 id="nepal-delivery" className="text-sm font-semibold">
              Rest of Nepal
            </h3>
            <p className="text-xs text-muted-foreground">Every other district</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Delivery fee" {...rupees} {...box("outsideValleyFee")} />
            <Input label="Delivery time" placeholder="3 to 5 working days" {...box("outsideValleyTime")} />
          </div>
        </section>

        <section aria-label="Free delivery" className="grid gap-4 border-t border-border pt-5">
          <Toggle
            label="Free delivery in Kathmandu Valley"
            description="For valley orders at or above an amount you choose."
            checked={form.freeDelivery}
            onChange={(on) => onChange({ ...form, freeDelivery: on }, { now: true })}
          />
          {form.freeDelivery && (
            <div className="sm:w-1/2 sm:pr-2">
              <Input label="Free on orders of" hint="The cart total before delivery." {...rupees} {...box("freeInsideValleyOver")} />
            </div>
          )}
        </section>

        <p className="rounded-sm bg-surface px-4 py-3 text-xs leading-relaxed">
          <span className="font-semibold">Customers see: </span>
          Kathmandu Valley: {preview.insideValleyTime}, {valleyChargeText(preview)}. Rest of Nepal: {preview.outsideValleyTime},{" "}
          {chargeText(preview.outsideValleyFee)}.
        </p>
      </div>
    </Card>
  );
}
