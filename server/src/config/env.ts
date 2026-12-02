import { z } from "zod";

/**
 * Environment configuration, validated once at startup.
 * Secrets live only on the server; nothing here is ever sent to the frontend.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).optional(),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  JWT_SECRET: z.string().min(32).optional(),
  JWT_EXPIRES_IN: z.string().default("1d"),
  /** "true" turns on the Swagger docs at /api/docs in production (always on in development). */
  API_DOCS: z.enum(["true", "false"]).optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment configuration:", z.treeifyError(parsed.error));
    throw new Error("Invalid environment configuration");
  }

  const env = parsed.data;
  if (env.NODE_ENV === "production") {
    if (!env.MONGODB_URI) throw new Error("MONGODB_URI is required in production");
    if (!env.JWT_SECRET) throw new Error("JWT_SECRET is required in production");
  }
  return env;
}

export const env = loadEnv();
