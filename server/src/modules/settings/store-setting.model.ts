import { PAYMENT_METHOD_VALUES } from "@clothing-store/shared";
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

/** Delivery fees and times (see deliverySettingsSchema in @clothing-store/shared). */
const deliverySchema = new Schema(
  {
    insideValleyFee: { type: Number, required: true },
    outsideValleyFee: { type: Number, required: true },
    /** null: no free delivery. */
    freeInsideValleyOver: { type: Number, default: null },
    insideValleyTime: { type: String, required: true },
    outsideValleyTime: { type: String, required: true },
  },
  { _id: false },
);

/**
 * Settings the store owner changes from the admin panel. Values not saved yet use the
 * defaults (here, or storeSettings in @clothing-store/shared), so a fresh database behaves
 * like before the setting existed.
 */
const storeSettingSchema = new Schema(
  {
    _id: { type: String, default: STORE_SETTINGS_ID },
    /** Show products with source DEMO in the shop. Turned off when the store is handed to the client. */
    showDemoProducts: { type: Boolean, default: true },
    /** Saved store details. Missing until first saved: the shop then uses its config files. */
    profile: { type: storeProfileSchema, default: undefined },
    /** Saved delivery settings. Missing until first saved: storeSettings.delivery is used. */
    delivery: { type: deliverySchema, default: undefined },
    /** Ways customers may pay. Missing until first saved: all of them. */
    paymentMethods: { type: [String], enum: PAYMENT_METHOD_VALUES, default: undefined },
    updatedBy: {
      id: { type: Schema.Types.ObjectId, ref: "Admin" },
      name: { type: String },
    },
  },
  { timestamps: true, versionKey: false },
);

export type StoreSettingRecord = InferSchemaType<typeof storeSettingSchema> & { _id: string; updatedAt?: Date };

export const StoreSetting = model("StoreSetting", storeSettingSchema);
