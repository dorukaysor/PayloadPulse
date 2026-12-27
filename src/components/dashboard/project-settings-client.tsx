"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, KeyRound, RefreshCw, Trash2 } from "lucide-react";
import {
  deleteProjectAction,
  rotateProjectApiKeyAction,
} from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

interface ProjectSettingsClientProps {
  projectSlug: string;
  projectName: string;
  initialPrefix: string;
  retentionDays: number;
  planName: string;
}

export function ProjectSettingsClient({
  projectSlug,
  projectName,
  initialPrefix,
  retentionDays,
  planName,
}: ProjectSettingsClientProps) {
  const router = useRouter();
  const [prefix, setPrefix] = useState(initialPrefix);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRotate() {
    setError(null);
    startTransition(async () => {
      const res = await rotateProjectApiKeyAction(projectSlug);
      if (!res.ok || !res.oneTimeApiKey || !res.apiKeyPrefix) {
        setError(res.error ?? "Failed to rotate API key.");
        return;
      }
      setOneTimeKey(res.oneTimeApiKey);
      setPrefix(res.apiKeyPrefix);
    });
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await deleteProjectAction(projectSlug);
      if (!res.ok) {
        setError(res.error ?? "Failed to delete project.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* API Keys */}
      <section className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-foreground">Ingest API key</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Used as <code className="font-mono text-foreground/85">Authorization: Bearer pp_live_...</code> on <code className="font-mono text-foreground/85">POST /api/ingest</code>.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={handleRotate}
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Rotate key
          </Button>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-mono text-foreground/85">
            <KeyRound className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
            {prefix}••••••••••••••••
          </span>
          <span className="font-mono text-[11px] text-muted">SHA-256 hashed</span>
        </div>

        {oneTimeKey && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5 space-y-2">
            <p className="text-xs text-[var(--status-ok)]">
              New key generated. Copy it now — it will not be shown again.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2">
              <code className="font-mono text-xs text-foreground break-all">
                {oneTimeKey}
              </code>
              <CopyButton text={oneTimeKey} label="Copy key" />
            </div>
          </div>
        )}
      </section>

      {/* Retention */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-sm font-medium text-foreground">Data retention</h2>
        <p className="mt-1 text-xs leading-5 text-text-secondary">
          Drift events and alert delivery logs older than{" "}
          <span className="font-mono text-foreground tabular-nums">
            {retentionDays} days
          </span>{" "}
          ({planName} plan) are purged automatically by the daily cron job.
        </p>
      </section>

      {/* Danger zone */}
      <section className="rounded-xl border border-rose-500/25 bg-rose-500/[0.03] p-5 space-y-3">
        <div>
          <h2 className="text-sm font-medium text-[var(--status-break)]">Delete project</h2>
          <p className="mt-1 text-xs text-text-secondary">
            Permanently removes <span className="text-foreground">{projectName}</span>, its streams, drift history, and alert channels.
          </p>
        </div>
        <Button
          size="sm"
          variant="destructive"
          disabled={isPending}
          onClick={handleDelete}
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          Delete project
        </Button>
      </section>

      {error && (
        <div className="flex items-center gap-2 text-xs text-[var(--status-break)]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
