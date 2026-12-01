import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll } from "vitest";

/**
 * In-memory MongoDB for tests. A one-node replica set, because order creation uses
 * transactions (like Atlas). The first run downloads a MongoDB binary (cached afterwards).
 */
export function useTestDatabase() {
  let replSet: MongoMemoryReplSet;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(replSet.getUri("clothing_store_test"));
    await mongoose.connection.syncIndexes();
  }, 120_000);

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });
}
