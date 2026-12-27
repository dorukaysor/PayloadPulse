import "server-only";
import { notFound, redirect } from "next/navigation";
import { DEV_DEMO_USER_ID } from "@/lib/db/memory-store";
import { getRepository } from "@/lib/db/repository";
import type {
  MemberRole,
  OrganizationRecord,
  ProjectRecord,
} from "@/lib/db/types";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export interface SessionUser {
  id: string;
  email: string;
  isDemo: boolean;
}

export interface WorkspaceContext {
  user: SessionUser;
  organization: OrganizationRecord;
  role: MemberRole;
}

export interface ProjectContext extends WorkspaceContext {
  project: ProjectRecord;
}

/**
 * Resolves the authenticated user via Supabase Auth.
 * When Supabase environment variables are unset (local dev fallback mode),
 * returns the local demo user so every dashboard route works out of the box.
 */
export async function getCurrentUser(): Promise<SessionUser> {
  if (!isSupabaseConfigured()) {
    return {
      id: DEV_DEMO_USER_ID,
      email: "demo@payloadpulse.local",
      isDemo: true,
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return {
    id: user.id,
    email: user.email ?? "developer@payloadpulse.app",
    isDemo: false,
  };
}

export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  const user = await getCurrentUser();
  const repo = getRepository();
  const { organization, role } = await repo.ensureUserWorkspace({
    userId: user.id,
    email: user.email,
  });
  return { user, organization, role };
}

export async function requireProjectAccess(
  projectSlug: string,
  minRole: MemberRole = "member"
): Promise<ProjectContext> {
  const ctx = await getWorkspaceContext();
  if (minRole === "owner" && ctx.role !== "owner") {
    throw new Error("Owner permissions are required for this action.");
  }

  const repo = getRepository();
  const project = await repo.findProjectBySlug(ctx.organization.id, projectSlug);
  if (!project) {
    notFound();
  }

  return { ...ctx, project };
}
