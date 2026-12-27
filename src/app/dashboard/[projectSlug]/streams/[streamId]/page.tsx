import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StreamDiffViewer } from "@/components/dashboard/stream-diff-viewer";
import { requireProjectAccess } from "@/lib/auth/dal";
import { getRepository } from "@/lib/db/repository";
import { formatNumber } from "@/lib/utils";

function StreamDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-32 rounded bg-surface-elevated/60" />
        <div className="h-7 w-64 rounded bg-surface-elevated/60" />
        <div className="h-3 w-48 rounded bg-surface-elevated/40" />
      </div>
      <div className="h-80 rounded-xl border border-border bg-surface/60" />
    </div>
  );
}

async function StreamDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ projectSlug: string; streamId: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const { projectSlug, streamId } = await params;
  const { event } = await searchParams;
  const ctx = await requireProjectAccess(projectSlug);
  const repo = getRepository();
  const detail = await repo.getStreamDetail(ctx.project.id, streamId);

  if (!detail) {
    notFound();
  }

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
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-mono text-xl font-medium tracking-tight text-foreground sm:text-2xl">
              {detail.stream.name}
            </h1>
            <p className="mt-1 font-mono text-xs text-muted tabular-nums">
              baseline {detail.stream.baselineHash.slice(0, 16)} ·{" "}
              {formatNumber(detail.stream.eventCount)} events sampled
            </p>
          </div>
        </div>
      </div>

      <StreamDiffViewer
        projectSlug={ctx.project.slug}
        stream={detail.stream}
        driftEvents={detail.driftEvents}
        initialEventId={event}
      />
    </div>
  );
}

export default function StreamDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectSlug: string; streamId: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  return (
    <Suspense fallback={<StreamDetailSkeleton />}>
      <StreamDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
