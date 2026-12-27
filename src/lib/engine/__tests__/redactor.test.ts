import { describe, expect, it } from "vitest";
import { passesLuhn, redactPayload, shannonEntropy } from "../redactor";

describe("redactPayload", () => {
  it("redacts sensitive keys while preserving JSON types", () => {
    const input = {
      authorization: "some-custom-value",
      api_key: "plain-text-key",
      cvv: 423,
      enabled: true,
      password_enabled: false,
      nested: {
        client_secret: "shh",
        stripe_signature: "t=123,v1=abc",
      },
    };

    const { value, stats } = redactPayload(input);
    expect(value).toEqual({
      authorization: "[REDACTED:sensitive_key]",
      api_key: "[REDACTED:sensitive_key]",
      cvv: 0,
      enabled: true,
      password_enabled: false,
      nested: {
        client_secret: "[REDACTED:sensitive_key]",
        stripe_signature: "[REDACTED:sensitive_key]",
      },
    });
    expect(typeof (value as typeof input).cvv).toBe("number");
    expect(stats.redactedCount).toBeGreaterThanOrEqual(5);
    expect(stats.rulesTriggered).toContain("sensitive_keys");
  });

  it("redacts Bearer tokens, JWTs, and provider API keys", () => {
    const fakeJwt =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4ifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    const fakeStripe = ["sk", "live", "51ExampleKeyABCDEFGH1234567890"].join("_");
    const fakeWhsec = "whsec_abcdef1234567890ABCDEFGH1234";
    const fakeGh = "ghp_1234567890abcdefghijKLMNOPQRSTUV";
    const fakeAws = "AKIAIOSFODNN7EXAMPLE";

    const { value } = redactPayload({
      header: "Bearer abc.def.ghi",
      jwt: fakeJwt,
      stripe: fakeStripe,
      webhook: fakeWhsec,
      gh: fakeGh,
      aws: fakeAws,
    });

    expect(value).toEqual({
      header: "[REDACTED:bearer]",
      jwt: "[REDACTED:jwt]",
      stripe: "[REDACTED:secret]",
      webhook: "[REDACTED:secret]",
      gh: "[REDACTED:secret]",
      aws: "[REDACTED:secret]",
    });
  });

  it("redacts emails, Luhn-valid cards, and phone numbers", () => {
    expect(passesLuhn("4111111111111111")).toBe(true);
    expect(passesLuhn("4111111111111112")).toBe(false);

    const { value } = redactPayload({
      customerEmail: "founder@acme.io",
      note: "Contact billing@acme.io urgently",
      card: "4111 1111 1111 1111",
      notACard: "4111 1111 1111 1112",
      phone: "+1 (415) 555-2671",
      timestamp: "2026-12-27T12:00:00Z",
      uuid: "550e8400-e29b-41d4-a716-446655440000",
    });

    expect(value).toEqual({
      customerEmail: "[REDACTED:email]",
      note: "[REDACTED:email]",
      card: "[REDACTED:card]",
      notACard: "4111 1111 1111 1112",
      phone: "[REDACTED:phone]",
      timestamp: "2026-12-27T12:00:00Z",
      uuid: "550e8400-e29b-41d4-a716-446655440000",
    });
  });

  it("redacts high-entropy secrets but spares plain URLs and normal prose", () => {
    const entropyValue = "9aK7mP2qX8vB4nL1wR6zT3yF5cH0jD8sG2";
    expect(shannonEntropy(entropyValue)).toBeGreaterThanOrEqual(4.3);

    const { value } = redactPayload({
      opaque: entropyValue,
      docsUrl: "https://payloadpulse.dev/docs/redaction",
      message: "Invoice payment succeeded for annual subscription plan.",
    });

    expect(value).toEqual({
      opaque: "[REDACTED:high_entropy]",
      docsUrl: "https://payloadpulse.dev/docs/redaction",
      message: "Invoice payment succeeded for annual subscription plan.",
    });
  });

  it("does not mutate input and enforces depth and array caps", () => {
    const deep: Record<string, unknown> = { leaf: "ok" };
    let cursor = deep;
    for (let i = 0; i < 40; i++) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    cursor.end = "secret";

    const list = Array.from({ length: 100 }, (_, i) => i);
    const input = { deep, list };
    const { value } = redactPayload(input, { maxDepth: 10, maxArrayLength: 10 });
    const typed = value as { list: number[] };

    expect(typed.list).toHaveLength(10);
    expect(input.list).toHaveLength(100);
  });
});
