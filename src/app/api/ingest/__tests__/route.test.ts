import { beforeEach, describe, expect, it, vi } from "vitest";

const afterCallbacks: Array<() => unknown | Promise<unknown>> = [];

vi.mock("server-only", () => ({}));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (cb: () => unknown | Promise<unknown>) => {
      afterCallbacks.push(cb);
    },
  };
});

import {
  DEV_DEMO_API_KEY,
  getMemoryState,
  resetMemoryState,
} from "@/lib/db/memory-store";
import { resetMemoryRedisState } from "@/lib/redis/client";
import { POST } from "../route";

function makeRequest(
  body: string,
  options: {
    token?: string | null;
    streamHeader?: string;
    query?: string;
    contentLength?: string;
  } = {}
): Request {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (options.token !== null) {
    headers.set("Authorization", `Bearer ${options.token ?? DEV_DEMO_API_KEY}`);
  }
  if (options.streamHeader) {
    headers.set("X-PayloadPulse-Stream", options.streamHeader);
  }
  if (options.contentLength) {
    headers.set("Content-Length", options.contentLength);
  }
  return new Request(`http://localhost:3000/api/ingest${options.query ?? ""}`, {
    method: "POST",
    headers,
    body,
  });
}

describe("POST /api/ingest", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    afterCallbacks.length = 0;
    resetMemoryState();
    resetMemoryRedisState();
  });

  it("rejects missing or invalid API keys with 401", async () => {
    const missing = await POST(makeRequest("{}", { token: null }));
    expect(missing.status).toBe(401);

    const wrong = await POST(
      makeRequest("{}", { token: "pp_live_invalid_key_1234567890123456" })
    );
    expect(wrong.status).toBe(401);
  });

  it("enforces the 128KB payload size limit with 413", async () => {
    const oversized = JSON.stringify({ data: "x".repeat(135_000) });
    const res = await POST(
      makeRequest(oversized, { streamHeader: "stripe.invoice.paid" })
    );
    expect(res.status).toBe(413);

    const spoofedHeader = await POST(
      makeRequest('{"ok":true}', {
        streamHeader: "stripe.invoice.paid",
        contentLength: String(200_000),
      })
    );
    expect(spoofedHeader.status).toBe(413);
  });

  it("supports raw webhook body + header AND creates baseline, matches ok, detects & dedupes drift", async () => {
    // 1. Baseline
    const r1 = await POST(
      makeRequest(
        JSON.stringify({
          amount: 1900,
          customer_email: "maya@acme.io",
          api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH1234"].join("_"),
        }),
        { streamHeader: "stripe.invoice.paid" }
      )
    );
    expect(r1.status).toBe(202);
    const j1 = await r1.json();
    expect(j1.status).toBe("baseline_created");
    expect(j1.redactedFields).toBeGreaterThanOrEqual(2);

    // 2. Identical structure with different key order & values -> ok
    const r2 = await POST(
      makeRequest(
        JSON.stringify({
          api_key: ["sk", "live", "51OtherSecretKeyXYZ123456789"].join("_"),
          customer_email: "liam@other.dev",
          amount: 5900,
        }),
        { streamHeader: "stripe.invoice.paid" }
      )
    );
    expect(r2.status).toBe(202);
    const j2 = await r2.json();
    expect(j2.status).toBe("ok");

    // 3. Breaking drift (amount number -> string)
    const r3 = await POST(
      makeRequest(
        JSON.stringify({
          amount: "59.00",
          customer_email: "liam@other.dev",
          api_key: ["sk", "live", "51OtherSecretKeyXYZ123456789"].join("_"),
        }),
        { streamHeader: "stripe.invoice.paid" }
      )
    );
    expect(r3.status).toBe(202);
    const j3 = await r3.json();
    expect(j3.status).toBe("drift_detected");
    expect(j3.isNew).toBe(true);
    expect(j3.severity).toBe("breaking");
    expect(j3.occurrenceCount).toBe(1);
    expect(afterCallbacks).toHaveLength(1);

    // Verify stored sample is strictly redacted
    const storedEvent = getMemoryState().driftEvents.get(j3.driftEventId);
    expect(storedEvent?.redactedSampleJson).toEqual({
      amount: "59.00",
      customer_email: "[REDACTED:email]",
      api_key: "[REDACTED:sensitive_key]",
    });

    // 4. Duplicate drift increments occurrenceCount instead of creating a new event
    const r4 = await POST(
      makeRequest(
        JSON.stringify({
          amount: "99.00",
          customer_email: "ops@other.dev",
          api_key: ["sk", "live", "51AnotherSecretKeyXYZ12345678"].join("_"),
        }),
        { streamHeader: "stripe.invoice.paid" }
      )
    );
    expect(r4.status).toBe(202);
    const j4 = await r4.json();
    expect(j4.status).toBe("drift_detected");
    expect(j4.isNew).toBe(false);
    expect(j4.occurrenceCount).toBe(2);
    expect(getMemoryState().driftEvents.size).toBe(1);
  });

  it("supports { stream, payload } envelope format and rejects missing stream name", async () => {
    const missing = await POST(makeRequest('{"amount":100}'));
    expect(missing.status).toBe(400);

    const envelope = await POST(
      makeRequest(
        JSON.stringify({
          stream: "agent.search_tool",
          payload: { query: "drift linter", count: 3 },
        })
      )
    );
    expect(envelope.status).toBe(202);
    const json = await envelope.json();
    expect(json.status).toBe("baseline_created");
    expect(json.stream).toBe("agent.search_tool");
  });
});
