"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  FolderGit2,
  LayoutGrid,
  LogOut,
  Settings,
  Wrench,
} from "lucide-react";
import {
  createSupabaseBrowserClient,
  isSupabaseBrowserConfigured,
} from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface SidebarProject {
  id: string;
  name: string;
  slug: string;
  openBreakingCount: number;
}

interface SidebarNavProps {
  projects: SidebarProject[];
  userEmail: string;
  isDemo: boolean;
}

export function SidebarNav({ projects, userEmail, isDemo }: SidebarNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const activeProject = projects.find((p) =>
    pathname.startsWith(`/dashboard/${p.slug}`)
  );

  async function handleSignOut() {
    if (!isSupabaseBrowserConfigured()) {
      router.push("/");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <nav aria-label="Workspace navigation" className="space-y-1">
          <Link
            href="/dashboard"
            className={cn(
              "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
              pathname === "/dashboard"
                ? "bg-surface-elevated text-foreground font-medium border border-border"
                : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground border border-transparent"
            )}
          >
            <LayoutGrid className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
            <span>Overview</span>
          </Link>

          <Link
            href="/tools/zod-generator"
            className="flex h-8 items-center gap-2.5 rounded-md border border-transparent px-2.5 text-[13px] text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground transition-colors"
          >
            <Wrench className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
            <span>Zod generator</span>
          </Link>
        </nav>

        <div>
          <div className="mb-2 px-2.5 text-xs text-muted">Projects</div>
          <div className="space-y-0.5">
            {projects.length === 0 ? (
              <p className="px-2.5 text-xs text-muted">No projects yet</p>
            ) : (
              projects.map((project) => {
                const isSelected = pathname.startsWith(`/dashboard/${project.slug}`);
                return (
                  <Link
                    key={project.id}
                    href={`/dashboard/${project.slug}`}
                    className={cn(
                      "flex h-8 items-center justify-between gap-2 rounded-md px-2.5 text-[13px] transition-colors",
                      isSelected
                        ? "bg-surface-elevated text-foreground font-medium border border-border"
                        : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground border border-transparent"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FolderGit2
                        className="h-4 w-4 shrink-0 text-muted"
                        strokeWidth={1.5}
                      />
                      <span className="truncate">{project.name}</span>
                    </span>
                    {project.openBreakingCount > 0 && (
                      <span className="font-mono text-[11px] text-[var(--status-break)] tabular-nums">
                        {project.openBreakingCount}
                      </span>
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {activeProject && (
          <div>
            <div className="mb-2 truncate px-2.5 text-xs text-muted">
              {activeProject.name}
            </div>
            <nav aria-label="Project navigation" className="space-y-0.5">
              <Link
                href={`/dashboard/${activeProject.slug}`}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                  pathname === `/dashboard/${activeProject.slug}` ||
                    pathname.includes(`/dashboard/${activeProject.slug}/streams/`)
                    ? "bg-surface-elevated text-foreground font-medium border border-border"
                    : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground border border-transparent"
                )}
              >
                <Activity className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
                <span>Streams</span>
              </Link>
              <Link
                href={`/dashboard/${activeProject.slug}/alerts`}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                  pathname === `/dashboard/${activeProject.slug}/alerts`
                    ? "bg-surface-elevated text-foreground font-medium border border-border"
                    : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground border border-transparent"
                )}
              >
                <Bell className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
                <span>Alerts</span>
              </Link>
              <Link
                href={`/dashboard/${activeProject.slug}/settings`}
                className={cn(
                  "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                  pathname === `/dashboard/${activeProject.slug}/settings`
                    ? "bg-surface-elevated text-foreground font-medium border border-border"
                    : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground border border-transparent"
                )}
              >
                <Settings className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
                <span>Settings</span>
              </Link>
            </nav>
          </div>
        )}
      </div>

      <div className="border-t border-border pt-4">
        <div className="px-2.5">
          <div className="truncate text-xs text-foreground/85">{userEmail}</div>
          <div className="mt-0.5 font-mono text-[11px] text-muted">
            {isDemo ? "Local demo mode" : "Supabase session"}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-xs text-text-secondary hover:bg-surface-elevated hover:text-foreground transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
          <span>{isDemo ? "Exit demo" : "Sign out"}</span>
        </button>
      </div>
    </div>
  );
}
