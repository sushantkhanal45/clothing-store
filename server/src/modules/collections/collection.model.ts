import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * Which products are in a collection (CollectionSource in @clothing-store/shared): `flag`
 * uses `flag`, `tag` uses `tag`, `manual` uses `productSlugs` (in the order picked).
 */
const sourceSchema = new Schema(
  {
    kind: { type: String, required: true, enum: ["flag", "tag", "manual"] },
    flag: { type: String },
    tag: { type: String },
    productSlugs: { type: [String], default: undefined },
  },
  { _id: false },
);

/**
 * A collection: New Arrivals, Sale, The Festive Edit… Until the owner first changes them, the
 * database has none and DEFAULT_COLLECTIONS in @clothing-store/shared are used; the first
 * change saves those, then applies itself.
 */
const collectionSchema = new Schema(
  {
    /** "new-arrivals": the page's address. Never changes, so links keep working after a rename. */
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    visible: { type: Boolean, default: true },
    source: { type: sourceSchema, required: true },
    /** Order in the admin and the shop, from 0. */
    position: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type CollectionRecord = InferSchemaType<typeof collectionSchema>;

export const ProductCollection = model("Collection", collectionSchema);
