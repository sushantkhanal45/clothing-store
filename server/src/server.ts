import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function bootstrap() {
  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
  } else {
    console.warn("[db] MONGODB_URI not set: starting without a database (development only)");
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
