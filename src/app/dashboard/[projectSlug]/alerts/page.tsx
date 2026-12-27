import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AlertChannelsClient } from "@/components/dashboard/alert-channels-client";
import { requireProjectAccess } from "@/lib/auth/dal";
import { getRepository } from "@/lib/db/repository";

export default async function ProjectAlertsPage({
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
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to {ctx.project.name}
        </Link>
        <h1 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-foreground">
          Alert channels
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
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
