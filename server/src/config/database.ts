import mongoose from "mongoose";

/**
 * MongoDB Atlas connection.
 * Atlas clusters are replica sets, so multi-document transactions
 * (order creation + inventory decrement) are available.
 */
export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set("strictQuery", true);

  mongoose.connection.on("connected", () => console.info("[db] connected"));
  mongoose.connection.on("disconnected", () => console.warn("[db] disconnected"));
  mongoose.connection.on("error", (error) => console.error("[db] error", error));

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
