import { describe, expect, it } from "vitest";
import {
  extractBearerToken,
  generateApiKey,
  hashApiKey,
  isValidApiKeyFormat,
  safeCompareHashes,
} from "../api-keys";

describe("api-keys", () => {
  it("generates unique pp_live_ keys with deterministic SHA-256 hashes", () => {
    const first = generateApiKey();
    const second = generateApiKey();

    expect(first.plaintext).not.toBe(second.plaintext);
    expect(isValidApiKeyFormat(first.plaintext)).toBe(true);
    expect(first.prefix.startsWith("pp_live_")).toBe(true);
    expect(hashApiKey(first.plaintext)).toBe(first.hash);
    expect(safeCompareHashes(first.hash, hashApiKey(first.plaintext))).toBe(true);
    expect(safeCompareHashes(first.hash, second.hash)).toBe(false);
  });

  it("extracts Bearer tokens case-insensitively", () => {
    expect(extractBearerToken("Bearer pp_live_abc123")).toBe("pp_live_abc123");
    expect(extractBearerToken("bearer token-xyz")).toBe("token-xyz");
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });
});
