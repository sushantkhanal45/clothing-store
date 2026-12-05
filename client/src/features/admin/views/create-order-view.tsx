"use client";

import {
  ADMIN_ORDER_SOURCES,
  ADMIN_PRODUCTS_PAGE_SIZE,
  MAX_ADMIN_LINE_QUANTITY,
  NEPAL_PROVINCES,
  ORDER_SOURCE_LABELS,
  PAYMENT_METHODS,
  createAdminOrderSchema,
  deliveryFee as usualDeliveryFee,
  type AdminOrderSource,
  type AdminProduct,
  type AdminProductSummary,
  type OrderConflictDetails,
  type OrderProblem,
  type PaymentMethod,
} from "@clothing-store/shared";
import { ArrowLeft, ChevronDown, Search, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ComponentProps, type FormEvent } from "react";
import { Card, IconButton, rs, useToast } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_ROUTES } from "@/constants/routes";
import { ProductMedia } from "@/features/catalog/components/product-media";
import { cn } from "@/lib/cn";
import { useAdminSettings } from "../hooks/use-admin-settings";
import { notifyOrdersChanged } from "../hooks/use-new-orders-count";
import { refreshShop } from "../lib/refresh-shop";
import { AdminApiError, type FieldIssue } from "../services/admin-api";
import { createOrder } from "../services/admin-orders";
import { getProduct, listProducts } from "../services/admin-products";

const SOURCE_HINTS: Record<AdminOrderSource, string> = {
  WHATSAPP: "Message or call on WhatsApp",
  PHONE: "Called the shop",
  SOCIAL: "Instagram, Facebook or TikTok",
  WALK_IN: "Ordered in the shop",
};

const EMPTY_CUSTOMER = {
  fullName: "",
  phone: "",
  province: "",
  district: "",
  municipality: "",
  ward: "",
  tole: "",
  landmark: "",
  instructions: "",
};
type CustomerField = keyof typeof EMPTY_CUSTOMER;

/** One product in the order. Its price is the size/colour's own, or the product's. */
type Line = {
  key: string;
  product: Pick<AdminProduct, "id" | "name" | "images" | "sellingPrice">;
  variants: AdminProduct["variants"];
  variantId: string;
  /** As typed, so the box can be cleared while typing. */
  quantity: string;
  /** What the server said about this line when it refused the order. */
  problem?: string;
};

const variantOf = (line: Line) => line.variants.find((v) => v.id === line.variantId);
const priceOf = (line: Line) => variantOf(line)?.price ?? line.product.sellingPrice;
const quantityOf = (line: Line) => Number(line.quantity) || 0;

/** "" stays empty (so the field asks for a number); anything else becomes a number to check. */
const numberOrEmpty = (text: string) => (text.trim() === "" ? undefined : Number(text));

/** First problem per field, keyed by its path: "customer.phone", "items.0.quantity". */
function errorsFrom(issues: FieldIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[issue.path.join(".") || "form"] ??= issue.message;
  return errors;
}

function problemText(problem: OrderProblem): string {
  if (problem.reason === "OUT_OF_STOCK") {
    return problem.available ? `Only ${problem.available} left. Lower the quantity.` : "Sold out. Choose another colour or size, or remove it.";
  }
  if (problem.reason === "PRICE_CHANGED") return `The price changed to ${rs(problem.unitPrice ?? 0)}. Check the total.`;
  return "No longer on sale. Remove it to continue.";
}

/**
 * Orders > Create order: an order taken on WhatsApp, by phone, on social media or in the shop.
 * Saving it reserves the stock and numbers it like a website order (POST /admin/orders), then
 * opens it, so the admin carries on from the order page.
 */
export function CreateOrderView() {
  const router = useRouter();
  const toast = useToast();
  const { load: settings } = useAdminSettings();
  const delivery = settings.status === "ready" ? settings.settings.delivery : null;
  const hideDemo = settings.status === "ready" && !settings.settings.showDemoProducts;

  const [source, setSource] = useState<AdminOrderSource>("WHATSAPP");
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [lines, setLines] = useState<Line[]>([]);
  // The usual delivery charge is filled in until the admin types their own.
  const [fee, setFee] = useState({ edited: false, text: "" });
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Made on the first try and kept for retries, so a retry can't save the order twice.
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  // Bumped when the server says products changed, so the search results show the new stock and prices.
  const [catalogChanged, setCatalogChanged] = useState(0);

  const districts = NEPAL_PROVINCES.find((p) => p.name === customer.province)?.districts ?? [];
  const subtotal = lines.reduce((sum, line) => sum + priceOf(line) * quantityOf(line), 0);
  const usualFee = delivery && customer.district ? usualDeliveryFee(subtotal, customer.district, delivery) : null;
  const feeText = fee.edited ? fee.text : (usualFee?.toString() ?? "");
  const feeAmount = Number(feeText) || 0;
  const discountAmount = Number(discount) || 0;
  const total = Math.max(0, subtotal + feeAmount - discountAmount);
  const itemCount = lines.reduce((sum, line) => sum + quantityOf(line), 0);

  const clearError = (...keys: string[]) =>
    setErrors((current) => (keys.some((key) => key in current) ? Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))) : current));

  function setField(field: CustomerField, value: string) {
    setCustomer((current) => ({ ...current, [field]: value, ...(field === "province" ? { district: "" } : {}) }));
    // A new district fills in its usual delivery charge, so an error about an empty charge goes too.
    clearError(`customer.${field}`, ...(field === "province" || field === "district" ? ["customer.district", "deliveryFee"] : []));
  }

  function addProduct(product: AdminProduct) {
    const key = crypto.randomUUID();
    setLines((current) => {
      const used = new Set(current.map((line) => line.variantId));
      const inStock = product.variants.filter((v) => v.stock > 0);
      const variant = inStock.find((v) => !used.has(v.id)) ?? inStock[0] ?? product.variants[0];
      if (!variant) return current;
      const { id, name, images, sellingPrice } = product;
      return [...current, { key, product: { id, name, images, sellingPrice }, variants: product.variants, variantId: variant.id, quantity: "1" }];
    });
    clearError("items");
  }

  function updateLine(key: string, change: Partial<Pick<Line, "variantId" | "quantity">>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change, problem: undefined } : line)));
    // Field errors for lines are keyed by position; they're re-checked on the next save.
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !field.startsWith("items."))));
  }

  function removeLine(key: string) {
    setLines((current) => current.filter((line) => line.key !== key));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !field.startsWith("items."))));
  }

  function showErrors(next: Record<string, string>) {
    setErrors(next);
    setFormError(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true'], [data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  /** Marks each changed product with what changed, and updates the stock and prices shown. */
  function showProblems(problems: OrderProblem[]) {
    setLines((current) =>
      current.map((line) => {
        const problem = problems.find((p) => p.variantId === line.variantId);
        if (!problem) return { ...line, problem: undefined };
        const variants = line.variants.map((v) => {
          if (v.id !== line.variantId) return v;
          if (problem.reason === "PRICE_CHANGED" && problem.unitPrice !== undefined) return { ...v, price: problem.unitPrice };
          if (problem.reason === "OUT_OF_STOCK") return { ...v, stock: problem.available ?? 0 };
          return v;
        });
        return { ...line, variants, problem: problemText(problem) };
      }),
    );
    setErrors({});
    setFormError("Some products changed since you added them. Check the marked products, then create the order again.");
    setCatalogChanged((n) => n + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const checked = createAdminOrderSchema.safeParse({
      source,
      customer: { ...customer, paymentMethod },
      items: lines.map((line) => ({ productId: line.product.id, variantId: line.variantId, quantity: numberOrEmpty(line.quantity), unitPrice: priceOf(line) })),
      deliveryFee: numberOrEmpty(feeText),
      discount: numberOrEmpty(discount),
      note,
    });
    const found: Record<string, string> = checked.success ? {} : errorsFrom(checked.error.issues as FieldIssue[]);
    // What the server would refuse anyway, said where it can be fixed.
    lines.forEach((line, index) => {
      const stock = variantOf(line)?.stock ?? 0;
      if (quantityOf(line) > stock) found[`items.${index}.quantity`] ??= stock ? `Only ${stock} left` : "Sold out";
    });
    if (discountAmount > subtotal + feeAmount) found.discount ??= `The discount can't be more than the order's total, ${rs(subtotal + feeAmount)}`;
    if (!checked.success || Object.keys(found).length) return showErrors(found);

    const key = idempotencyKey ?? crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(key);
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      const order = await createOrder(key, checked.data);
      notifyOrdersChanged();
      // The shop shows stock, and this order took some.
      void refreshShop();
      toast(`Order ${order.orderNumber} created`);
      router.push(ADMIN_ROUTES.order(order.orderNumber));
    } catch (error) {
      setSaving(false);
      if (!(error instanceof AdminApiError)) return setFormError("Couldn't create the order. Please try again.");
      if (error.status === 400 && error.details.length) return showErrors(errorsFrom(error.details));
      if (error.code === "CART_CHANGED") {
        return showProblems((error.conflict as Partial<OrderConflictDetails["CART_CHANGED"]> | undefined)?.problems ?? []);
      }
      if (error.code === "IDEMPOTENCY_KEY_REUSED") {
        // The first try was saved after all. A new key lets the admin save a different order on purpose.
        setIdempotencyKey(null);
        return setFormError("An order from this form was already saved. Check the orders list before creating it again.");
      }
      setFormError(error.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={ADMIN_ROUTES.orders}
          aria-label="Back to orders"
          className="grid size-9 shrink-0 place-items-center rounded-sm border border-border-strong bg-background hover:bg-surface-strong"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="heading-display text-display-sm">Create order</h1>
          <p className="mt-1 text-sm text-muted-foreground">Enter an order taken on WhatsApp, by phone, on social media or in the shop.</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate>
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_350px]">
          <div className="space-y-6">
            <Card title="Customer" description="Who it's for and where to deliver it.">
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Input label="Full name" value={customer.fullName} onChange={(e) => setField("fullName", e.target.value)} error={errors["customer.fullName"]} />
                <Input
                  label="Mobile number"
                  type="tel"
                  inputMode="tel"
                  placeholder="98XXXXXXXX"
                  value={customer.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                  error={errors["customer.phone"]}
                />
                <Select
                  label="Province"
                  placeholder="Choose province"
                  options={NEPAL_PROVINCES.map((p) => p.name)}
                  value={customer.province}
                  onChange={(e) => setField("province", e.target.value)}
                  error={errors["customer.province"]}
                />
                <Select
                  label="District"
                  placeholder={customer.province ? "Choose district" : "Choose a province first"}
                  options={districts}
                  disabled={!customer.province}
                  value={customer.district}
                  onChange={(e) => setField("district", e.target.value)}
                  error={errors["customer.district"]}
                />
                <Input
                  label="Municipality / Rural municipality"
                  value={customer.municipality}
                  onChange={(e) => setField("municipality", e.target.value)}
                  error={errors["customer.municipality"]}
                />
                <Input
                  label="Ward no."
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={customer.ward}
                  onChange={(e) => setField("ward", e.target.value)}
                  error={errors["customer.ward"]}
                />
                <Input label="Tole / Street" value={customer.tole} onChange={(e) => setField("tole", e.target.value)} error={errors["customer.tole"]} />
                <Input
                  label="Landmark (optional)"
                  placeholder="e.g. near the temple chowk"
                  value={customer.landmark}
                  onChange={(e) => setField("landmark", e.target.value)}
                  error={errors["customer.landmark"]}
                />
                <div className="sm:col-span-2">
                  <Textarea
                    label="Delivery instructions (optional)"
                    rows={2}
                    className="min-h-16"
                    placeholder="Best time to deliver, gate colour, etc."
                    value={customer.instructions}
                    onChange={(e) => setField("instructions", e.target.value)}
                    error={errors["customer.instructions"]}
                  />
                </div>
              </div>
            </Card>

            <Card title="Order source" description="Where did this order come from?">
              <ChoiceCards
                label="Order source"
                columns="sm:grid-cols-2 lg:grid-cols-4"
                options={ADMIN_ORDER_SOURCES.map((value) => ({ value, label: ORDER_SOURCE_LABELS[value], hint: SOURCE_HINTS[value] }))}
                value={source}
                onChange={setSource}
              />
            </Card>

            <Card title="Products" description="Search the shop's products and add each one the customer wants.">
              {lines.length > 0 && (
                <ul className="mb-5 space-y-3">
                  {lines.map((line, index) => (
                    <OrderLine
                      key={line.key}
                      line={line}
                      error={errors[`items.${index}.quantity`]}
                      onChange={(change) => updateLine(line.key, change)}
                      onRemove={() => removeLine(line.key)}
                    />
                  ))}
                </ul>
              )}
              {errors.items && (
                <p data-field-error="" className="mb-3 text-sm font-medium text-danger">
                  {errors.items}
                </p>
              )}
              <ProductPicker hideDemo={hideDemo} onPick={addProduct} reloadKey={catalogChanged} />
            </Card>

            <Card title="Payment and delivery" description="How the customer will pay, and what they're charged.">
              <div className="grid gap-5">
                <ChoiceCards
                  label="Payment method"
                  columns="sm:grid-cols-3"
                  options={PAYMENT_METHODS.map((method) => ({
                    value: method.value,
                    label: method.value === "cod" ? "Cash" : method.label,
                    hint: method.value === "cod" ? "On delivery, or in the shop" : "Send the details when you confirm",
                  }))}
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                />
                <div className="grid items-start gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Input
                      label="Delivery charge (Rs.)"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={feeText}
                      onChange={(e) => {
                        setFee({ edited: true, text: e.target.value });
                        clearError("deliveryFee", "discount");
                      }}
                      error={errors.deliveryFee}
                      hint={
                        usualFee === null
                          ? delivery
                            ? "Choose the district to fill in the usual charge."
                            : undefined
                          : fee.edited
                            ? `The usual charge for ${customer.district} is ${usualFee ? rs(usualFee) : "free"}.`
                            : `The usual charge for ${customer.district}. Change it if you agreed another, or use 0 for pickup.`
                      }
                    />
                    {fee.edited && usualFee !== null && Number(fee.text) !== usualFee && (
                      <button
                        type="button"
                        onClick={() => setFee({ edited: false, text: "" })}
                        className="justify-self-start text-xs font-semibold underline underline-offset-4 hover:text-accent"
                      >
                        Use the usual charge
                      </button>
                    )}
                  </div>
                  <Input
                    label="Discount (Rs.)"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="0"
                    value={discount}
                    onChange={(e) => {
                      setDiscount(e.target.value);
                      clearError("discount");
                    }}
                    error={errors.discount}
                  />
                </div>
              </div>
            </Card>

            <Card title="Note for the shop" description="Saved in the order's history. The customer doesn't see it.">
              <Textarea
                label="Note (optional)"
                rows={3}
                maxLength={300}
                placeholder="e.g. Paid Rs. 500 in advance by eSewa"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  clearError("note");
                }}
                error={errors.note}
              />
            </Card>
          </div>

          <div className="space-y-4 xl:sticky xl:top-6">
            <Card title="Order summary">
              <dl className="tabular grid gap-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Items</dt>
                  <dd>{itemCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd>{rs(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Delivery</dt>
                  <dd>{feeText === "" ? "–" : feeAmount ? rs(feeAmount) : "Free"}</dd>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Discount</dt>
                    <dd>−{rs(discountAmount)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-border pt-4">
                  <dt className="font-bold">Total</dt>
                  <dd className="text-xl font-bold">{rs(total)}</dd>
                </div>
              </dl>

              <p className="mt-4 text-xs text-muted-foreground">
                {ORDER_SOURCE_LABELS[source]} order · {paymentMethod === "cod" ? "Cash" : PAYMENT_METHODS.find((m) => m.value === paymentMethod)?.label}
              </p>

              {(formError || Object.keys(errors).length > 0) && (
                <p role="alert" className="mt-4 rounded-sm bg-danger/10 p-3 text-sm font-medium text-danger">
                  {formError ?? "Check the highlighted fields."}
                </p>
              )}

              <Button type="submit" fullWidth className="mt-5" disabled={saving}>
                <ShoppingBag />
                {saving ? "Creating order…" : "Create order"}
              </Button>
              <p className="mt-3 text-center text-xs text-muted-foreground">The stock is reserved as soon as you create it.</p>
            </Card>

            <Link href={ADMIN_ROUTES.orders} className="block text-center text-sm font-semibold underline underline-offset-4">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}

/** A row of buttons that work as radio buttons (sources, ways to pay). */
function ChoiceCards<T extends string>({
  label,
  options,
  value,
  onChange,
  columns,
}: {
  label: string;
  options: { value: T; label: string; hint: string }[];
  value: T;
  onChange: (value: T) => void;
  columns: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-3", columns)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md border p-4 text-left text-sm transition-colors",
            value === option.value ? "border-foreground bg-surface ring-1 ring-foreground" : "border-border hover:bg-surface",
          )}
        >
          <span className="block font-semibold">{option.label}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{option.hint}</span>
        </button>
      ))}
    </div>
  );
}

/** Native select with value/label options, styled like the other fields. */
function LabeledSelect({ label, children, className, ...props }: { label: string } & ComponentProps<"select">) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-foreground">
        {label}
      </label>
      <div className="relative">
        <select id={id} className={cn(inputClasses, "cursor-pointer appearance-none pr-10", className)} {...props}>
          {children}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    </div>
  );
}

function OrderLine({
  line,
  error,
  onChange,
  onRemove,
}: {
  line: Line;
  error?: string;
  onChange: (change: Partial<Pick<Line, "variantId" | "quantity">>) => void;
  onRemove: () => void;
}) {
  const variant = variantOf(line);
  const price = priceOf(line);
  const image = line.product.images.find((i) => i.colour === variant?.colour) ?? line.product.images[0];

  return (
    <li className={cn("grid gap-3 rounded-md border p-4", line.problem ? "border-danger/60 bg-danger/5" : "border-border")}>
      <div className="flex items-start gap-3">
        <span className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-xs bg-surface">
          {image && <ProductMedia image={image} sizes="48px" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{line.product.name}</p>
          <p className="text-xs text-muted-foreground">{variant?.sku}</p>
        </div>
        <IconButton label={`Remove ${line.product.name}`} onClick={onRemove}>
          <Trash2 />
        </IconButton>
      </div>

      <div className="grid items-start gap-3 sm:grid-cols-[1fr_9rem]">
        <LabeledSelect label="Colour and size" value={line.variantId} onChange={(e) => onChange({ variantId: e.target.value })}>
          {line.variants.map((v) => (
            <option key={v.id} value={v.id} disabled={v.stock === 0 && v.id !== line.variantId}>
              {v.colour} / {v.size} · {v.stock ? `${v.stock} left` : "sold out"}
              {v.price !== undefined && v.price !== line.product.sellingPrice ? ` · ${rs(v.price)}` : ""}
            </option>
          ))}
        </LabeledSelect>
        <Input
          label="Quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(1, Math.min(variant?.stock ?? 1, MAX_ADMIN_LINE_QUANTITY))}
          value={line.quantity}
          onChange={(e) => onChange({ quantity: e.target.value })}
          error={error}
        />
      </div>

      <div className="tabular flex items-center justify-between border-t border-border pt-3 text-sm">
        <span className="text-muted-foreground">
          {rs(price)} × {quantityOf(line)}
        </span>
        <strong>{rs(price * quantityOf(line))}</strong>
      </div>

      {line.problem && (
        <p data-field-error="" className="text-sm font-medium text-danger">
          {line.problem}
        </p>
      )}
    </li>
  );
}

/** `key` says which search (and reload) the results are for. */
type Results = { key: string } & ({ status: "ready"; products: AdminProductSummary[] } | { status: "error"; message: string });

/** Search for a product on sale and add it to the order. Sold-out products can't be picked. */
function ProductPicker({ hideDemo, onPick, reloadKey }: { hideDemo: boolean; onPick: (product: AdminProduct) => void; reloadKey: number }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = `${reloadKey}|${query}`;

  // Search as the admin types, once they pause.
  useEffect(() => {
    const controller = new AbortController();
    const q = query.trim();
    const timer = setTimeout(
      () =>
        listProducts({ status: "ACTIVE", q: q || undefined }, controller.signal)
          .then((list) => setResults({ key, status: "ready", products: list.products }))
          .catch((err: unknown) => {
            if (!controller.signal.aborted) setResults({ key, status: "error", message: err instanceof AdminApiError ? err.message : "Couldn't load products." });
          }),
      q ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, query]);

  async function pick(summary: AdminProductSummary) {
    setOpening(summary.id);
    setError(null);
    try {
      onPick(await getProduct(summary.id));
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : "Couldn't add that product. Please try again.");
    } finally {
      setOpening(null);
    }
  }

  const loading = !results || results.key !== key;
  const products = results?.status === "ready" ? results.products.filter((p) => !(hideDemo && p.source === "DEMO")) : [];

  return (
    <div className="grid gap-3">
      <Input
        label="Add a product"
        type="search"
        placeholder="Search by name or SKU"
        leading={<Search />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // Enter searches; it mustn't submit the order.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      {error && <p className="text-sm font-medium text-danger">{error}</p>}
      <div className={cn("max-h-80 overflow-y-auto rounded-md border border-border", loading && "opacity-60")} aria-busy={loading}>
        {results?.status === "error" ? (
          <p className="p-4 text-sm text-danger">{results.message}</p>
        ) : products.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {loading ? "Loading products…" : query.trim() ? `No products on sale match “${query.trim()}”.` : "No products on sale yet."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {products.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  disabled={product.totalStock === 0 || opening !== null}
                  onClick={() => pick(product)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="relative aspect-[3/4] w-9 shrink-0 overflow-hidden rounded-xs bg-surface">
                    {product.image && <ProductMedia image={product.image} sizes="36px" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{product.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {product.sku} · {rs(product.sellingPrice)}
                    </span>
                  </span>
                  <span className={cn("shrink-0 text-xs font-semibold", product.totalStock ? "text-muted-foreground" : "text-danger")}>
                    {opening === product.id ? "Adding…" : product.totalStock ? `${product.totalStock} in stock` : "Sold out"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Only products on sale (Active) can be ordered.{results?.status === "ready" && results.products.length === ADMIN_PRODUCTS_PAGE_SIZE ? " Search to find more." : ""}</p>
    </div>
  );
}
