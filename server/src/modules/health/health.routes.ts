import { Router } from "express";
import { databaseAnswers } from "../../config/database.js";

export const healthRouter = Router();

/** How long the check waits for MongoDB, the same as a request waits for a dropped connection. */
const DATABASE_WAIT_MS = 5_000;

/**
 * For uptime checks (UptimeRobot opens it every few minutes). It asks MongoDB itself instead of
 * trusting the connection's last state, so a monitor only has to look at the status: 200 when the
 * API and the database answer, 503 when the database doesn't. Never kept anywhere, so an old 200
 * can't hide an outage (and it isn't among the answers Vercel keeps, see routes.ts).
 */
healthRouter.get("/", async (_req, res) => {
  const connected = await databaseAnswers(DATABASE_WAIT_MS);
  res.set("Cache-Control", "no-store");
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "error",
    database: connected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});
