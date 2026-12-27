"use client";

import { useMemo, useState, useTransition } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Info,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  acceptDriftBaselineAction,
  muteDriftEventAction,
  toggleMuteFieldPathAction,
} from "@/lib/actions/streams";
import type { DriftEventRecord, StreamRecord } from "@/lib/db/types";
import { generateSchemaDiffText } from "@/lib/engine/patch-generator";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";

interface StreamDiffViewerProps {
  projectSlug: string;
  stream: StreamRecord;
  driftEvents: DriftEventRecord[];
  initialEventId?: string;
}

type PatchTab = "zod" | "ts" | "diff" | "sample";

export function StreamDiffViewer({
  projectSlug,
  stream,
  driftEvents,
  initialEventId,
}: StreamDiffViewerProps) {
  const defaultEvent =
    driftEvents.find((e) => e.id === initialEventId) ??
    driftEvents.find((e) => e.status === "open") ??
    driftEvents[0] ??
    null;

  const [selectedId, setSelectedId] = useState<string | null>(defaultEvent?.id ?? null);
  const [patchTab, setPatchTab] = useState<PatchTab>("zod");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mutedPaths, setMutedPaths] = useState<string[]>(stream.mutedPathsJson);
  const [isPending, startTransition] = useTransition();

  const activeEvent = driftEvents.find((e) => e.id === selectedId) ?? null;

  const diffText = useMemo(() => {
    if (!activeEvent) return "";
    return generateSchemaDiffText(
      stream.baselineSchemaJson,
      activeEvent.detectedSchemaJson,
      stream.name
    );
  }, [stream.baselineSchemaJson, stream.name, activeEvent]);

  const activeCode = useMemo(() => {
    if (!activeEvent) return "";
    if (patchTab === "zod") return activeEvent.zodPatch;
    if (patchTab === "ts") return activeEvent.tsPatch;
    if (patchTab === "diff") return diffText;
    return JSON.stringify(activeEvent.redactedSampleJson, null, 2);
  }, [activeEvent, patchTab, diffText]);

  function handleAccept() {
    if (!activeEvent) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await acceptDriftBaselineAction({
        projectSlug,
        streamId: stream.id,
        driftEventId: activeEvent.id,
      });
      setFeedback(res.ok ? "Promoted detected schema as new baseline." : res.error ?? "Error");
    });
  }

  function handleMuteEvent() {
    if (!activeEvent) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await muteDriftEventAction({
        projectSlug,
        streamId: stream.id,
        driftEventId: activeEvent.id,
      });
      setFeedback(res.ok ? "Drift event muted." : res.error ?? "Error");
    });
  }

  function handleToggleMutePath(path: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleMuteFieldPathAction({
        projectSlug,
        streamId: stream.id,
        path,
      });
      if (res.ok && res.mutedPaths) {
        setMutedPaths(res.mutedPaths);
        setFeedback(`Updated mute rules (${res.mutedPaths.length} active).`);
      } else {
        setFeedback(res.error ?? "Unable to update muted paths.");
      }
    });
  }

  if (!activeEvent) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <CheckCircle2 className="mx-auto h-5 w-5 text-[var(--status-ok)]" strokeWidth={1.5} />
        <p className="mt-3 text-sm font-medium text-foreground">
          No drift events recorded
        </p>
        <p className="mt-1 text-xs text-text-secondary">
          Every incoming payload matches baseline hash{" "}
          <code className="font-mono text-foreground">
            {stream.baselineHash.slice(0, 12)}
          </code>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Diff Panel */}
      <div className="space-y-4 lg:col-span-8">
        {/* Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {activeEvent.severity === "breaking" ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-[var(--status-break)]">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                breaking drift
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono text-[var(--status-warn)]">
                <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
                non-breaking
              </span>
            )}
            <span className="text-muted/70">·</span>
            <span className="font-mono text-muted tabular-nums">
              seen {activeEvent.occurrenceCount}×
            </span>
            <span className="text-muted/70">·</span>
            <span className="font-mono text-foreground/85">{activeEvent.status}</span>
          </div>

          <div className="flex items-center gap-2">
            {activeEvent.status === "open" && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isPending}
                  onClick={handleMuteEvent}
                >
                  <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Mute event
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  disabled={isPending}
                  onClick={handleAccept}
                >
                  Accept as new baseline
                </Button>
              </>
            )}
          </div>
        </div>

        {feedback && (
          <p className="rounded-lg border border-border bg-surface px-3 py-2 text-xs text-[var(--status-ok)]">
            {feedback}
          </p>
        )}

        {/* Field-by-field diff with Mute Field toggle */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
            <span>Structural diff</span>
            <span className="font-mono tabular-nums">
              {activeEvent.diffJson.length} change(s)
            </span>
          </div>
          <ul className="divide-y divide-border-subtle">
            {activeEvent.diffJson.map((item) => {
              const isMuted = mutedPaths.includes(item.path);
              return (
                <li
                  key={`${item.path}-${item.kind}`}
                  className={cn(
                    "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                    isMuted && "opacity-55"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-xs text-foreground">
                        {item.path}
                      </code>
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          item.severity === "breaking"
                            ? "text-[var(--status-break)]"
                            : "text-[var(--status-warn)]"
                        )}
                      >
                        {item.kind.replaceAll("_", " ")}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-text-secondary">
                      {item.before && (
                        <span className="text-[var(--status-break)] line-through">
                          {item.before}
                        </span>
                      )}
                      {item.before && item.after && (
                        <span className="text-muted/70">→</span>
                      )}
                      {item.after && (
                        <span className="text-[var(--status-ok)]">{item.after}</span>
                      )}
                    </div>
                  </div>

                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => handleToggleMutePath(item.path)}
                    className="self-start sm:self-auto"
                  >
                    {isMuted ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Unmute field
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Mute field
                      </>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Copyable Patch & Redacted Sample */}
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-code-header px-3 py-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "zod", label: "Zod patch" },
                  { id: "ts", label: "TypeScript" },
                  { id: "diff", label: "Unified diff" },
                  { id: "sample", label: "Redacted sample" },
                ] as const
              ).map((tab) => {
                const active = patchTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPatchTab(tab.id)}
                    className={cn(
                      "relative h-7 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer",
                      active ? "text-foreground" : "text-muted hover:text-foreground/85"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="stream-patch-tab"
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-md border border-border-strong bg-surface-elevated"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <CopyButton text={activeCode} />
          </div>

          <pre className="code-scroll max-h-[380px] overflow-auto p-4 font-mono text-xs leading-6 text-foreground">
            {patchTab === "diff"
              ? activeCode.split("\n").map((line, index) => (
                  <div
                    key={`${index}-${line.slice(0, 8)}`}
                    className={cn(
                      "-mx-2 rounded-sm px-2",
                      line.startsWith("+") && !line.startsWith("+++")
                        ? "bg-emerald-500/[0.08] text-[var(--status-ok)]"
                        : line.startsWith("-") && !line.startsWith("---")
                          ? "bg-rose-500/[0.08] text-[var(--status-break)]"
                          : line.startsWith("---") || line.startsWith("+++")
                            ? "text-muted"
                            : "text-foreground/85"
                    )}
                  >
                    {line || " "}
                  </div>
                ))
              : <code>{activeCode}</code>}
          </pre>
        </div>
      </div>

      {/* Drift Timeline Sidebar */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
            Drift timeline
          </div>
          <ul className="divide-y divide-border-subtle">
            {driftEvents.map((evt) => {
              const selected = evt.id === activeEvent.id;
              return (
                <li key={evt.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(evt.id)}
                    className={cn(
                      "flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors cursor-pointer",
                      selected
                        ? "bg-surface-elevated"
                        : "hover:bg-surface-elevated/50"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-xs">
                      <span
                        className={cn(
                          "font-mono",
                          evt.severity === "breaking"
                            ? "text-[var(--status-break)]"
                            : "text-[var(--status-warn)]"
                        )}
                      >
                        {evt.severity === "breaking" ? "breaking" : "non-breaking"}
                      </span>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        {evt.occurrenceCount}×
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between text-[11px] font-mono text-text-secondary">
                      <span>{evt.detectedHash.slice(0, 10)}</span>
                      <span>{evt.status}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {mutedPaths.length > 0 && (
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="text-xs font-medium text-foreground">Muted field paths</div>
            <ul className="mt-2.5 space-y-1.5">
              {mutedPaths.map((p) => (
                <li
                  key={p}
                  className="flex items-center justify-between gap-2 font-mono text-[11px] text-text-secondary"
                >
                  <span className="truncate">{p}</span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggleMutePath(p)}
                    className="text-muted hover:text-foreground cursor-pointer"
                  >
                    unmute
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
