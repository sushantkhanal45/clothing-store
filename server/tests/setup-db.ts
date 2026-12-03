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
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
      // Every test file starts its own MongoDB at the same time; on a busy computer one can take
      // longer than the library's 10 seconds, which used to fail a whole file now and then.
      instanceOpts: [{ launchTimeout: 60_000 }],
    });
    await mongoose.connect(replSet.getUri("clothing_store_test"));
    await mongoose.connection.syncIndexes();
  }, 120_000);

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });
}
