import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-test-secret";

const { createApp } = await import("../src/app.js");

const app = createApp({ NODE_ENV: "test", CORS_ORIGINS: ["http://localhost:3000"] });

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
    instanceOpts: [{ launchTimeout: 60_000 }],
  });
  // The driver checks on its own only every minute here, so only a request can bring it back in time.
  await mongoose.connect(replSet.getUri("clothing_store_test"), { heartbeatFrequencyMS: 60_000 });
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
}, 60_000);

/** Starts the stopped MongoDB again on its port. On Windows the old process can take a moment to let go of its files. */
async function restart(server: MongoMemoryReplSet["servers"][number]) {
  for (let attempt = 1; ; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    try {
      return await server.start(true);
    } catch (error) {
      if (attempt === 5) throw error;
    }
  }
}

/** Waits until MongoDB, just restarted, takes writes again, checked on a connection of its own. */
async function waitUntilPrimary() {
  const client = new mongoose.mongo.MongoClient(replSet.getUri(), { directConnection: true, serverSelectionTimeoutMS: 30_000 });
  try {
    await vi.waitFor(async () => expect((await client.db("admin").command({ hello: 1 })).isWritablePrimary).toBe(true), { timeout: 30_000, interval: 250 });
  } finally {
    await client.close();
  }
}

describe("a dropped database connection", () => {
  // On Vercel the API is frozen between requests, so after sitting idle it often finds the
  // connection dropped. It used to answer 503 until the driver's next check found MongoDB again.
  it("is picked up again by the next request instead of answering 503", async () => {
    expect((await request(app).get("/api/v1/products")).status).toBe(200);

    const server = replSet.servers[0]!;
    const dropped = new Promise((resolve) => mongoose.connection.once("disconnected", resolve));
    await server.stop({ doCleanup: false, force: false });
    await dropped;
    await restart(server);
    await waitUntilPrimary();
    expect(mongoose.connection.readyState).toBe(mongoose.ConnectionStates.disconnected);

    const res = await request(app).get("/api/v1/products");
    expect(res.status).toBe(200);
    expect(mongoose.connection.readyState).toBe(mongoose.ConnectionStates.connected);
  }, 120_000);
});

describe("the health check, for uptime monitors", () => {
  // It asks MongoDB itself, so a monitor sees an outage, and an idle API with a dropped but
  // working connection isn't reported as down.
  it("answers 503 while MongoDB is down and 200 once it's back, even before the driver notices", async () => {
    const up = await request(app).get("/api/v1/health");
    expect(up.status).toBe(200);
    expect(up.body).toMatchObject({ status: "ok", database: "connected" });

    const server = replSet.servers[0]!;
    const dropped = new Promise((resolve) => mongoose.connection.once("disconnected", resolve));
    await server.stop({ doCleanup: false, force: false });
    await dropped;

    const down = await request(app).get("/api/v1/health");
    expect(down.status).toBe(503);
    expect(down.body).toMatchObject({ status: "error", database: "disconnected" });

    await restart(server);
    await waitUntilPrimary();
    // The driver still thinks the connection is gone (it checks only every minute here).
    expect(mongoose.connection.readyState).toBe(mongoose.ConnectionStates.disconnected);

    const back = await request(app).get("/api/v1/health");
    expect(back.status).toBe(200);
    expect(back.body).toMatchObject({ status: "ok", database: "connected" });
  }, 120_000);
});
