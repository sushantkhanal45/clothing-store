import { storeSettings, type DeliverySettings } from "@clothing-store/shared";
import type { z, ZodType } from "zod";

/**
 * Helpers for the Settings screen, which saves each part (store details, delivery, ways to pay)
 * on its own as the admin edits it, without a Save button.
 */

/** Problems by field path ("contact.email"), the first one for each field. */
export type Errors = Record<string, string>;

export function errorsFrom(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Errors {
  const errors: Errors = {};
  for (const issue of issues) errors[issue.path.map(String).join(".")] ??= issue.message;
  return errors;
}

function getAt(value: unknown, path: string[]): unknown {
  return path.reduce<unknown>((current, key) => (current && typeof current === "object" ? (current as Record<string, unknown>)[key] : undefined), value);
}

function setAt(value: unknown, [key, ...rest]: string[], next: unknown): unknown {
  if (key === undefined) return next;
  const current = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { ...current, [key]: setAt(current[key], rest, next) };
}

/**
 * Checks one part of the settings before it's saved. A field that's wrong is put back to its
 * saved value, so everything else in the part can still be saved while the admin fixes it;
 * `errors` says what's wrong. `value` is null only if even that fails.
 */
export function checkPart<S extends ZodType>(schema: S, input: unknown, saved: unknown): { value: z.output<S> | null; errors: Errors } {
  const first = schema.safeParse(input);
  if (first.success) return { value: first.data, errors: {} };
  const errors = errorsFrom(first.error.issues);
  const repaired = Object.keys(errors)
    .filter(Boolean)
    .reduce((current, path) => setAt(current, path.split("."), getAt(saved, path.split("."))), input);
  const second = schema.safeParse(repaired);
  return { value: second.success ? second.data : null, errors };
}

/** JSON with object keys sorted, so two values that mean the same compare equal. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === "object" && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : inner,
  );
}

export const sameValue = (a: unknown, b: unknown) => stableJson(a) === stableJson(b);

/** The delivery boxes as typed. Amounts stay text until they're checked. */
export type DeliveryForm = {
  insideValleyFee: string;
  outsideValleyFee: string;
  /** Offer free valley delivery above `freeInsideValleyOver`. */
  freeDelivery: boolean;
  freeInsideValleyOver: string;
  insideValleyTime: string;
  outsideValleyTime: string;
};

export function toDeliveryForm(delivery: DeliverySettings): DeliveryForm {
  return {
    insideValleyFee: String(delivery.insideValleyFee),
    outsideValleyFee: String(delivery.outsideValleyFee),
    freeDelivery: delivery.freeInsideValleyOver !== null,
    // Turning free delivery back on starts from a sensible amount.
    freeInsideValleyOver: String(delivery.freeInsideValleyOver ?? storeSettings.delivery.freeInsideValleyOver),
    insideValleyTime: delivery.insideValleyTime,
    outsideValleyTime: delivery.outsideValleyTime,
  };
}

/** Rupees as typed: "1,500", "1500" and "Rs. 1500" are all 1500. Anything else isn't a number, so the rules can explain. */
export function rupeesFrom(text: string): number {
  const digits = text
    .trim()
    .replace(/^(rs\.?|npr)\s*/i, "")
    .replace(/[,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
}

/** What deliverySettingsSchema checks. */
export function toDeliveryInput(form: DeliveryForm) {
  return {
    insideValleyFee: rupeesFrom(form.insideValleyFee),
    outsideValleyFee: rupeesFrom(form.outsideValleyFee),
    freeInsideValleyOver: form.freeDelivery ? rupeesFrom(form.freeInsideValleyOver) : null,
    insideValleyTime: form.insideValleyTime,
    outsideValleyTime: form.outsideValleyTime,
  };
}
