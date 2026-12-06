import { z } from "zod";
import { EXAMPLE_JWT_SECRET, JWT_DURATION } from "../core/security/admin-token.js";

/** An optional setting; an empty value counts as not set. */
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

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
  /** How long an admin stays signed in: 30s, 15m, 12h, 1d… The cookie lasts the same. */
  JWT_EXPIRES_IN: z
    .string()
    .regex(JWT_DURATION, "Use a duration such as 30m, 12h or 1d")
    .refine((value) => Number.parseInt(value, 10) > 0, "Must be longer than 0")
    .default("1d"),
  /** "true" turns on the Swagger docs at /api/docs in production (always on in development). */
  API_DOCS: z.enum(["true", "false"]).optional(),
  /** The shop's address, for links in emails. Defaults to the first of CORS_ORIGINS. */
  SITE_URL: optional(z.url({ protocol: /^https?$/, error: "Use the shop's full address, e.g. https://myshop.com" })),
  /**
   * Email, for password reset links. Without SMTP_HOST, SMTP_USER and SMTP_PASS no email is sent:
   * development prints it in the server log instead. Gmail: smtp.gmail.com with an app password.
   */
  SMTP_HOST: optional(z.string()),
  /** 465 (TLS from the start) or 587 (STARTTLS). */
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: optional(z.string()),
  SMTP_PASS: optional(z.string()),
  /** Who emails come from, e.g. "My Shop <shop@gmail.com>". Defaults to SMTP_USER. */
  MAIL_FROM: optional(z.string()),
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
    // Admin sign-in refuses it (core/security/admin-token.ts); this says why in the logs.
    if (EXAMPLE_JWT_SECRET.test(env.JWT_SECRET)) console.error("[env] JWT_SECRET is still the example from .env.example: admin sign-in stays off until it's changed.");
  }
  return env;
}

export const env = loadEnv();
