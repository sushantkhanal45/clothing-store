
import mongoose, {
  type HydratedDocument,
  type Model,
} from "mongoose";

export const ADMIN_STATUSES = ["ACTIVE", "DISABLED"] as const;

export type AdminStatus = (typeof ADMIN_STATUSES)[number];

export interface AdminRecord {
  name: string;
  email: string;
  passwordHash: string;
  status: AdminStatus;
  lastLoginAt: Date | null;
  /** Raised each time the password changes. Sign-ins carry it, so older ones stop working. */
  sessionVersion: number;
  passwordChangedAt: Date | null;
  /** A "forgot password" link in progress: the SHA-256 of its token (never the token itself). */
  passwordReset?: { tokenHash: string; expiresAt: Date; requestedAt: Date } | null;
}

export type AdminDocument = HydratedDocument<AdminRecord>;

const adminSchema = new mongoose.Schema<AdminRecord>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    status: {
      type: String,
      enum: ADMIN_STATUSES,
      default: "ACTIVE",
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    sessionVersion: {
      type: Number,
      default: 0,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    passwordReset: {
      type: {
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        requestedAt: { type: Date, required: true },
        _id: false,
      },
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

export const Admin: Model<AdminRecord> =
  (mongoose.models.Admin as Model<AdminRecord> | undefined) ??
  mongoose.model<AdminRecord>("Admin", adminSchema);
