import mongoose, { type Model } from "mongoose";

/**
 * Sign-ins ended by signing out. Signing out clears the cookie in that browser, but a copy of
 * it (taken from a shared computer, say) would still work until it runs out. Each sign-in has
 * its own id (`sid` in the token), and signing out records it here, so the API refuses that
 * sign-in from anywhere while every other one carries on.
 *
 * Kept until the sign-in would have run out anyway; then MongoDB deletes the record.
 */
interface EndedSessionRecord {
  /** The sign-in's id. */
  _id: string;
  /** When the sign-in would have run out. */
  until: Date;
}

const endedSessionSchema = new mongoose.Schema<EndedSessionRecord>(
  {
    _id: { type: String, required: true },
    until: { type: Date, required: true },
  },
  { versionKey: false },
);
endedSessionSchema.index({ until: 1 }, { expireAfterSeconds: 0 });

export const EndedSession: Model<EndedSessionRecord> =
  (mongoose.models.EndedSession as Model<EndedSessionRecord> | undefined) ??
  mongoose.model<EndedSessionRecord>("EndedSession", endedSessionSchema, "ended_sessions");
