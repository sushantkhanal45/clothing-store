import mongoose from "mongoose";

/**
 * MongoDB Atlas connection.
 * Atlas clusters are replica sets, so multi-document transactions
 * (order creation + inventory decrement) are available.
 */
let listening = false;

export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set("strictQuery", true);

  // Once only: connectDatabase may be called again when retrying.
  if (!listening) {
    listening = true;
    mongoose.connection.on("connected", () => console.info("[db] connected"));
    mongoose.connection.on("disconnected", () => console.warn("[db] disconnected"));
    mongoose.connection.on("error", (error: Error) => console.error(`[db] error: ${error.message.split(". ")[0]}`));
  }

  const connected = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    // Off everywhere: buildIndexes builds them instead, below.
    autoIndex: false,
  });
  void buildIndexes();
  return connected;
}

let indexes: Promise<void> | undefined;

/**
 * Builds the indexes every schema declares, once per process, in the background after connecting.
 * The unique ones keep the data whole: one order per checkout (idempotencyKey) even when it's sent
 * twice at once, one order number, product slug and SKU each, one admin per email. The others keep
 * lookups fast. Production used to skip them (Mongoose's autoIndex was off there), so a database
 * set up only by the live API never had them.
 *
 * Each index is one call, all at once; one that's already there is a quick no-op. One that can't
 * be built, as when duplicates are already saved, is logged and the API carries on. (Mongoose's
 * autoIndex and createIndexes report such a failure as a model "error" event, which throws when
 * nothing listens.)
 */
export function buildIndexes(): Promise<void> {
  indexes ??= Promise.all(
    Object.values(mongoose.models).flatMap((model) =>
      model.schema.indexes().map(([fields, options]) =>
        model.collection.createIndex(fields as mongoose.mongo.IndexSpecification, options as mongoose.mongo.CreateIndexesOptions).then(
          () => undefined,
          (error: Error) =>
            console.error(`[db] couldn't build the index ${JSON.stringify(fields)} on ${model.collection.collectionName}: ${error.message}`),
        ),
      ),
    ),
  ).then(() => undefined);
  return indexes;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

/**
 * Whether MongoDB answers a ping within `waitMs`, whatever the connection last reported: the
 * health check's answer. After the API sat idle on Vercel the connection often reads as dropped
 * while MongoDB is fine, and the ping finds it again (for the next requests too). False when the
 * API never connected or MongoDB doesn't answer in time.
 */
export function databaseAnswers(waitMs: number): Promise<boolean> {
  const client = mongoose.connection.getClient() as ReturnType<typeof mongoose.connection.getClient> | undefined;
  if (!client) return Promise.resolve(false);

  const ping = client
    .db("admin")
    .command({ ping: 1 })
    .then(
      () => true,
      () => false,
    );
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(resolve, waitMs, false);
  });
  return Promise.race([ping, timeout]).finally(() => clearTimeout(timer));
}

let reconnecting: Promise<boolean> | null = null;

/**
 * True when MongoDB is connected, or is again within `waitMs`. A dropped connection is common on
 * Vercel, where the API is frozen between requests: the driver only notices MongoDB is back at its
 * next check, up to 10 seconds later. A ping makes it look straight away. False when the API never
 * connected (no database set up) or MongoDB doesn't answer in time.
 */
export function waitForDatabase(waitMs: number): Promise<boolean> {
  if (isDatabaseConnected()) return Promise.resolve(true);
  const client = mongoose.connection.getClient() as ReturnType<typeof mongoose.connection.getClient> | undefined;
  if (!client) return Promise.resolve(false);

  // One ping at a time, however many requests are waiting for it.
  reconnecting ??= client
    .db("admin")
    .command({ ping: 1 })
    .then(isDatabaseConnected, () => false)
    .finally(() => {
      reconnecting = null;
    });
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(resolve, waitMs, false);
  });
  return Promise.race([reconnecting, timeout]).finally(() => clearTimeout(timer));
}
