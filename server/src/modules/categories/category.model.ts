import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * A department (`parent` null: Women, Men…) or a category inside one (`parent` "women": Tops).
 * Until the owner first changes them, the database has none and DEFAULT_CATEGORIES in
 * @clothing-store/shared are used; the first change saves those, then applies itself.
 */
const categorySchema = new Schema(
  {
    /** "women", "women-tops". Never changes, so links and products keep working after a rename. */
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    parent: { type: String, default: null },
    description: { type: String, default: "" },
    /**
     * Its photo on the homepage's Shop by category tiles: a link, or a photo on the site. Rows saved
     * before categories had photos have none, and keep their starting photo (see category.service).
     */
    image: { type: String },
    visible: { type: Boolean, default: true },
    /** Order among its siblings (menu order), from 0. */
    position: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type CategoryRecord = InferSchemaType<typeof categorySchema>;

export const Category = model("Category", categorySchema);
