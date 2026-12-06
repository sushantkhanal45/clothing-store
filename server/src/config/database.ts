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

  return mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    autoIndex: process.env.NODE_ENV !== "production",
  });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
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
