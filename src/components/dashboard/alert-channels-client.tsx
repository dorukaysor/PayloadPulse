"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Bell, Send, Trash2 } from "lucide-react";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import {
  createAlertChannelAction,
  deleteAlertChannelAction,
  sendTestAlertAction,
  toggleAlertChannelAction,
} from "@/lib/actions/alerts";
import type { AlertChannelRecord, AlertDeliveryRecord } from "@/lib/db/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AlertChannelsClientProps {
  projectSlug: string;
  channels: AlertChannelRecord[];
  deliveries: AlertDeliveryRecord[];
}

export function AlertChannelsClient({
  projectSlug,
  channels,
  deliveries,
}: AlertChannelsClientProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"slack" | "discord" | "webhook">("slack");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [minSeverity, setMinSeverity] = useState<"breaking" | "all">("breaking");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createAlertChannelAction(projectSlug, {
        name,
        type,
        destinationUrl,
        minSeverity,
      });
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error ?? "Failed to add channel." });
        return;
      }
      setName("");
      setDestinationUrl("");
      setFeedback({ kind: "ok", text: "Alert channel added." });
    });
  }

  function handleToggle(channel: AlertChannelRecord) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleAlertChannelAction({
        projectSlug,
        channelId: channel.id,
        enabled: !channel.enabled,
      });
      if (!res.ok) setFeedback({ kind: "err", text: res.error ?? "Update failed." });
    });
  }

  function handleDelete(channelId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteAlertChannelAction({ projectSlug, channelId });
      setFeedback(
        res.ok
          ? { kind: "ok", text: "Channel deleted." }
          : { kind: "err", text: res.error ?? "Delete failed." }
      );
    });
  }

  function handleTest(channelId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await sendTestAlertAction({ projectSlug, channelId });
      setFeedback(
        res.ok
          ? { kind: "ok", text: `Test alert sent (HTTP ${res.status}).` }
          : { kind: "err", text: res.error ?? "Test alert failed." }
      );
    });
  }

  return (
    <div className="space-y-8">
      {/* Add Channel Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-border bg-surface p-5 space-y-4"
      >
        <div className="text-sm font-medium text-foreground">Add alert channel</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="#eng-alerts"
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted/70 focus:border-emerald-500/50 focus:outline-none"
          />
          <GlassSelect
            label="Channel type"
            hideLabel
            size="sm"
            value={type}
            onValueChange={(next) => {
              if (next === "slack" || next === "discord" || next === "webhook") {
                setType(next);
              }
            }}
            options={[
              { value: "slack", label: "Slack webhook" },
              { value: "discord", label: "Discord webhook" },
              { value: "webhook", label: "Generic HTTPS webhook" },
            ]}
          />
          <GlassSelect
            label="Minimum severity"
            hideLabel
            size="sm"
            value={minSeverity}
            onValueChange={(next) => {
              if (next === "breaking" || next === "all") {
                setMinSeverity(next);
              }
            }}
            options={[
              { value: "breaking", label: "Breaking drifts only" },
              { value: "all", label: "All drifts" },
            ]}
          />
          <Button type="submit" size="default" disabled={isPending} className="h-9">
            {isPending ? "Saving..." : "Add channel"}
          </Button>
        </div>
        <input
          type="url"
          required
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
          placeholder="https://hooks.slack.com/services/..."
          className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground placeholder:text-muted/70 focus:border-emerald-500/50 focus:outline-none"
        />

        {feedback && (
          <div
            className={cn(
              "flex items-center gap-2 text-xs",
              feedback.kind === "ok" ? "text-[var(--status-ok)]" : "text-[var(--status-break)]"
            )}
          >
            {feedback.kind === "err" && (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </form>

      {/* Channel List */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
          Configured channels
        </div>
        {channels.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            <Bell className="mx-auto mb-2 h-4 w-4 text-muted/70" strokeWidth={1.5} />
            No alert channels yet.
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {channels.map((ch) => (
              <li
                key={ch.id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{ch.name}</span>
                    <span className="font-mono text-[11px] text-muted">{ch.type}</span>
                    <span className="font-mono text-[11px] text-text-secondary">
                      {ch.minSeverity === "breaking" ? "breaking only" : "all drifts"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                    {ch.destinationUrl}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="xs"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => handleToggle(ch)}
                  >
                    {ch.enabled ? "Enabled" : "Paused"}
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => handleTest(ch.id)}
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Test
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => handleDelete(ch.id)}
                    aria-label={`Delete ${ch.name}`}
                    className="text-muted hover:text-[var(--status-break)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Delivery Log */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
          Recent deliveries
        </div>
        {deliveries.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted">
            No alerts delivered yet.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-subtle text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Channel</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Response</th>
                <th className="px-4 py-2.5 text-right font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 text-foreground/85">
                    {d.channelName ?? d.channelId.slice(0, 8)}
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    <span
                      className={cn(
                        d.status === "sent"
                          ? "text-[var(--status-ok)]"
                          : d.status === "deduped"
                            ? "text-[var(--status-warn)]"
                            : "text-[var(--status-break)]"
                      )}
                    >
                      {d.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-text-secondary tabular-nums">
                    {d.responseCode ?? d.errorMessage ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-muted">
                    {new Date(d.attemptedAt).toISOString().slice(11, 19)} UTC
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
