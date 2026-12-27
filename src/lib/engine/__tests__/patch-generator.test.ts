import { describe, expect, it } from "vitest";
import { inferSchema } from "../inferencer";
import {
  generateSchemaDiffText,
  generateTypeScriptInterface,
  generateZodSchema,
} from "../patch-generator";

describe("patch-generator", () => {
  it("emits valid Zod schema with quoted special keys and nullable unions", () => {
    const ast = inferSchema({
      id: "evt_1",
      "x-request-id": "req_1",
      values: [1, null],
      nested: { ok: true },
    });

    const zodCode = generateZodSchema(ast, "stripe.invoice.paid");
    expect(zodCode).toContain(`import { z } from "zod";`);
    expect(zodCode).toContain("export const StripeInvoicePaidSchema = z.object({");
    expect(zodCode).toContain(`"x-request-id": z.string(),`);
    expect(zodCode).toContain("values: z.array(z.number().nullable()),");
    expect(zodCode).toContain("export type StripeInvoicePaid = z.infer<typeof StripeInvoicePaidSchema>;");
  });

  it("emits TypeScript interface and unified diff", () => {
    const baseline = inferSchema({ amount: 100, currency: "usd" });
    const incoming = inferSchema({ amount: "100", currency: "usd", fee: 5 });

    const ts = generateTypeScriptInterface(baseline, "Invoice");
    expect(ts).toContain("export interface Invoice {");
    expect(ts).toContain("  amount: number;");

    const diff = generateSchemaDiffText(baseline, incoming, "Invoice");
    expect(diff).toContain("-  amount: number;");
    expect(diff).toContain("+  amount: string;");
    expect(diff).toContain("+  fee: number;");
  });
});
