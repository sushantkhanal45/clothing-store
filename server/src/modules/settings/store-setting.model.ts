import { model, Schema, type InferSchemaType } from "mongoose";

/** The one settings document for this store (one API serves one store). */
export const STORE_SETTINGS_ID = "store";

/** Store name, contact details and social links (see storeProfileSchema in @clothing-store/shared). */
const storeProfileSchema = new Schema(
  {
    name: { type: String, required: true },
    tagline: { type: String, default: "" },
    contact: {
      phone: { type: String, default: "" },
      email: { type: String, default: "" },
      address: { type: String, default: "" },
      hours: { type: String, default: "" },
      mapUrl: { type: String, default: "" },
    },
    social: {
      whatsapp: { type: String, default: "" },
      instagram: { type: String, default: "" },
      facebook: { type: String, default: "" },
      tiktok: { type: String, default: "" },
      youtube: { type: String, default: "" },
    },
  },
  { _id: false },
);

/**
 * Switches the store owner changes from the admin panel. Values not saved yet use the
 * schema defaults, so a fresh database behaves like before the setting existed.
 */
const storeSettingSchema = new Schema(
  {
    _id: { type: String, default: STORE_SETTINGS_ID },
    /** Show products with source DEMO in the shop. Turned off when the store is handed to the client. */
    showDemoProducts: { type: Boolean, default: true },
    /** Saved store details. Missing until first saved: the shop then uses its config files. */
    profile: { type: storeProfileSchema, default: undefined },
    updatedBy: {
      id: { type: Schema.Types.ObjectId, ref: "Admin" },
      name: { type: String },
    },
  },
  { timestamps: true, versionKey: false },
);

export type StoreSettingRecord = InferSchemaType<typeof storeSettingSchema> & { _id: string; updatedAt?: Date };

export const StoreSetting = model("StoreSetting", storeSettingSchema);
