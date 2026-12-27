import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Terminal } from "lucide-react";
import { CreateProjectCard } from "@/components/dashboard/create-project-card";
import { CopyButton } from "@/components/ui/copy-button";
import { getWorkspaceContext } from "@/lib/auth/dal";
import { PLANS } from "@/lib/billing/plans";
import { DEV_DEMO_API_KEY } from "@/lib/db/memory-store";
import { getRepository, getRepositoryMode } from "@/lib/db/repository";
import { formatNumber } from "@/lib/utils";

export default async function DashboardOverviewPage() {
  const ctx = await getWorkspaceContext();
  const repo = getRepository();
  const overview = await repo.getDashboardOverview(ctx.organization.id, ctx.role);
  const plan = PLANS[overview.organization.plan];
  const isMemoryMode = getRepositoryMode() === "memory";

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://payloadpulse.vercel.app";
  const sampleKey = isMemoryMode ? DEV_DEMO_API_KEY : "pp_live_your_key";
  const quickstartCurl = `curl -X POST ${appUrl.replace(/\/$/, "")}/api/ingest \\
  -H "Authorization: Bearer ${sampleKey}" \\
  -H "X-PayloadPulse-Stream: stripe.invoice.paid" \\
  -d '{"amount":1900,"customer_email":"buyer@acme.io"}'`;

  const quotaPct = Math.min(
    100,
    Math.round((overview.organization.periodEventCount / plan.monthlyEvents) * 100)
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-foreground">
            {overview.organization.name}
          </h1>
          <p className="mt-1 text-xs text-text-secondary">
            {plan.name} plan · {isMemoryMode ? "Local in-memory demo store" : "Supabase Postgres"}
          </p>
        </div>
        <CreateProjectCard />
      </div>

      {/* Stat Cards (numbers only, crisp tabular-nums) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs text-muted">Events this period</div>
          <div className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-medium text-foreground">
              {formatNumber(overview.organization.periodEventCount)}
            </span>
            <span className="font-mono text-xs text-muted">
              / {formatNumber(plan.monthlyEvents)}
            </span>
          </div>
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs text-muted">Active streams</div>
          <div className="mt-2 text-2xl font-medium text-foreground tabular-nums">
            {formatNumber(overview.totalStreams)}
          </div>
          <div className="mt-2 text-xs text-muted tabular-nums">
            Across {overview.projects.length} project(s)
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs text-muted">Open breaking drifts</div>
          <div className="mt-2 text-2xl font-medium text-foreground tabular-nums">
            <span
              className={
                overview.openBreakingCount > 0 ? "text-[var(--status-break)]" : "text-[var(--status-ok)]"
              }
            >
              {formatNumber(overview.openBreakingCount)}
            </span>
          </div>
          <div className="mt-2 text-xs text-muted tabular-nums">
            {overview.openNonBreakingCount} non-breaking open
          </div>
        </div>
      </div>

      {/* Projects & Recent Drifts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-border bg-surface lg:col-span-7">
          <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
            Projects
          </div>
          {overview.projects.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              Create your first project to generate an ingest API key.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {overview.projects.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/dashboard/${project.slug}`}
                    className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-surface-elevated/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">
                        {project.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-muted tabular-nums">
                        {project.streamCount} streams · {formatNumber(project.totalEvents)} events
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {project.openBreakingCount > 0 ? (
                        <span className="font-mono text-xs text-[var(--status-break)] tabular-nums">
                          {project.openBreakingCount} breaking
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--status-ok)]">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          healthy
                        </span>
                      )}
                      <ArrowRight className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-surface lg:col-span-5">
          <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
            Open drift events
          </div>
          {overview.recentDrifts.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              All streams match their baseline contracts.
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {overview.recentDrifts.map(({ event, streamName, projectSlug }) => (
                <li key={event.id}>
                  <Link
                    href={`/dashboard/${projectSlug}/streams/${event.streamId}?event=${event.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-elevated/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs text-foreground">
                        {streamName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono text-muted">
                        <span>{projectSlug}</span>
                        <span>·</span>
                        <span className="tabular-nums">{event.occurrenceCount}×</span>
                      </div>
                    </div>
                    {event.severity === "breaking" ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-break)]" strokeWidth={1.5} />
                    ) : (
                      <Info className="h-3.5 w-3.5 shrink-0 text-[var(--status-warn)]" strokeWidth={1.5} />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quickstart Ingest Snippet */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border bg-code-header px-4 py-2 text-xs">
          <span className="inline-flex items-center gap-2 font-mono text-text-secondary">
            <Terminal className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
            Send a sample payload to /api/ingest
          </span>
          <CopyButton text={quickstartCurl} />
        </div>
        <pre className="code-scroll overflow-x-auto bg-background p-4 font-mono text-xs leading-6 text-foreground/85">
          <code>{quickstartCurl}</code>
        </pre>
      </div>
    </div>
  );
}
