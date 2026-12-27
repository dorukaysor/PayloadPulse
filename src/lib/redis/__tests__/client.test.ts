import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  acquireAlertDedupLock,
  checkIngestRateLimit,
  resetMemoryRedisState,
} from "../client";

describe("redis client (in-memory dev fallback)", () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetMemoryRedisState();
  });

  it("enforces sliding-window rate limits per project", async () => {
    const r1 = await checkIngestRateLimit("proj-1", 2);
    const r2 = await checkIngestRateLimit("proj-1", 2);
    const r3 = await checkIngestRateLimit("proj-1", 2);
    const other = await checkIngestRateLimit("proj-2", 2);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(other.allowed).toBe(true);
  });

  it("deduplicates identical stream/hash alert locks within window", async () => {
    const first = await acquireAlertDedupLock("stream-1", "hash-abc", 60);
    const second = await acquireAlertDedupLock("stream-1", "hash-abc", 60);
    const differentHash = await acquireAlertDedupLock("stream-1", "hash-xyz", 60);

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(differentHash).toBe(true);
  });
});
