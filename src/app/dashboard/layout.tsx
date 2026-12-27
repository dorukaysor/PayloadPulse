import { Suspense } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";
import { ThemeCustomizer } from "@/components/shared/theme-customizer";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { getWorkspaceContext } from "@/lib/auth/dal";
import { getRepository } from "@/lib/db/repository";

async function DashboardSidebarContent() {
  const ctx = await getWorkspaceContext();
  const repo = getRepository();
  const projects = await repo.listProjectsForOrg(ctx.organization.id);

  return (
    <SidebarNav
      projects={projects.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        openBreakingCount: p.openBreakingCount,
      }))}
      userEmail={ctx.user.email}
      isDemo={ctx.user.isDemo}
    />
  );
}

function SidebarFallback() {
  return (
    <div className="space-y-3">
      <div className="h-8 rounded-md bg-surface-elevated/60" />
      <div className="h-8 rounded-md bg-surface-elevated/40" />
      <div className="mt-6 h-4 w-20 rounded bg-surface-elevated/40" />
      <div className="h-8 rounded-md bg-surface-elevated/40" />
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-background lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface-sunken lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <BrandMark className="h-5 w-5" />
            <span>PayloadPulse</span>
          </Link>
          <ThemeCustomizer />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <Suspense fallback={<SidebarFallback />}>
            <DashboardSidebarContent />
          </Suspense>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-md lg:hidden">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-foreground"
        >
          <BrandMark className="h-5 w-5" />
          <span>PayloadPulse</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeCustomizer />
          <Link
            href="/tools/zod-generator"
            className="text-xs text-text-secondary hover:text-foreground"
          >
            Zod tool
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8">
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-7 w-48 rounded bg-surface-elevated/60" />
                <div className="h-32 rounded-xl border border-border bg-surface/60" />
              </div>
            }
          >
            {children}
          </Suspense>
        </div>
      </main>
    </div>
  );
}
