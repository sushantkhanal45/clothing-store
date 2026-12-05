import type { IncrementResponse, Options, Store } from "express-rate-limit";
import mongoose, { type Model } from "mongoose";

/**
 * Rate-limit counters kept in MongoDB, so every copy of the API counts together.
 *
 * On Vercel each request may land on a different serverless instance, and instances are thrown
 * away and started again all the time. express-rate-limit's default store keeps counts in the
 * instance's memory, so there "10 tries per 15 minutes" quietly became 10 per instance. Here the
 * count lives in the database the API already uses.
 */
interface RateLimitRecord {
  /** The limiter's prefix and the client's key (its IP address), e.g. "login:203.0.113.7". */
  _id: string;
  hits: number;
  /** When this window ends and the count starts again. MongoDB deletes the record soon after. */
  resetAt: Date;
}

const rateLimitSchema = new mongoose.Schema<RateLimitRecord>(
  {
    _id: { type: String, required: true },
    hits: { type: Number, required: true },
    resetAt: { type: Date, required: true },
  },
  { versionKey: false },
);
// Housekeeping only: an expired record is already treated as zero by increment().
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit: Model<RateLimitRecord> =
  (mongoose.models.RateLimit as Model<RateLimitRecord> | undefined) ??
  mongoose.model<RateLimitRecord>("RateLimit", rateLimitSchema, "rate_limits");

/**
 * Production turns Mongoose's autoIndex off, so the clean-up index is made here, once, the first
 * time a limit is counted. If that fails the limits still work; old records just stay longer.
 */
let indexReady: Promise<void> | undefined;
function ensureIndex() {
  indexReady ??= RateLimit.createIndexes().then(
    () => undefined,
    (error: Error) => console.warn(`[rate-limit] couldn't create the clean-up index: ${error.message}`),
  );
  return indexReady;
}

export class MongoRateLimitStore implements Store {
  /** Counts are shared between instances, unlike the default memory store. */
  localKeys = false;
  prefix: string;
  private windowMs = 60_000;

  constructor(prefix: string) {
    this.prefix = `${prefix}:`;
  }

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  private id(key: string) {
    return `${this.prefix}${key}`;
  }

  async get(key: string) {
    const record = await RateLimit.findById(this.id(key)).lean<RateLimitRecord>();
    if (!record || record.resetAt <= new Date()) return undefined;
    return { totalHits: record.hits, resetTime: record.resetAt };
  }

  /** One atomic update: adds a hit, or starts a new window if there's none or the last one ended. */
  async increment(key: string): Promise<IncrementResponse> {
    void ensureIndex();
    const now = new Date();
    const windowOpen = { $gt: ["$resetAt", now] };

    const record = await RateLimit.findOneAndUpdate(
      { _id: this.id(key) },
      [
        {
          $set: {
            hits: { $cond: [windowOpen, { $add: ["$hits", 1] }, 1] },
            resetAt: { $cond: [windowOpen, "$resetAt", new Date(now.getTime() + this.windowMs)] },
          },
        },
      ],
      { upsert: true, returnDocument: "after", updatePipeline: true },
    ).lean<RateLimitRecord>();

    return { totalHits: record!.hits, resetTime: record!.resetAt };
  }

  /** Takes a hit back (skipSuccessfulRequests), only while its window is still open. */
  async decrement(key: string) {
    await RateLimit.updateOne(
      { _id: this.id(key), resetAt: { $gt: new Date() }, hits: { $gt: 0 } },
      { $inc: { hits: -1 } },
    );
  }

  async resetKey(key: string) {
    await RateLimit.deleteOne({ _id: this.id(key) });
  }
}
