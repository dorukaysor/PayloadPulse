import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
}

const DEFAULT_DEDUP_WINDOW_SECONDS = 3600;

interface MemoryRedisState {
  rateBuckets: Map<string, number[]>;
  dedupLocks: Map<string, number>;
}

const globalForRedis = globalThis as typeof globalThis & {
  __payloadPulseRedisMemory?: MemoryRedisState;
};

function getMemoryRedisState(): MemoryRedisState {
  if (!globalForRedis.__payloadPulseRedisMemory) {
    globalForRedis.__payloadPulseRedisMemory = {
      rateBuckets: new Map(),
      dedupLocks: new Map(),
    };
  }
  return globalForRedis.__payloadPulseRedisMemory;
}

export function resetMemoryRedisState(): void {
  globalForRedis.__payloadPulseRedisMemory = {
    rateBuckets: new Map(),
    dedupLocks: new Map(),
  };
}

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

let cachedRedis: Redis | null = null;
const cachedLimiters = new Map<number, Ratelimit>();

function getRedisClient(): Redis {
  if (!cachedRedis) {
    cachedRedis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!.trim(),
      token: process.env.UPSTASH_REDIS_REST_TOKEN!.trim(),
    });
  }
  return cachedRedis;
}

function getRateLimiter(limitPerMinute: number): Ratelimit {
  let limiter = cachedLimiters.get(limitPerMinute);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: getRedisClient(),
      limiter: Ratelimit.slidingWindow(limitPerMinute, "1 m"),
      prefix: "pp:ingest",
    });
    cachedLimiters.set(limitPerMinute, limiter);
  }
  return limiter;
}

/**
 * Sliding-window rate limit check keyed by projectId.
 * Falls back to an in-memory window when Upstash env vars are unset in non-production.
 */
export async function checkIngestRateLimit(
  projectId: string,
  limitPerMinute: number
): Promise<RateLimitResult> {
  if (isUpstashConfigured()) {
    const result = await getRateLimiter(limitPerMinute).limit(projectId);
    return {
      allowed: result.success,
      limit: result.limit,
      remaining: result.remaining,
      resetAtMs: result.reset,
    };
  }

  const state = getMemoryRedisState();
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (state.rateBuckets.get(projectId) ?? []).filter(
    (ts) => ts > windowStart
  );

  if (timestamps.length >= limitPerMinute) {
    state.rateBuckets.set(projectId, timestamps);
    return {
      allowed: false,
      limit: limitPerMinute,
      remaining: 0,
      resetAtMs: timestamps[0] + 60_000,
    };
  }

  timestamps.push(now);
  state.rateBuckets.set(projectId, timestamps);
  return {
    allowed: true,
    limit: limitPerMinute,
    remaining: Math.max(0, limitPerMinute - timestamps.length),
    resetAtMs: now + 60_000,
  };
}

/**
 * Acquires a 1-hour deduplication lock for `(streamId, detectedHash)`.
 * Returns `true` when this alert should be sent, or `false` if already alerted within the window.
 */
export async function acquireAlertDedupLock(
  streamId: string,
  detectedHash: string,
  windowSeconds = DEFAULT_DEDUP_WINDOW_SECONDS
): Promise<boolean> {
  const key = `pp:alert:${streamId}:${detectedHash}`;

  if (isUpstashConfigured()) {
    const redis = getRedisClient();
    const res = await redis.set(key, "1", { nx: true, ex: windowSeconds });
    return res === "OK";
  }

  const state = getMemoryRedisState();
  const now = Date.now();
  const existingExpiry = state.dedupLocks.get(key);
  if (existingExpiry && existingExpiry > now) {
    return false;
  }

  state.dedupLocks.set(key, now + windowSeconds * 1000);
  return true;
}
