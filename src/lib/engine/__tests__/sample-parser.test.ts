import { describe, expect, it } from "vitest";
import { parseSampleInput } from "../sample-parser";

describe("parseSampleInput", () => {
  it("parses raw JSON payloads", () => {
    const result = parseSampleInput(`{"type":"invoice.paid","amount":1900}`);
    expect(result.sourceFormat).toBe("json");
    expect(result.suggestedName).toBe("invoice.paid");
    expect(result.payload).toEqual({ type: "invoice.paid", amount: 1900 });
  });

  it("extracts JSON from multiline bash cURL commands", () => {
    const curl = `curl -X POST https://api.example.com/webhooks/stripe \\
      -H "Content-Type: application/json" \\
      --data-raw '{"type":"customer.updated","email":"a@b.com"}'`;

    const result = parseSampleInput(curl);
    expect(result.sourceFormat).toBe("curl");
    expect(result.suggestedName).toBe("customer.updated");
    expect(result.payload).toEqual({ type: "customer.updated", email: "a@b.com" });
  });

  it("extracts JSON candidates from HAR archives", () => {
    const har = JSON.stringify({
      log: {
        entries: [
          {
            request: {
              method: "POST",
              url: "https://api.example.com/agent/tool",
              postData: { text: '{"tool":"search","query":"zod"}' },
            },
            response: {
              content: { text: '{"results":["a","b"]}' },
            },
          },
        ],
      },
    });

    const result = parseSampleInput(har, "har");
    expect(result.sourceFormat).toBe("har");
    expect(result.harCandidates).toHaveLength(2);
    expect(result.payload).toEqual({ tool: "search", query: "zod" });
  });

  it("throws clear errors on invalid input", () => {
    expect(() => parseSampleInput("")).toThrow();
    expect(() => parseSampleInput("curl https://example.com")).toThrow(/JSON body/);
    expect(() => parseSampleInput("{not-json")).toThrow(/Invalid JSON/);
  });
});
