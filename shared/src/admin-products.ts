import { z } from "zod";
import type { ProductAvailability, ProductImage, ProductSource, ProductSummary } from "./catalog.js";

export const PRODUCT_AVAILABILITIES = ["ACTIVE", "COMING_SOON", "OUT_OF_STOCK", "DRAFT", "ARCHIVED"] as const satisfies readonly ProductAvailability[];

/** What the admin sees for each status, and what it means for customers. */
export const PRODUCT_STATUS_LABELS: Record<ProductAvailability, { label: string; help: string }> = {
  ACTIVE: { label: "Active", help: "In the shop and can be ordered." },
  COMING_SOON: { label: "Coming soon", help: "In the shop with a “Coming soon” label; can't be ordered yet." },
  OUT_OF_STOCK: { label: "Out of stock", help: "In the shop, marked out of stock; can't be ordered." },
  DRAFT: { label: "Draft", help: "Hidden from customers while you finish it." },
  ARCHIVED: { label: "Archived", help: "Hidden from customers; kept for your records." },
};

/** A size/colour with this many or fewer left is flagged in the admin. */
export const LOW_STOCK_AT = 2;
export const ADMIN_PRODUCTS_PAGE_SIZE = 20;

const text = (max: number, message?: string) => z.string().trim().max(max, message ?? `Keep this under ${max} characters`);
const optionalText = (max: number) =>
  text(max)
    .optional()
    .transform((value) => value || undefined);
const money = z.number({ error: "Enter an amount" }).int("Use whole rupees").min(0, "Can't be negative").max(10_000_000, "That's too high");

const imageSchema = z
  .object({
    url: z.string().trim().max(500).optional(),
    alt: text(200),
    // Demo products have drawn placeholders instead of photos; kept as they are.
    art: z.object({ kind: z.string(), colour: z.string(), backdrop: z.string().optional(), view: z.enum(["front", "back"]).optional() }).optional(),
    /** The colour this photo shows (one of the product's colour names); without one it's for every colour. */
    colour: optionalText(40),
  })
  .refine((image) => image.url || image.art, "A photo needs a link");

/**
 * One size/colour. `id` keeps an existing variant (carts refer to it); leave it out for new ones.
 * `stockWas` is the stock the form showed: the server applies the difference, so units
 * sold while the admin was editing aren't lost.
 */
const variantInputSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  /** Stock code for a new size/colour (bulk import); made from the product's SKU when left out. Existing ones keep theirs. */
  sku: optionalText(40),
  size: text(20).min(1),
  colour: text(40).min(1),
  stock: z.number({ error: "Enter a number" }).int("Whole numbers only").min(0, "Can't be negative").max(100_000),
  stockWas: z.number().int().min(0).optional(),
});

/** POST /admin/products and PUT /admin/products/:id body: the whole product form. */
export const productInputSchema = z
  .object({
    name: text(160).min(2, "Enter the product name"),
    sku: optionalText(40),
    brand: optionalText(80),
    category: z.object({
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Choose a category"),
      name: text(80).min(1, "Choose a category"),
    }),
    sellingPrice: money.min(1, "Enter the selling price"),
    originalPrice: money.optional(),
    images: z.array(imageSchema).max(12, "Up to 12 photos"),
    colours: z
      .array(z.object({ name: text(40).min(1, "Name the colour"), hex: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a colour") }))
      .min(1, "Add at least one colour")
      .max(20),
    sizes: z.array(text(20).min(1)).min(1, "Choose at least one size").max(30),
    variants: z.array(variantInputSchema).min(1, "Add at least one colour and size").max(600),
    availability: z.enum(PRODUCT_AVAILABILITIES),
    flags: z.object({ newArrival: z.boolean(), bestSeller: z.boolean(), trending: z.boolean(), featured: z.boolean(), onSale: z.boolean() }),
    tags: z.array(text(40).toLowerCase().min(1)).max(20),
    colourVideoUrl: z
      .union([z.url({ protocol: /^https$/, error: "Use a full https:// link" }), z.literal("")])
      .optional()
      .transform((value) => value || undefined),
    description: text(5000),
    specs: z
      .array(z.object({ label: text(40).min(1, "Name each specification"), value: text(200).min(1, "Give each specification a value") }))
      .max(30, "Up to 30 specifications")
      .default([]),
    details: z.array(text(200)).max(20),
    seo: z.object({ title: optionalText(70), description: optionalText(170) }).optional(),
  })
  .superRefine((product, ctx) => {
    if (product.originalPrice !== undefined && product.originalPrice !== 0 && product.originalPrice < product.sellingPrice) {
      ctx.addIssue({ code: "custom", path: ["originalPrice"], message: "The original price can't be lower than the selling price" });
    }
    const colourNames = product.colours.map((c) => c.name.toLowerCase());
    if (new Set(colourNames).size !== colourNames.length) ctx.addIssue({ code: "custom", path: ["colours"], message: "Each colour needs a different name" });
    if (new Set(product.sizes).size !== product.sizes.length) ctx.addIssue({ code: "custom", path: ["sizes"], message: "Each size once only" });
    const seen = new Set<string>();
    for (const variant of product.variants) {
      const key = `${variant.colour.toLowerCase()}|${variant.size}`;
      if (!colourNames.includes(variant.colour.toLowerCase()) || !product.sizes.includes(variant.size) || seen.has(key)) {
        ctx.addIssue({ code: "custom", path: ["variants"], message: "Stock doesn't match the colours and sizes" });
        break;
      }
      seen.add(key);
    }
    const variantSkus = product.variants.flatMap((v) => (v.sku ? [v.sku.toUpperCase()] : []));
    if (new Set(variantSkus).size !== variantSkus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Each size/colour needs a different SKU" });
    product.images.forEach((image, index) => {
      if (image.colour && !colourNames.includes(image.colour.toLowerCase())) {
        ctx.addIssue({ code: "custom", path: ["images", index, "colour"], message: `A photo is for “${image.colour}”, which isn't one of this product's colours` });
      }
    });
    const specLabels = product.specs.map((s) => s.label.toLowerCase());
    if (new Set(specLabels).size !== specLabels.length) ctx.addIssue({ code: "custom", path: ["specs"], message: "Each specification once only" });
  });
export type ProductInput = z.input<typeof productInputSchema>;

/** PATCH /admin/products/:id/stock body: quick stock changes from the product list. */
export const updateStockSchema = z.object({
  variants: z
    .array(
      z.object({
        id: z.string().regex(/^[a-f\d]{24}$/i),
        stock: z.number().int("Whole numbers only").min(0, "Can't be negative").max(100_000),
        stockWas: z.number().int().min(0),
      }),
    )
    .min(1)
    .max(600),
});
export type UpdateStockInput = z.input<typeof updateStockSchema>;

/** GET /admin/products query. `q` matches the name or SKU. */
export const listProductsQuerySchema = z.object({
  status: z.enum(PRODUCT_AVAILABILITIES).optional(),
  q: z.string().trim().max(60).optional(),
  /**
   * "low": only the store's own products with a size or colour sold out or at LOW_STOCK_AT or
   * fewer. Demo products are left out: their stock is staged, not real.
   */
  stock: z.enum(["low"]).optional(),
  /** Only products in this category, or in any category of this department ("women"). */
  category: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Choose a category")
    .optional(),
  /**
   * "true": only products customers can see in the shop now: published, and from the catalogue
   * the shop shows (the demo products while the demo switch is on, otherwise the store's own).
   * Create order uses it with `status: "ACTIVE"`, as orders take only those.
   */
  inShop: z.stringbool().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListProductsQuery = z.input<typeof listProductsQuerySchema>;

/** One row of the admin product list. */
export type AdminProductSummary = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  image?: ProductImage;
  categoryName: string;
  sellingPrice: number;
  originalPrice?: number;
  availability: ProductAvailability;
  source: ProductSource;
  totalStock: number;
  /** Sizes/colours with no stock left. */
  soldOut: number;
  /** Sizes/colours with 1 to LOW_STOCK_AT left. */
  lowStock: number;
  updatedAt: string;
};

export type AdminProductList = {
  products: AdminProductSummary[];
  page: number;
  pageSize: number;
  total: number;
  /** Products per status (and ALL) for the tabs: respects the search and stock filter, ignores the status filter. */
  counts: Record<ProductAvailability | "ALL", number>;
  /** Products running low (as `stock: "low"`) within the current status and search, for the filter button. */
  runningLow: number;
};

/** Full product for the edit form. */
export type AdminProduct = ProductSummary & {
  seo?: { title?: string; description?: string };
  updatedAt: string;
};

/** "Relaxed Linen Shirt!" → "relaxed-linen-shirt" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
