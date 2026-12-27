import { Suspense } from "react";
import Link from "next/link";
import { Bell, Settings } from "lucide-react";
import { StreamsTable } from "@/components/dashboard/streams-table";
import { Button } from "@/components/ui/button";
import { requireProjectAccess } from "@/lib/auth/dal";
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
  const streams = await repo.listStreamsForProject(ctx.project.id);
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
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            render={<Link href={`/dashboard/${ctx.project.slug}/alerts`} />}
          >
            <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
            Alerts
          </Button>
          <Button
            size="sm"
            variant="secondary"
            render={<Link href={`/dashboard/${ctx.project.slug}/settings`} />}
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
            Settings
          </Button>
        </div>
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
