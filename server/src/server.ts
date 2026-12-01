import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

const RETRY_MS = 15_000;

/**
 * Development: keep the API up even when MongoDB can't be reached (e.g. Atlas hasn't
 * allowed this computer's IP yet), retry in the background, and answer database routes
 * with a clear 503 meanwhile. Production fails fast instead.
 */
async function connectWithRetry(uri: string): Promise<void> {
  try {
    await connectDatabase(uri);
  } catch (error) {
    const reason = error instanceof Error ? error.message.split(". ")[0] : String(error);
    console.error(
      `[db] couldn't connect to MongoDB: ${reason}.\n` +
        `[db] Using Atlas? Add this computer's IP under Security > Network Access. Retrying in ${RETRY_MS / 1000}s...`,
    );
    setTimeout(() => void connectWithRetry(uri), RETRY_MS);
  }
}

async function bootstrap() {
  if (!env.MONGODB_URI) {
    console.warn("[db] MONGODB_URI not set: starting without a database (development only)");
  } else if (env.NODE_ENV === "production") {
    await connectDatabase(env.MONGODB_URI);
  } else {
    void connectWithRetry(env.MONGODB_URI);
  }

  const app = createApp(env);
  const server = app.listen(env.PORT, () => {
    console.info(`[server] listening on http://localhost:${env.PORT}/api/v1`);
  });

  const shutdown = async (signal: string) => {
    console.info(`[server] ${signal} received, shutting down`);
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  console.error("[server] failed to start", error);
  process.exit(1);
});
