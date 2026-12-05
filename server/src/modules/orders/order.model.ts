
import { ORDER_SOURCES, ORDER_STATUSES, PAYMENT_METHODS } from "@clothing-store/shared";
import {
  model,
  Schema,
  type InferSchemaType,
  type Types,
} from "mongoose";

/**
 * Snapshot of what was purchased at the price charged.
 * Later product edits do not change existing order records.
 */
const orderItemSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    variantId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    sku: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    size: {
      type: String,
      required: true,
    },
    colour: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    image: {
      url: String,
      alt: String,
    },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },

    /**
     * From the checkout's Idempotency-Key header.
     * A retried submit returns the original order instead of creating another.
     */
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
    },

    /**
     * SHA-256 fingerprint of the checkout payload.
     * Prevents the same idempotency key from being reused
     * with different checkout details.
     */
    idempotencyFingerprint: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "PENDING",
      index: true,
    },

    /**
     * The website, or where the admin says an order it entered came from.
     * Orders saved before this field existed came from the website.
     */
    source: {
      type: String,
      enum: ORDER_SOURCES,
      default: "WEBSITE",
    },

    customer: {
      fullName: {
        type: String,
        required: true,
      },
      phone: {
        type: String,
        required: true,
        index: true,
      },
      province: {
        type: String,
        required: true,
      },
      district: {
        type: String,
        required: true,
      },
      municipality: {
        type: String,
        required: true,
      },
      ward: {
        type: Number,
        required: true,
      },
      tole: {
        type: String,
        required: true,
      },
      landmark: String,
      instructions: String,
    },

    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS.map((method) => method.value),
      required: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    deliveryFee: {
      type: Number,
      required: true,
      min: 0,
    },

    /** Money off, given by the shop on an order it entered itself. */
    discount: {
      type: Number,
      min: 0,
      default: 0,
    },

    /** subtotal + deliveryFee - discount */
    total: {
      type: Number,
      required: true,
      min: 0,
    },

    statusHistory: {
      type: [
        {
          status: {
            type: String,
            enum: ORDER_STATUSES,
            required: true,
          },
          at: {
            type: Date,
            default: () => new Date(),
          },
          note: String,

          /**
           * Admin who made the change.
           * Empty for the customer placing the order.
           */
          by: {
            id: {
              type: Schema.Types.ObjectId,
              ref: "Admin",
            },
            name: String,
          },

          _id: false,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

orderSchema.index({ createdAt: -1 });

export type OrderRecord = InferSchemaType<typeof orderSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

export const Order = model("Order", orderSchema);

/**
 * Sequence counters.
 * Example: { _id: "order:261130", seq: 7 }
 * represents the 7th order of the day.
 */
const counterSchema = new Schema({
  _id: {
    type: String,
    required: true,
  },
  seq: {
    type: Number,
    required: true,
    default: 0,
  },
});

export const Counter = model("Counter", counterSchema);
