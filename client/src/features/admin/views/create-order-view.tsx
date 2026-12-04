
"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  Trash2,
  ShoppingBag,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, Field, PageHeader, rs } from "@/components/admin/ui";
import { ADMIN_ROUTES } from "@/constants/routes";

const inputClass =
  "h-11 w-full rounded-xs border border-border-strong bg-background px-3 text-sm focus:border-accent focus:outline-none";

const selectClass = inputClass;

const mockProducts = [
  {
    id: "linen",
    name: "Relaxed Linen Shirt",
    sku: "RLS-001",
    price: 2499,
    image: "/images/products/relaxed-linen-shirt.jpg",
    variants: [
      { id: "linen-s", label: "Natural / S", stock: 8 },
      { id: "linen-m", label: "Natural / M", stock: 12 },
      { id: "linen-l", label: "Natural / L", stock: 6 },
      { id: "linen-olive-m", label: "Olive / M", stock: 5 },
    ],
  },
  {
    id: "polo",
    name: "Pique Polo Shirt",
    sku: "PPS-002",
    price: 1899,
    image: "/images/products/pique-polo-shirt.jpg",
    variants: [
      { id: "polo-m", label: "Navy / M", stock: 10 },
      { id: "polo-l", label: "Navy / L", stock: 7 },
      { id: "polo-white-m", label: "White / M", stock: 4 },
    ],
  },
  {
    id: "kurta",
    name: "Men's Cotton Kurta Set",
    sku: "MKS-003",
    price: 3299,
    image: "/images/products/mens-cotton-kurta-set.jpg",
    variants: [
      { id: "kurta-m", label: "White / M", stock: 5 },
      { id: "kurta-l", label: "White / L", stock: 8 },
      { id: "kurta-xl", label: "White / XL", stock: 3 },
    ],
  },
  {
    id: "trousers",
    name: "Pleated Wide-Leg Trousers",
    sku: "PWT-004",
    price: 2199,
    image: "/images/products/pleated-wide-leg-trousers.jpg",
    variants: [
      { id: "trouser-s", label: "Black / S", stock: 6 },
      { id: "trouser-m", label: "Black / M", stock: 9 },
      { id: "trouser-l", label: "Black / L", stock: 4 },
    ],
  },
  {
    id: "kids",
    name: "Kids Cotton Tee",
    sku: "KCT-005",
    price: 899,
    image: "/images/products/kids-cotton-tee.jpg",
    variants: [
      { id: "kids-2", label: "Yellow / 2-3Y", stock: 12 },
      { id: "kids-4", label: "Yellow / 4-5Y", stock: 8 },
      { id: "kids-6", label: "Yellow / 6-7Y", stock: 5 },
    ],
  },
];

type MockProduct = (typeof mockProducts)[number];

type OrderItem = {
  id: number;
  productId: string;
  variantId: string;
  quantity: number;
};

const newItem = (): OrderItem => ({
  id: Date.now() + Math.random(),
  productId: mockProducts[0].id,
  variantId: mockProducts[0].variants[0].id,
  quantity: 1,
});

const initialCustomer = {
  fullName: "",
  phone: "",
  province: "Lumbini",
  district: "Dang",
  municipality: "",
  ward: "",
  address: "",
  instructions: "",
};

export function CreateOrderView() {
  const router = useRouter();

  const [customer, setCustomer] = useState(initialCustomer);
  const [source, setSource] = useState("WHATSAPP");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [paymentStatus, setPaymentStatus] = useState("UNPAID");

  const [items, setItems] = useState<OrderItem[]>([newItem()]);
  const [productSearch, setProductSearch] = useState("");
  const [deliveryCharge, setDeliveryCharge] = useState(150);
  const [discount, setDiscount] = useState(0);
  const [internalNote, setInternalNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [mockOrderNumber, setMockOrderNumber] = useState<string | null>(null);

  const selectedProducts = useMemo(
    () =>
      items.map((item) => {
        const product = mockProducts.find((p) => p.id === item.productId)!;
        const variant = product.variants.find(
          (v) => v.id === item.variantId
        )!;

        return {
          ...item,
          product,
          variant,
          lineTotal: product.price * item.quantity,
        };
      }),
    [items]
  );

  const subtotal = selectedProducts.reduce(
    (sum, item) => sum + item.lineTotal,
    0
  );

  const total = Math.max(
    0,
    subtotal + deliveryCharge - discount
  );

  function updateCustomer(key: keyof typeof customer, value: string) {
    setCustomer((current) => ({ ...current, [key]: value }));
    setMockOrderNumber(null);
  }

  function updateItem(
    id: number,
    key: "productId" | "variantId" | "quantity",
    value: string | number
  ) {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;

        if (key === "productId") {
          const product = mockProducts.find((p) => p.id === value)!;
          return {
            ...item,
            productId: product.id,
            variantId: product.variants[0].id,
          };
        }

        if (key === "variantId") {
          return { ...item, variantId: String(value) };
        }

        const product = mockProducts.find(
          (p) => p.id === item.productId
        )!;
        const variant = product.variants.find(
          (v) => v.id === item.variantId
        )!;

        return {
          ...item,
          quantity: Math.max(
            1,
            Math.min(Number(value) || 1, variant.stock)
          ),
        };
      })
    );

    setMockOrderNumber(null);
  }

  function validate(): string[] {
    const problems: string[] = [];

    if (!customer.fullName.trim()) {
      problems.push("Customer name is required.");
    }

    if (!/^9\d{9}$/.test(customer.phone.trim())) {
      problems.push("Enter a valid 10-digit Nepal mobile number.");
    }

    if (!customer.district.trim()) {
      problems.push("District is required.");
    }

    if (!customer.municipality.trim()) {
      problems.push("Municipality is required.");
    }

    if (!customer.address.trim()) {
      problems.push("Delivery address is required.");
    }

    if (items.length === 0) {
      problems.push("Add at least one product.");
    }

    return problems;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const problems = validate();
    setErrors(problems);

    if (problems.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // MOCK ONLY: No API request or database write happens here.
    const reference = `MOCK-${Date.now().toString().slice(-7)}`;
    setMockOrderNumber(reference);
    setErrors([]);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon"
          onClick={() => router.push(ADMIN_ROUTES.orders)}
          aria-label="Back to orders"
        >
          <ArrowLeft />
        </Button>

        <div className="min-w-0 flex-1">
          <h1 className="heading-display text-display-sm">
            Create order
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Record an order received through WhatsApp, phone or walk-in.
          </p>
        </div>
      </div>

      <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
        <strong>Demo mode:</strong> This form uses sample products and
        temporary frontend state. Orders are not saved to MongoDB and
        stock is not deducted.
      </div>

      {mockOrderNumber && (
        <div className="rounded-md border border-success/30 bg-success/5 p-4">
          <div className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 className="size-5" />
            Mock order created successfully
          </div>
          <p className="mt-1 text-sm">
            Reference: <strong>{mockOrderNumber}</strong>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            This is a demonstration reference, not a real order number.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => setMockOrderNumber(null)}
          >
            Continue editing
          </Button>
        </div>
      )}

      {errors.length > 0 && (
        <div className="rounded-md border border-danger/30 bg-danger/5 p-4">
          <p className="font-semibold text-sm">Please correct these errors:</p>
          <ul className="mt-2 list-inside list-disc text-sm text-danger">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_350px]">
          <div className="space-y-6">
            {/* CUSTOMER */}
            <Card
              title="Customer information"
              description="Enter the customer's contact and delivery details."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Customer name">
                  <input
                    className={inputClass}
                    placeholder="Full name"
                    value={customer.fullName}
                    onChange={(e) =>
                      updateCustomer("fullName", e.target.value)
                    }
                  />
                </Field>

                <Field label="Phone number">
                  <input
                    className={inputClass}
                    placeholder="98XXXXXXXX"
                    inputMode="numeric"
                    value={customer.phone}
                    onChange={(e) =>
                      updateCustomer(
                        "phone",
                        e.target.value.replace(/\D/g, "").slice(0, 10)
                      )
                    }
                  />
                </Field>

                <Field label="Province">
                  <select
                    className={selectClass}
                    value={customer.province}
                    onChange={(e) =>
                      updateCustomer("province", e.target.value)
                    }
                  >
                    {[
                      "Koshi",
                      "Madhesh",
                      "Bagmati",
                      "Gandaki",
                      "Lumbini",
                      "Karnali",
                      "Sudurpashchim",
                    ].map((province) => (
                      <option key={province}>{province}</option>
                    ))}
                  </select>
                </Field>

                <Field label="District">
                  <input
                    className={inputClass}
                    placeholder="District"
                    value={customer.district}
                    onChange={(e) =>
                      updateCustomer("district", e.target.value)
                    }
                  />
                </Field>

                <Field label="Municipality / Rural municipality">
                  <input
                    className={inputClass}
                    placeholder="Municipality"
                    value={customer.municipality}
                    onChange={(e) =>
                      updateCustomer("municipality", e.target.value)
                    }
                  />
                </Field>

                <Field label="Ward number">
                  <input
                    className={inputClass}
                    placeholder="Ward"
                    value={customer.ward}
                    onChange={(e) =>
                      updateCustomer("ward", e.target.value)
                    }
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field label="Tole / Street / Delivery address">
                    <input
                      className={inputClass}
                      placeholder="House number, street, tole or landmark"
                      value={customer.address}
                      onChange={(e) =>
                        updateCustomer("address", e.target.value)
                      }
                    />
                  </Field>
                </div>

                <div className="sm:col-span-2">
                  <Field label="Delivery instructions (optional)">
                    <textarea
                      className="min-h-20 w-full rounded-xs border border-border-strong bg-background p-3 text-sm focus:border-accent focus:outline-none"
                      placeholder="Additional delivery instructions"
                      value={customer.instructions}
                      onChange={(e) =>
                        updateCustomer("instructions", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>
            </Card>

            {/* ORDER SOURCE */}
            <Card
              title="Order source"
              description="Where did this order come from?"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["WHATSAPP", "WhatsApp"],
                  ["PHONE", "Phone call"],
                  ["WALK_IN", "Walk-in"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    onClick={() => setSource(value)}
                    className={`rounded-md border p-4 text-left text-sm font-semibold transition-colors ${
                      source === value
                        ? "border-foreground bg-surface"
                        : "border-border hover:bg-surface"
                    }`}
                  >
                    <span className="block">{label}</span>
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      {source === value ? "Selected" : "Select source"}
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            {/* PRODUCTS */}
            <Card
              title="Order items"
              description="Select products, variants and quantities."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setItems((current) => [...current, newItem()])}
                >
                  <Plus />
                  Add product
                </Button>
              }
            >
              <div className="mb-4">
                <Field label="Find a product">
                  <input
                    className={inputClass}
                    placeholder="Search sample products..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                  />
                </Field>
              </div>

              <div className="space-y-4">
                {items.map((item, index) => {
                  const product = mockProducts.find(
                    (p) => p.id === item.productId
                  )!;

                  const variant = product.variants.find(
                    (v) => v.id === item.variantId
                  )!;

                  const filteredProducts = mockProducts.filter((p) =>
                    `${p.name} ${p.sku}`
                      .toLowerCase()
                      .includes(productSearch.toLowerCase())
                  );

                  return (
                    <div
                      key={item.id}
                      className="rounded-md border border-border p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold text-muted-foreground">
                          ITEM {index + 1}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            aria-label="Remove product"
                            onClick={() =>
                              setItems((current) =>
                                current.filter((i) => i.id !== item.id)
                              )
                            }
                            className="text-muted-foreground hover:text-danger"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>

                      <Field label="Product">
                        <select
                          className={selectClass}
                          value={item.productId}
                          onChange={(e) =>
                            updateItem(item.id, "productId", e.target.value)
                          }
                        >
                          {filteredProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.sku}
                            </option>
                          ))}
                          {!filteredProducts.some((p) => p.id === product.id) && (
                            <option value={product.id}>{product.name}</option>
                          )}
                        </select>
                      </Field>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Colour / Size">
                          <select
                            className={selectClass}
                            value={item.variantId}
                            onChange={(e) =>
                              updateItem(item.id, "variantId", e.target.value)
                            }
                          >
                            {product.variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label} ({v.stock} available)
                              </option>
                            ))}
                          </select>
                        </Field>

                        <Field label="Quantity">
                          <input
                            type="number"
                            min={1}
                            max={variant.stock}
                            className={inputClass}
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(
                                item.id,
                                "quantity",
                                Number(e.target.value)
                              )
                            }
                          />
                        </Field>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
                        <span className="text-muted-foreground">
                          {rs(product.price)} × {item.quantity}
                        </span>
                        <strong>{rs(product.price * item.quantity)}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* PAYMENT */}
            <Card
              title="Payment and delivery"
              description="Record how the customer will pay."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Payment method">
                  <select
                    className={selectClass}
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="COD">Cash on delivery</option>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                    <option value="CASH">Cash / In-store</option>
                  </select>
                </Field>

                <Field label="Payment status">
                  <select
                    className={selectClass}
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                  >
                    <option value="UNPAID">Unpaid</option>
                    <option value="PAID">Paid</option>
                  </select>
                </Field>

                <Field label="Delivery charge (Rs.)">
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={deliveryCharge}
                    onChange={(e) =>
                      setDeliveryCharge(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </Field>

                <Field label="Discount (Rs.)">
                  <input
                    type="number"
                    min={0}
                    max={subtotal + deliveryCharge}
                    className={inputClass}
                    value={discount}
                    onChange={(e) =>
                      setDiscount(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                </Field>
              </div>
            </Card>

            {/* INTERNAL NOTES */}
            <Card title="Internal notes" description="Only the store admin can see this.">
              <textarea
                className="min-h-24 w-full rounded-xs border border-border-strong bg-background p-3 text-sm focus:border-accent focus:outline-none"
                placeholder="Notes about this order..."
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
              />
            </Card>
          </div>

          {/* SUMMARY */}
          <div className="space-y-5 xl:sticky xl:top-6">
            <Card title="Order summary">
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Products</span>
                  <span>{items.length}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{rs(subtotal)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
                  <span>{rs(deliveryCharge)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <span>- {rs(discount)}</span>
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Grand total</span>
                    <span className="text-xl font-bold tabular-nums">
                      {rs(total)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-md bg-surface p-3 text-xs text-muted-foreground">
                <p>Source: {source.replace("_", " ")}</p>
                <p className="mt-1">Payment: {paymentMethod.replace("_", " ")}</p>
                <p className="mt-1">Status: {paymentStatus}</p>
              </div>

              <Button
                type="submit"
                fullWidth
                className="mt-5"
                onClick={() => setMockOrderNumber(null)}
              >
                <ShoppingBag />
                Create mock order
              </Button>

              <p className="mt-3 text-center text-xs text-muted-foreground">
                Demo only. No real order will be created.
              </p>
            </Card>

            <Button
              variant="secondary"
              fullWidth
              onClick={() => router.push(ADMIN_ROUTES.orders)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
