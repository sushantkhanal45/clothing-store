
import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

const SCRYPT_OPTIONS = {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      KEY_LENGTH,
      SCRYPT_OPTIONS,
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derivedKey = await deriveKey(password, salt);

  return [
    "scrypt",
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt.toString("base64url"),
    derivedKey.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split("$");

  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }

  const [, n, r, p, saltString, hashString] = parts;

  const N = Number(n);
  const rValue = Number(r);
  const pValue = Number(p);

  if (
    N !== SCRYPT_OPTIONS.N ||
    rValue !== SCRYPT_OPTIONS.r ||
    pValue !== SCRYPT_OPTIONS.p ||
    !saltString ||
    !hashString
  ) {
    return false;
  }

  try {
    const salt = Buffer.from(saltString, "base64url");
    const originalHash = Buffer.from(hashString, "base64url");

    if (
      salt.length !== SALT_LENGTH ||
      originalHash.length !== KEY_LENGTH
    ) {
      return false;
    }

    const derivedKey = await deriveKey(password, salt);

    return timingSafeEqual(derivedKey, originalHash);
  } catch {
    return false;
  }
}
