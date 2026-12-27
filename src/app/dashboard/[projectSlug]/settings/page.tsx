import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectSettingsClient } from "@/components/dashboard/project-settings-client";
import { requireProjectAccess } from "@/lib/auth/dal";
import { PLANS } from "@/lib/billing/plans";
import { getRepository } from "@/lib/db/repository";

export default async function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  const { projectSlug } = await params;
  const ctx = await requireProjectAccess(projectSlug);
  const repo = getRepository();
  const members = await repo.listOrgMembers(ctx.organization.id);
  const plan = PLANS[ctx.organization.plan];

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/dashboard/${ctx.project.slug}`}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to {ctx.project.name}
        </Link>
        <h1 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-foreground">
          Project settings
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Manage API keys, retention policy, and workspace access for{" "}
          <span className="text-zinc-200">{ctx.project.name}</span>.
        </p>
      </div>

      <ProjectSettingsClient
        projectSlug={ctx.project.slug}
        projectName={ctx.project.name}
        initialPrefix={ctx.project.apiKeyPrefix}
        retentionDays={ctx.project.retentionDays}
        planName={plan.name}
      />

      {/* Team Members (Owner / Member) */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border bg-[#0e0e11] px-4 py-2.5 text-xs text-muted">
          Workspace members ({members.length} / {plan.maxSeats})
        </div>
        <ul className="divide-y divide-border-subtle">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between px-4 py-3 text-xs"
            >
              <span className="font-mono text-zinc-300">
                {member.userId === ctx.user.id ? ctx.user.email : member.userId}
              </span>
              <span className="font-mono text-muted">{member.role}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
