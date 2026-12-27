import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AlertChannelsClient } from "@/components/dashboard/alert-channels-client";
import { requireProjectAccess } from "@/lib/auth/dal";
import { getRepository } from "@/lib/db/repository";

function ProjectAlertsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-32 rounded bg-surface-elevated/60" />
        <div className="h-7 w-44 rounded bg-surface-elevated/60" />
      </div>
      <div className="h-56 rounded-xl border border-border bg-surface/60" />
    </div>
  );
}

async function ProjectAlertsContent({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  const { projectSlug } = await params;
  const ctx = await requireProjectAccess(projectSlug);
  const repo = getRepository();
  const [channels, deliveries] = await Promise.all([
    repo.listAlertChannelsForProject(ctx.project.id),
    repo.listAlertDeliveriesForProject(ctx.project.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/dashboard/${ctx.project.slug}`}
          className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to {ctx.project.name}
        </Link>
        <h1 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-foreground">
          Alert channels
        </h1>
        <p className="mt-1 text-xs text-text-secondary">
          Route breaking schema drifts to Slack, Discord, or any HTTPS webhook. Alerts deduplicate automatically over a 1-hour window.
        </p>
      </div>

      <AlertChannelsClient
        projectSlug={ctx.project.slug}
        channels={channels}
        deliveries={deliveries}
      />
    </div>
  );
}

export default function ProjectAlertsPage({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  return (
    <Suspense fallback={<ProjectAlertsSkeleton />}>
      <ProjectAlertsContent params={params} />
    </Suspense>
  );
}
