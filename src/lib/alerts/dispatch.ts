import "server-only";
import { getRepository } from "@/lib/db/repository";
import { acquireAlertDedupLock } from "@/lib/redis/client";
import { assertSafeWebhookUrl } from "@/lib/security/ssrf";
import {
  formatDiscordAlert,
  formatGenericWebhookAlert,
  formatSlackAlert,
  type AlertPayloadContext,
} from "./formatters";

const ALERT_TIMEOUT_MS = 5_000;

export interface DispatchSummary {
  sent: number;
  failed: number;
  deduped: number;
  skipped: number;
}

/**
 * Sends drift notifications to all eligible project alert channels.
 * Applies 1-hour Redis deduplication per `(streamId, detectedHash)`, enforces SSRF guards,
 * uses a 5-second timeout, and logs delivery outcomes to `alert_deliveries`.
 */
export async function dispatchDriftAlerts(input: {
  projectId: string;
  detectedHash: string;
  context: AlertPayloadContext;
}): Promise<DispatchSummary> {
  const repo = getRepository();
  const channels = await repo.listEnabledAlertChannels(input.projectId);

  const summary: DispatchSummary = {
    sent: 0,
    failed: 0,
    deduped: 0,
    skipped: 0,
  };

  if (channels.length === 0) {
    return summary;
  }

  const eligible = channels.filter(
    (ch) => ch.minSeverity === "all" || input.context.severity === "breaking"
  );
  summary.skipped = channels.length - eligible.length;

  if (eligible.length === 0) {
    return summary;
  }

  const shouldSend = await acquireAlertDedupLock(
    input.context.streamId,
    input.detectedHash,
    3600
  );

  if (!shouldSend) {
    await Promise.all(
      eligible.map((ch) =>
        repo.recordAlertDelivery({
          channelId: ch.id,
          driftEventId: input.context.driftEventId,
          status: "deduped",
        })
      )
    );
    summary.deduped = eligible.length;
    return summary;
  }

  await Promise.all(
    eligible.map(async (channel) => {
      try {
        const safeUrl = assertSafeWebhookUrl(channel.destinationUrl);
        const body =
          channel.type === "slack"
            ? formatSlackAlert(input.context)
            : channel.type === "discord"
              ? formatDiscordAlert(input.context)
              : formatGenericWebhookAlert(input.context);

        const response = await fetch(safeUrl.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "PayloadPulse-Alerts/1.0",
            ...(channel.type === "webhook"
              ? { "X-PayloadPulse-Event": "drift.detected" }
              : {}),
          },
          body: JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(ALERT_TIMEOUT_MS),
        });

        await repo.recordAlertDelivery({
          channelId: channel.id,
          driftEventId: input.context.driftEventId,
          status: response.ok ? "sent" : "failed",
          responseCode: response.status,
          errorMessage: response.ok ? null : `HTTP ${response.status}`,
        });

        if (response.ok) {
          summary.sent += 1;
        } else {
          summary.failed += 1;
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown delivery error";
        await repo.recordAlertDelivery({
          channelId: channel.id,
          driftEventId: input.context.driftEventId,
          status: "failed",
          errorMessage: message.slice(0, 240),
        });
        summary.failed += 1;
      }
    })
  );

  return summary;
}
