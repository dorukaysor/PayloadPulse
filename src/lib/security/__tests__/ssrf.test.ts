import { describe, expect, it } from "vitest";
import { assertSafeWebhookUrl } from "../ssrf";

describe("assertSafeWebhookUrl", () => {
  it("allows valid public HTTPS webhook URLs", () => {
    const url = assertSafeWebhookUrl("https://hooks.slack.com/services/T000/B000/XXXX");
    expect(url.hostname).toBe("hooks.slack.com");
  });

  it("blocks non-HTTPS, credentials, localhost, metadata, and RFC1918 IPs", () => {
    expect(() => assertSafeWebhookUrl("http://hooks.slack.com/services/a")).toThrow();
    expect(() => assertSafeWebhookUrl("https://user:pass@example.com/hook")).toThrow();
    expect(() => assertSafeWebhookUrl("https://localhost/hook")).toThrow();
    expect(() => assertSafeWebhookUrl("https://127.0.0.1/hook")).toThrow();
    expect(() => assertSafeWebhookUrl("https://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => assertSafeWebhookUrl("https://10.0.0.5/internal")).toThrow();
    expect(() => assertSafeWebhookUrl("https://192.168.1.1/hook")).toThrow();
    expect(() => assertSafeWebhookUrl("https://172.16.0.1/hook")).toThrow();
    expect(() => assertSafeWebhookUrl("https://[::1]/hook")).toThrow();
  });
});
