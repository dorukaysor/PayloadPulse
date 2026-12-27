import { describe, expect, it } from "vitest";
import {
  buildDashboardDriftUrl,
  formatDiscordAlert,
  formatGenericWebhookAlert,
  formatSlackAlert,
  type AlertPayloadContext,
} from "../formatters";

const sampleContext: AlertPayloadContext = {
  projectName: "Acme Production",
  projectSlug: "acme-prod",
  streamId: "stream-123",
  streamName: "stripe.invoice.paid",
  driftEventId: "evt-456",
  severity: "breaking",
  diffItems: [
    {
      path: "$.amount_paid",
      kind: "type_changed",
      severity: "breaking",
      before: "number",
      after: "string",
    },
    {
      path: "$.meta.ignored",
      kind: "added_key",
      severity: "non_breaking",
      after: "string",
      muted: true,
    },
  ],
  diffText: "--- baseline\n+++ detected\n-  amount_paid: number;\n+  amount_paid: string;",
  zodPatch: `import { z } from "zod";\nexport const InvoiceSchema = z.object({ amount_paid: z.string() });`,
  appUrl: "https://app.payloadpulse.dev/",
  detectedAtIso: "2026-12-27T07:00:00.000Z",
};

describe("alert formatters", () => {
  it("builds a clean dashboard deep-link without double slashes", () => {
    expect(buildDashboardDriftUrl(sampleContext)).toBe(
      "https://app.payloadpulse.dev/dashboard/acme-prod/streams/stream-123?event=evt-456"
    );
  });

  it("formats Slack Block Kit, Discord Embed, and Generic Webhook payloads", () => {
    const slack = formatSlackAlert(sampleContext);
    expect(slack.text).toContain("BREAKING DRIFT");
    expect(JSON.stringify(slack)).toContain("$.amount_paid");
    expect(JSON.stringify(slack)).not.toContain("$.meta.ignored");

    const discord = formatDiscordAlert(sampleContext) as {
      embeds: Array<{ color: number; title: string }>;
    };
    expect(discord.embeds[0].color).toBe(0xf43f5e);
    expect(discord.embeds[0].title).toContain("stripe.invoice.paid");

    const webhook = formatGenericWebhookAlert(sampleContext) as {
      event: string;
      changes: Array<{ path: string }>;
    };
    expect(webhook.event).toBe("drift.detected");
    expect(webhook.changes).toHaveLength(1);
    expect(webhook.changes[0].path).toBe("$.amount_paid");
  });
});
