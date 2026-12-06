
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { AppError } from "../errors/app-error.js";

const TOKEN_ISSUER = "clothing-store-api";
const TOKEN_AUDIENCE = "clothing-store-admin";

/** A sign-in lifetime: a whole number and s, m, h or d. */
export const JWT_DURATION = /^(\d+)(s|m|h|d)$/;

interface AdminTokenPayload {
  sub: string;
  email: string;
  /** The admin's session version when signing in. Changing the password raises it, ending older sign-ins. Missing in tokens from before it existed: 0. */
  ver?: number;
  /** This sign-in's own id, so signing out can end just this one (see EndedSession). Missing in tokens from before it existed. */
  sid?: string;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

/** How long a sign-in lasts: JWT_EXPIRES_IN, e.g. 30s, 15m, 12h or 1d (checked at startup in env.ts). */
export function adminTokenLifetimeSeconds(): number {
  const value = process.env.JWT_EXPIRES_IN ?? "1d";
  const match = JWT_DURATION.exec(value);

  if (!match) {
    throw new Error(
      "JWT_EXPIRES_IN must use a valid duration such as 30s, 15m, 12h or 1d",
    );
  }

  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 60 * 60 * 24,
  };
  const seconds = Number(match[1]) * multipliers[match[2]!]!;

  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error("JWT_EXPIRES_IN must be a positive valid duration");
  }

  return seconds;
}

/** The placeholder in server/.env.example. It's public, so with it anyone could make an admin sign-in. */
export const EXAMPLE_JWT_SECRET = /^change-me/i;

function getSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }
  // Refused here rather than at start-up, so the shop keeps working while the admin is locked.
  if (process.env.NODE_ENV === "production" && EXAMPLE_JWT_SECRET.test(secret)) {
    throw new AppError(
      503,
      "Admin sign-in is off: the server's JWT_SECRET is still the example from .env.example, which anyone can read. Set a new random one in the hosting settings.",
      "JWT_SECRET_IS_EXAMPLE",
    );
  }

  return secret;
}

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function sign(value: string): string {
  return createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

export function createAdminToken(admin: {
  id: string;
  email: string;
  sessionVersion: number;
}): string {
  const now = Math.floor(Date.now() / 1000);

  const header = encode({
    alg: "HS256",
    typ: "JWT",
  });

  const payload: AdminTokenPayload = {
    sub: admin.id,
    email: admin.email,
    ver: admin.sessionVersion,
    sid: randomBytes(16).toString("base64url"),
    iss: TOKEN_ISSUER,
    aud: TOKEN_AUDIENCE,
    iat: now,
    exp: now + adminTokenLifetimeSeconds(),
  };

  const encodedPayload = encode(payload);
  const unsignedToken = `${header}.${encodedPayload}`;

  return `${unsignedToken}.${sign(unsignedToken)}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const parts = token.split(".");

    if (parts.length !== 3) return null;

    const [header, payload, signature] = parts;

    if (!header || !payload || !signature) return null;

    const decodedHeader = JSON.parse(
      Buffer.from(header, "base64url").toString("utf8"),
    );

    if (
      decodedHeader.alg !== "HS256" ||
      decodedHeader.typ !== "JWT"
    ) {
      return null;
    }

    const unsignedToken = `${header}.${payload}`;
    const expectedSignature = Buffer.from(sign(unsignedToken), "base64url");
    const receivedSignature = Buffer.from(signature, "base64url");

    if (
      expectedSignature.length !== receivedSignature.length ||
      !timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      return null;
    }

    const decodedPayload = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as AdminTokenPayload;

    const now = Math.floor(Date.now() / 1000);

    if (
      typeof decodedPayload.sub !== "string" ||
      !decodedPayload.sub ||
      typeof decodedPayload.email !== "string" ||
      (decodedPayload.ver !== undefined && !Number.isSafeInteger(decodedPayload.ver)) ||
      (decodedPayload.sid !== undefined && (typeof decodedPayload.sid !== "string" || !decodedPayload.sid)) ||
      decodedPayload.iss !== TOKEN_ISSUER ||
      decodedPayload.aud !== TOKEN_AUDIENCE ||
      typeof decodedPayload.exp !== "number" ||
      decodedPayload.exp <= now ||
      typeof decodedPayload.iat !== "number" ||
      // Signed "in the future" by more than a minute: not one of ours. A minute allows for the
      // clocks of two servers (Vercel runs several) being slightly apart.
      decodedPayload.iat > now + 60
    ) {
      return null;
    }

    return decodedPayload;
  } catch {
    return null;
  }
}
