import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

/**
 * The API on Vercel (the server's entrypoint in vercel.json). Vercel doesn't wait for listen():
 * it passes each request to the app exported here. It does wait for this module to load, so the
 * database is connected before the first request. To run the API yourself, use server.ts.
 */
if (env.MONGODB_URI) await connectDatabase(env.MONGODB_URI);

export default createApp(env);
