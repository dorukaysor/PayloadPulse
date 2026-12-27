import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getMemoryState, resetMemoryState } from "@/lib/db/memory-store";
import { GET } from "../route";

describe("GET /api/cron/cleanup", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    process.env.CRON_SECRET = "test-cron-secret";
    resetMemoryState();
  });

  it("rejects unauthorized requests with 401 and returns 503 if secret is unset", async () => {
    const bad = await GET(
      new Request("http://localhost:3000/api/cron/cleanup", {
        headers: { Authorization: "Bearer wrong" },
      })
    );
    expect(bad.status).toBe(401);

    delete process.env.CRON_SECRET;
    const unconfigured = await GET(
      new Request("http://localhost:3000/api/cron/cleanup")
    );
    expect(unconfigured.status).toBe(503);
  });

  it("deletes expired drift events beyond project retentionDays", async () => {
    const state = getMemoryState();
    const project = Array.from(state.projects.values())[0];
    project.retentionDays = 7;

    state.streams.set("stream-1", {
      id: "stream-1",
      projectId: project.id,
      name: "test.stream",
      baselineSchemaJson: { kind: "object", properties: {} },
      baselineHash: "h1",
      mutedPathsJson: [],
      lastSeenAt: new Date(),
      eventCount: 1,
      createdAt: new Date(),
    });

    const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000);
    const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);

    state.driftEvents.set("old-evt", {
      id: "old-evt",
      streamId: "stream-1",
      previousHash: "h1",
      detectedHash: "h2",
      severity: "breaking",
      diffJson: [],
      detectedSchemaJson: { kind: "object", properties: {} },
      redactedSampleJson: {},
      zodPatch: "",
      tsPatch: "",
      status: "open",
      occurrenceCount: 1,
      detectedAt: tenDaysAgo,
      lastSeenAt: tenDaysAgo,
    });

    state.driftEvents.set("new-evt", {
      id: "new-evt",
      streamId: "stream-1",
      previousHash: "h1",
      detectedHash: "h3",
      severity: "non_breaking",
      diffJson: [],
      detectedSchemaJson: { kind: "object", properties: {} },
      redactedSampleJson: {},
      zodPatch: "",
      tsPatch: "",
      status: "open",
      occurrenceCount: 1,
      detectedAt: twoDaysAgo,
      lastSeenAt: twoDaysAgo,
    });

    const res = await GET(
      new Request("http://localhost:3000/api/cron/cleanup", {
        headers: { Authorization: "Bearer test-cron-secret" },
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.deletedDriftEvents).toBe(1);
    expect(state.driftEvents.has("old-evt")).toBe(false);
    expect(state.driftEvents.has("new-evt")).toBe(true);
  });
});
