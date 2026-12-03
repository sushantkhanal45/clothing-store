
import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

const TOKEN_ISSUER = "clothing-store-api";
const TOKEN_AUDIENCE = "clothing-store-admin";

interface AdminTokenPayload {
  sub: string;
  email: string;
  /** The admin's session version when signing in. Changing the password raises it, ending older sign-ins. Missing in tokens from before it existed: 0. */
  ver?: number;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

/**
 * Supports durations such as 30s, 15m, 12h and 1d.
 */
function getExpirySeconds(): number {
  const value = process.env.JWT_EXPIRES_IN ?? "1d";
  const match = /^(\d+)(s|m|h|d)$/.exec(value);

  if (!match) {
    throw new Error(
      "JWT_EXPIRES_IN must use a valid duration such as 30s, 15m, 12h or 1d",
    );
  }

  const amount = Number(match[1]);
  const unit = match[2];

  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 60 * 60 * 24,
  };

  const multiplier = multipliers[unit!];

if (!multiplier) {
  throw new Error("Unsupported JWT_EXPIRES_IN unit");
}

const seconds = amount * multiplier;

  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error("JWT_EXPIRES_IN must be a positive valid duration");
  }

  return seconds;
}

function getSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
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
    iss: TOKEN_ISSUER,
    aud: TOKEN_AUDIENCE,
    iat: now,
    exp: now + getExpirySeconds(),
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
      decodedPayload.iss !== TOKEN_ISSUER ||
      decodedPayload.aud !== TOKEN_AUDIENCE ||
      typeof decodedPayload.exp !== "number" ||
      decodedPayload.exp <= now ||
      typeof decodedPayload.iat !== "number" ||
      decodedPayload.iat > now
    ) {
      return null;
    }

    return decodedPayload;
  } catch {
    return null;
  }
}
