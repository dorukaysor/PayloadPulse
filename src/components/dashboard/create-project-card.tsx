"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, KeyRound, Plus } from "lucide-react";
import { createProjectAction } from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";

export function CreateProjectCard() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    name: string;
    slug: string;
    oneTimeApiKey: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createProjectAction(name);
      if (!res.ok || !res.project) {
        setError(res.error ?? "Failed to create project.");
        return;
      }
      setCreated({
        name: res.project.name,
        slug: res.project.slug,
        oneTimeApiKey: res.project.oneTimeApiKey,
      });
      setName("");
      setOpen(false);
    });
  }

  return (
    <div className="space-y-3">
      {!open ? (
        <Button size="sm" variant="default" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>New project</span>
        </Button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="new-project-name"
              className="block text-xs text-text-secondary"
            >
              Project name
            </label>
            <input
              id="new-project-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Billing webhooks"
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted/70 focus:border-emerald-500/50 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Creating..." : "Create project"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-3 text-xs text-[var(--status-break)]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {created && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--status-ok)]">
              <KeyRound className="h-4 w-4 text-[var(--status-ok)]" strokeWidth={1.5} />
              <span>API key for {created.name}</span>
            </div>
            <Link
              href={`/dashboard/${created.slug}`}
              className="text-xs text-[var(--status-ok)] hover:underline"
            >
              Open project
            </Link>
          </div>
          <p className="text-xs text-text-secondary">
            Save this key now. Only its SHA-256 hash is stored, so it will not be shown again.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
            <code className="font-mono text-xs text-foreground break-all">
              {created.oneTimeApiKey}
            </code>
            <CopyButton text={created.oneTimeApiKey} label="Copy key" />
          </div>
        </div>
      )}
    </div>
  );
}
