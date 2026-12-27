import type { SchemaDiffItem, Severity } from "@/lib/engine/types";

export interface AlertPayloadContext {
  projectName: string;
  projectSlug: string;
  streamId: string;
  streamName: string;
  driftEventId: string;
  severity: Severity;
  diffItems: SchemaDiffItem[];
  diffText: string;
  zodPatch: string;
  appUrl: string;
  detectedAtIso: string;
}

function summarizeChanges(items: SchemaDiffItem[], limit = 6): string {
  const active = items.filter((item) => !item.muted);
  const shown = active.slice(0, limit).map((item) => {
    const icon = item.severity === "breaking" ? "!" : "+";
    const typeDetail =
      item.before && item.after
        ? `${item.before} -> ${item.after}`
        : item.before
          ? `removed (${item.before})`
          : item.after
            ? `added (${item.after})`
            : item.kind;
    return `[${icon}] ${item.path}: ${typeDetail}`;
  });
  if (active.length > limit) {
    shown.push(`...and ${active.length - limit} more change(s)`);
  }
  return shown.join("\n");
}

function truncateCodeBlock(code: string, maxChars = 1200): string {
  if (code.length <= maxChars) return code;
  return `${code.slice(0, maxChars)}\n// ...truncated`;
}

export function buildDashboardDriftUrl(ctx: AlertPayloadContext): string {
  const base = ctx.appUrl.replace(/\/$/, "");
  return `${base}/dashboard/${encodeURIComponent(ctx.projectSlug)}/streams/${encodeURIComponent(ctx.streamId)}?event=${encodeURIComponent(ctx.driftEventId)}`;
}

export function formatSlackAlert(ctx: AlertPayloadContext): Record<string, unknown> {
  const isBreaking = ctx.severity === "breaking";
  const badge = isBreaking ? "BREAKING DRIFT" : "NON-BREAKING DRIFT";
  const url = buildDashboardDriftUrl(ctx);
  const summary = summarizeChanges(ctx.diffItems);

  return {
    text: `[PayloadPulse] ${badge} on ${ctx.streamName} (${ctx.projectName})`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `${badge}: ${ctx.streamName}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Project:* ${ctx.projectName}\n*Changes:*\n\`\`\`\n${summary}\n\`\`\``,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Suggested Zod Patch:*\n\`\`\`ts\n${truncateCodeBlock(ctx.zodPatch, 900)}\n\`\`\``,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Inspect Diff in PayloadPulse" },
            url,
          },
        ],
      },
    ],
  };
}

export function formatDiscordAlert(ctx: AlertPayloadContext): Record<string, unknown> {
  const isBreaking = ctx.severity === "breaking";
  const color = isBreaking ? 0xf43f5e : 0xf59e0b;
  const label = isBreaking ? "Breaking Drift" : "Non-Breaking Drift";
  const url = buildDashboardDriftUrl(ctx);

  return {
    embeds: [
      {
        title: `[${label}] ${ctx.streamName}`,
        url,
        color,
        description: `Project: **${ctx.projectName}**\n\`\`\`\n${summarizeChanges(ctx.diffItems)}\n\`\`\``,
        fields: [
          {
            name: "Suggested Zod Patch",
            value: `\`\`\`ts\n${truncateCodeBlock(ctx.zodPatch, 850)}\n\`\`\``,
          },
        ],
        timestamp: ctx.detectedAtIso,
        footer: {
          text: "PayloadPulse Drift Linter",
        },
      },
    ],
  };
}

export function formatGenericWebhookAlert(
  ctx: AlertPayloadContext
): Record<string, unknown> {
  return {
    event: "drift.detected",
    project: {
      name: ctx.projectName,
      slug: ctx.projectSlug,
    },
    stream: {
      id: ctx.streamId,
      name: ctx.streamName,
    },
    driftEventId: ctx.driftEventId,
    severity: ctx.severity,
    detectedAt: ctx.detectedAtIso,
    dashboardUrl: buildDashboardDriftUrl(ctx),
    changes: ctx.diffItems.filter((item) => !item.muted),
    diff: ctx.diffText,
    zodPatch: ctx.zodPatch,
  };
}
