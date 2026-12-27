import { Suspense } from "react";
import { ProjectHeaderActions } from "@/components/dashboard/project-header-actions";
import { StreamsTable } from "@/components/dashboard/streams-table";
import { requireProjectAccess } from "@/lib/auth/dal";
import { PLANS } from "@/lib/billing/plans";
import { getRepository } from "@/lib/db/repository";

function ProjectStreamsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-surface-elevated/60" />
          <div className="h-7 w-48 rounded bg-surface-elevated/60" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-20 rounded-md bg-surface-elevated/60" />
          <div className="h-8 w-24 rounded-md bg-surface-elevated/60" />
        </div>
      </div>
      <div className="h-64 rounded-xl border border-border bg-surface/60" />
    </div>
  );
}

async function ProjectStreamsContent({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  const { projectSlug } = await params;
  const ctx = await requireProjectAccess(projectSlug);
  const repo = getRepository();
  const [streams, channels, deliveries, members] = await Promise.all([
    repo.listStreamsForProject(ctx.project.id),
    repo.listAlertChannelsForProject(ctx.project.id),
    repo.listAlertDeliveriesForProject(ctx.project.id),
    repo.listOrgMembers(ctx.organization.id),
  ]);
  const plan = PLANS[ctx.organization.plan];
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://payloadpulse.vercel.app";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-muted">{ctx.project.slug}</p>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-foreground">
            {ctx.project.name}
          </h1>
        </div>
        <ProjectHeaderActions
          projectSlug={ctx.project.slug}
          projectName={ctx.project.name}
          apiKeyPrefix={ctx.project.apiKeyPrefix}
          retentionDays={ctx.project.retentionDays}
          planName={plan.name}
          maxSeats={plan.maxSeats}
          currentUserId={ctx.user.id}
          currentUserEmail={ctx.user.email}
          channels={channels}
          deliveries={deliveries}
          members={members}
        />
      </div>

      <StreamsTable
        projectSlug={ctx.project.slug}
        streams={streams}
        appUrl={appUrl}
      />
    </div>
  );
}

export default function ProjectStreamsPage({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  return (
    <Suspense fallback={<ProjectStreamsSkeleton />}>
      <ProjectStreamsContent params={params} />
    </Suspense>
  );
}
