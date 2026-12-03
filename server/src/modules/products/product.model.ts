import type { MerchandisingFlags, ProductAvailability, ProductSource } from "@clothing-store/shared";
import { model, Schema, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";

export const PRODUCT_AVAILABILITY = ["ACTIVE", "OUT_OF_STOCK", "COMING_SOON", "DRAFT", "ARCHIVED"] as const satisfies readonly ProductAvailability[];
export const PRODUCT_SOURCES = ["DEMO", "CLIENT", "INTERNAL"] as const satisfies readonly ProductSource[];

/** Availability values customers may see. DRAFT and ARCHIVED never leave the API. */
export const PUBLIC_AVAILABILITY: ProductAvailability[] = ["ACTIVE", "OUT_OF_STOCK", "COMING_SOON"];

/**
 * One size/colour combination. Embedded in the product so stock can be reserved with a
 * single atomic update (`$inc` on the matching variant) inside the order transaction.
 */
const variantSchema = new Schema({
  sku: { type: String, required: true, trim: true },
  size: { type: String, required: true, trim: true },
  colour: { type: String, required: true, trim: true },
  stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
  /** Optional override; falls back to the product's selling price. */
  price: { type: Number, min: 0 },
});

const imageSchema = new Schema(
  {
    url: { type: String, trim: true },
    alt: { type: String, required: true, trim: true },
    /** Drawn placeholder for products without photos. */
    art: {
      kind: { type: String },
      colour: { type: String },
      backdrop: { type: String },
      view: { type: String, enum: ["front", "back"] },
    },
    /** The colour (a `colours[].name`) this photo shows; without one it's for every colour. */
    colour: { type: String, trim: true },
  },
  { _id: false },
);

const flagsSchema = new Schema<MerchandisingFlags>(
  {
    newArrival: { type: Boolean, default: false },
    bestSeller: { type: Boolean, default: false },
    trending: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    onSale: { type: Boolean, default: false },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    sku: { type: String, required: true, unique: true, trim: true },
    brand: { type: String, trim: true },
    category: {
      slug: { type: String, required: true, trim: true },
      name: { type: String, required: true, trim: true },
    },
    sellingPrice: { type: Number, required: true, min: 0 },
    originalPrice: {
      type: Number,
      min: 0,
      validate: {
        validator(this: { sellingPrice: number }, value: number | undefined) {
          return value === undefined || value === null || value >= this.sellingPrice;
        },
        message: "Original price can't be lower than the selling price",
      },
    },
    images: { type: [imageSchema], default: [] },
    colours: { type: [{ name: { type: String, required: true }, hex: { type: String, required: true }, _id: false }], default: [] },
    sizes: { type: [String], default: [] },
    variants: { type: [variantSchema], default: [] },
    availability: { type: String, enum: PRODUCT_AVAILABILITY, default: "DRAFT", index: true },
    source: { type: String, enum: PRODUCT_SOURCES, default: "CLIENT" },
    flags: { type: flagsSchema, default: () => ({}) },
    tags: { type: [String], default: [] },
    colourVideoUrl: { type: String, trim: true },
    description: { type: String, default: "" },
    /** Specifications table on the product page: [{ label: "Material", value: "100% cotton" }]. */
    specs: { type: [{ label: { type: String, required: true, trim: true }, value: { type: String, required: true, trim: true }, _id: false }], default: [] },
    details: { type: [String], default: [] },
    seo: {
      title: { type: String, trim: true },
      description: { type: String, trim: true },
    },
    /** When the product went live; drives "Newest" sorting. */
    publishedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

productSchema.index({ "category.slug": 1, availability: 1 });
productSchema.index({ "variants.sku": 1 }, { unique: true, sparse: true });

export type ProductRecord = InferSchemaType<typeof productSchema> & { _id: Types.ObjectId };
export type ProductDocument = HydratedDocument<ProductRecord>;

export const Product = model("Product", productSchema);
