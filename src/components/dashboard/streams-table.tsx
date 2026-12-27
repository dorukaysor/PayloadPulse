"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Info, Search } from "lucide-react";
import type { StreamSummary } from "@/lib/db/types";
import { cn, formatNumber } from "@/lib/utils";
import { CopyButton } from "@/components/ui/copy-button";

interface StreamsTableProps {
  projectSlug: string;
  streams: StreamSummary[];
  appUrl: string;
}

type StatusFilter = "all" | "breaking" | "non_breaking" | "healthy";

function formatRelative(date: Date | string): string {
  const ms = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function StreamsTable({ projectSlug, streams, appUrl }: StreamsTableProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return streams.filter((stream) => {
      if (q && !stream.name.toLowerCase().includes(q)) return false;
      if (filter === "breaking") return stream.openBreakingCount > 0;
      if (filter === "non_breaking") {
        return stream.openBreakingCount === 0 && stream.openNonBreakingCount > 0;
      }
      if (filter === "healthy") {
        return stream.openBreakingCount === 0 && stream.openNonBreakingCount === 0;
      }
      return true;
    });
  }, [streams, query, filter]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter streams"
            className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-foreground placeholder:text-muted focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "breaking", label: "Breaking" },
              { id: "non_breaking", label: "Non-breaking" },
              { id: "healthy", label: "Healthy" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer",
                filter === item.id
                  ? "bg-surface-elevated text-foreground border border-border-strong"
                  : "text-text-secondary hover:text-foreground border border-transparent"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-code-header text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Stream</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Baseline hash</th>
              <th className="px-4 py-3 text-right font-medium">Events</th>
              <th className="px-4 py-3 text-right font-medium">Last seen</th>
              <th className="px-4 py-3 text-right font-medium">Test</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-xs text-muted">
                  No streams match your filter. Send a payload to{" "}
                  <code className="font-mono text-foreground/85">POST /api/ingest</code> to auto-create one.
                </td>
              </tr>
            ) : (
              filtered.map((stream) => {
                const testCurl = `curl -X POST ${appUrl.replace(/\/$/, "")}/api/ingest -H "Authorization: Bearer pp_live_your_key" -H "X-PayloadPulse-Stream: ${stream.name}" -d '{"ok":true}'`;
                return (
                  <tr
                    key={stream.id}
                    className="transition-colors hover:bg-surface-elevated/60"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/${projectSlug}/streams/${stream.id}`}
                        className="font-mono text-xs font-medium text-foreground hover:text-[var(--status-ok)] transition-colors"
                      >
                        {stream.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {stream.openBreakingCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--status-break)] tabular-nums">
                          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {stream.openBreakingCount} breaking
                        </span>
                      ) : stream.openNonBreakingCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--status-warn)] tabular-nums">
                          <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {stream.openNonBreakingCount} optional
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--status-ok)]">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          healthy
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted tabular-nums">
                      {stream.baselineHash.slice(0, 12)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-foreground/85 tabular-nums">
                      {formatNumber(stream.eventCount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-muted whitespace-nowrap">
                      {formatRelative(stream.lastSeenAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <CopyButton text={testCurl} label="cURL" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
