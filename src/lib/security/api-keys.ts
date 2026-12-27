import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const API_KEY_PREFIX = "pp_live_";

export interface GeneratedApiKey {
  plaintext: string;
  hash: string;
  prefix: string;
}

/**
 * Generates a high-entropy project API key.
 * Only `hash` and `prefix` should ever be persisted; return `plaintext` once to the user.
 */
export function generateApiKey(): GeneratedApiKey {
  const secret = randomBytes(24).toString("base64url");
  const plaintext = `${API_KEY_PREFIX}${secret}`;
  return {
    plaintext,
    hash: hashApiKey(plaintext),
    prefix: plaintext.slice(0, API_KEY_PREFIX.length + 6),
  };
}

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

export function isValidApiKeyFormat(value: string): boolean {
  return /^pp_live_[A-Za-z0-9_-]{24,64}$/.test(value);
}

export function safeCompareHashes(aHex: string, bHex: string): boolean {
  if (aHex.length !== bHex.length) {
    return false;
  }
  const bufA = Buffer.from(aHex, "hex");
  const bufB = Buffer.from(bHex, "hex");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) {
    return null;
  }
  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    return null;
  }
  return match[1];
}
