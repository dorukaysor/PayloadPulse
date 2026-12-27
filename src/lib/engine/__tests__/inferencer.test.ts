import { describe, expect, it } from "vitest";
import { hashSchema } from "../hash.server";
import { inferSchema } from "../inferencer";

describe("inferSchema & hashSchema", () => {
  it("infers primitives, nested objects, and empty/homogeneous/heterogeneous arrays", () => {
    const ast = inferSchema({
      id: "evt_123",
      amount: 1900,
      paid: true,
      refundedAt: null,
      empty: [],
      tags: ["pro", "annual"],
      mixed: [1, "two", null],
    });

    expect(ast).toEqual({
      kind: "object",
      properties: {
        amount: { kind: "number" },
        empty: { kind: "array", element: { kind: "unknown" } },
        id: { kind: "string" },
        mixed: {
          kind: "array",
          element: {
            kind: "union",
            members: [
              { kind: "null" },
              { kind: "number" },
              { kind: "string" },
            ],
          },
        },
        paid: { kind: "boolean" },
        refundedAt: { kind: "null" },
        tags: { kind: "array", element: { kind: "string" } },
      },
    });
  });

  it("produces identical SHA-256 hashes regardless of key ordering or values", () => {
    const first = inferSchema({
      z: "hello",
      a: 42,
      nested: { b: true, a: [1, 2, 3] },
    });
    const second = inferSchema({
      nested: { a: [999], b: false },
      a: -10,
      z: "different value",
    });

    expect(hashSchema(first)).toBe(hashSchema(second));
  });

  it("produces different hashes when structure or type changes", () => {
    const baseline = inferSchema({ amount: 100 });
    const flipped = inferSchema({ amount: "100" });

    expect(hashSchema(baseline)).not.toBe(hashSchema(flipped));
  });
});
