import { describe, expect, it } from "vitest";
import { diffSchemas } from "../diff";
import { inferSchema } from "../inferencer";

describe("diffSchemas", () => {
  it("detects breaking removals, type flips, and nullability changes", () => {
    const baseline = inferSchema({
      id: "inv_1",
      amount: 1900,
      customer_email: "a@b.com",
      meta: { plan: "indie" },
    });
    const incoming = inferSchema({
      id: "inv_2",
      amount: "1900",
      customer_email: null,
      added_flag: true,
    });

    const result = diffSchemas(baseline, incoming);
    expect(result.overallSeverity).toBe("breaking");
    expect(result.breakingCount).toBe(3);
    expect(result.nonBreakingCount).toBe(1);

    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "$.amount",
          kind: "type_changed",
          severity: "breaking",
          before: "number",
          after: "string",
        }),
        expect.objectContaining({
          path: "$.customer_email",
          kind: "nullability_changed",
          severity: "breaking",
        }),
        expect.objectContaining({
          path: "$.meta",
          kind: "removed_key",
          severity: "breaking",
        }),
        expect.objectContaining({
          path: "$.added_flag",
          kind: "added_key",
          severity: "non_breaking",
        }),
      ])
    );
  });

  it("classifies new optional keys as non_breaking", () => {
    const baseline = inferSchema({ id: "1", ok: true });
    const incoming = inferSchema({ id: "2", ok: true, trace_id: "abc" });

    const result = diffSchemas(baseline, incoming);
    expect(result.overallSeverity).toBe("non_breaking");
    expect(result.breakingCount).toBe(0);
    expect(result.nonBreakingCount).toBe(1);
  });

  it("treats refining an empty baseline array as non_breaking", () => {
    const baseline = inferSchema({ items: [] });
    const incoming = inferSchema({ items: [{ sku: "pro" }] });

    const result = diffSchemas(baseline, incoming);
    expect(result.overallSeverity).toBe("non_breaking");
    expect(result.breakingCount).toBe(0);
  });

  it("respects exact and wildcard muted paths", () => {
    const baseline = inferSchema({
      amount: 100,
      meta: { request_id: "1", retry: 0 },
    });
    const incoming = inferSchema({
      amount: 100,
      meta: { request_id: null, retry: "1" },
    });

    const result = diffSchemas(baseline, incoming, ["$.meta.*"]);
    expect(result.overallSeverity).toBeNull();
    expect(result.breakingCount).toBe(0);
    expect(result.mutedCount).toBe(2);
    expect(result.items.every((item) => item.muted)).toBe(true);
  });
});
