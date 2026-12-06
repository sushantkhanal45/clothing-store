
import { LEGACY_PAYMENT_METHODS, PAYMENT_METHOD_VALUES } from "@clothing-store/shared";
import { model, Schema, type InferSchemaType } from "mongoose";

/** The one settings document for this store (one API serves one store). */
export const STORE_SETTINGS_ID = "store";

/** Store name, contact details and social links. */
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

/** Delivery fees and times. */
const deliverySchema = new Schema(
  {
    insideValleyFee: { type: Number, required: true },
    outsideValleyFee: { type: Number, required: true },
    freeInsideValleyOver: { type: Number, default: null },
    insideValleyTime: { type: String, required: true },
    outsideValleyTime: { type: String, required: true },
  },
  { _id: false },
);

/** Custom announcement managed from the admin panel. */
const announcementSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    href: { type: String, default: undefined },
    enabled: { type: Boolean, required: true, default: true },
  },
  { _id: false },
);

/**
 * Settings the store owner changes from the admin panel.
 * Missing values use the existing defaults.
 */
const storeSettingSchema = new Schema(
  {
    _id: { type: String, default: STORE_SETTINGS_ID },

    showDemoProducts: { type: Boolean, default: true },

    profile: { type: storeProfileSchema, default: undefined },

    delivery: { type: deliverySchema, default: undefined },

    /** Older settings may list eSewa or Khalti, which are online payment now (see toPaymentMethods). */
    paymentMethods: {
      type: [String],
      enum: [...PAYMENT_METHOD_VALUES, ...LEGACY_PAYMENT_METHODS],
      default: undefined,
    },

    /** Custom announcements, in display order. */
    announcements: {
      type: [announcementSchema],
      default: [],
    },

    updatedBy: {
      id: { type: Schema.Types.ObjectId, ref: "Admin" },
      name: { type: String },
    },
  },
  { timestamps: true, versionKey: false },
);

export type StoreSettingRecord = InferSchemaType<
  typeof storeSettingSchema
> & {
  _id: string;
  updatedAt?: Date;
};

export const StoreSetting = model("StoreSetting", storeSettingSchema);
