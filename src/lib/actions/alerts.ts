"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  formatDiscordAlert,
  formatGenericWebhookAlert,
  formatSlackAlert,
  type AlertPayloadContext,
} from "@/lib/alerts/formatters";
import { requireProjectAccess } from "@/lib/auth/dal";
import { isWithinAlertChannelLimit, PLANS } from "@/lib/billing/plans";
import { getRepository } from "@/lib/db/repository";
import { assertSafeWebhookUrl } from "@/lib/security/ssrf";
import { SITE_URL } from "@/lib/site";

const CreateChannelSchema = z.object({
  name: z.string().trim().min(2, "Channel name is required.").max(60),
  type: z.enum(["slack", "discord", "webhook"]),
  destinationUrl: z.string().trim().url("Enter a valid HTTPS webhook URL."),
  minSeverity: z.enum(["breaking", "all"]),
});

export async function createAlertChannelAction(
  projectSlug: string,
  payload: {
    name: string;
    type: "slack" | "discord" | "webhook";
    destinationUrl: string;
    minSeverity: "breaking" | "all";
  }
): Promise<{ ok: boolean; error?: string }> {
  const parsed = CreateChannelSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid alert channel input.",
    };
  }

  try {
    assertSafeWebhookUrl(parsed.data.destinationUrl);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unsafe webhook URL.",
    };
  }

  try {
    const ctx = await requireProjectAccess(projectSlug, "owner");
    const repo = getRepository();
    const existing = await repo.listAlertChannelsForProject(ctx.project.id);
    if (!isWithinAlertChannelLimit(ctx.organization.plan, existing.length)) {
      const plan = PLANS[ctx.organization.plan];
      return {
        ok: false,
        error: `Alert channel limit (${plan.maxAlertChannels}) reached on the ${plan.name} plan.`,
      };
    }

    await repo.createAlertChannel({
      projectId: ctx.project.id,
      ...parsed.data,
    });
    revalidatePath(`/dashboard/${projectSlug}/alerts`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to create channel.",
    };
  }
}

export async function toggleAlertChannelAction(input: {
  projectSlug: string;
  channelId: string;
  enabled: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireProjectAccess(input.projectSlug, "owner");
    const repo = getRepository();
    const updated = await repo.updateAlertChannel({
      projectId: ctx.project.id,
      channelId: input.channelId,
      enabled: input.enabled,
    });
    if (!updated) return { ok: false, error: "Alert channel not found." };
    revalidatePath(`/dashboard/${input.projectSlug}/alerts`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to update channel.",
    };
  }
}

export async function deleteAlertChannelAction(input: {
  projectSlug: string;
  channelId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireProjectAccess(input.projectSlug, "owner");
    const repo = getRepository();
    await repo.deleteAlertChannel(ctx.project.id, input.channelId);
    revalidatePath(`/dashboard/${input.projectSlug}/alerts`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to delete channel.",
    };
  }
}

export async function sendTestAlertAction(input: {
  projectSlug: string;
  channelId: string;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  try {
    const ctx = await requireProjectAccess(input.projectSlug, "owner");
    const repo = getRepository();
    const channel = await repo.findAlertChannel(ctx.project.id, input.channelId);
    if (!channel) return { ok: false, error: "Alert channel not found." };

    const safeUrl = assertSafeWebhookUrl(channel.destinationUrl);
    const sampleCtx: AlertPayloadContext = {
      projectName: ctx.project.name,
      projectSlug: ctx.project.slug,
      streamId: "test-stream",
      streamName: "payloadpulse.test_alert",
      driftEventId: "test-event",
      severity: "breaking",
      diffItems: [
        {
          path: "$.amount_paid",
          kind: "type_changed",
          severity: "breaking",
          before: "number",
          after: "string",
        },
      ],
      diffText: "-  amount_paid: number;\n+  amount_paid: string;",
      zodPatch: `export const TestSchema = z.object({\n  amount_paid: z.string(),\n});`,
      appUrl: SITE_URL,
      detectedAtIso: new Date().toISOString(),
    };

    const body =
      channel.type === "slack"
        ? formatSlackAlert(sampleCtx)
        : channel.type === "discord"
          ? formatDiscordAlert(sampleCtx)
          : formatGenericWebhookAlert(sampleCtx);

    const response = await fetch(safeUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "PayloadPulse-Alerts/1.0",
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });

    await repo.recordAlertDelivery({
      channelId: channel.id,
      driftEventId: null,
      status: response.ok ? "sent" : "failed",
      responseCode: response.status,
      errorMessage: response.ok ? null : `HTTP ${response.status}`,
    });

    revalidatePath(`/dashboard/${input.projectSlug}/alerts`);
    return response.ok
      ? { ok: true, status: response.status }
      : { ok: false, status: response.status, error: `Endpoint returned HTTP ${response.status}.` };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Test alert failed.",
    };
  }
}
