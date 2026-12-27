"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getWorkspaceContext, requireProjectAccess } from "@/lib/auth/dal";
import { isWithinProjectLimit, PLANS } from "@/lib/billing/plans";
import { getRepository } from "@/lib/db/repository";
import { generateApiKey } from "@/lib/security/api-keys";

const CreateProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(48, "Project name must be 48 characters or fewer."),
});

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "project";
}

export interface CreateProjectActionResult {
  ok: boolean;
  error?: string;
  project?: {
    id: string;
    name: string;
    slug: string;
    apiKeyPrefix: string;
    oneTimeApiKey: string;
  };
}

export async function createProjectAction(
  name: string
): Promise<CreateProjectActionResult> {
  const parsed = CreateProjectSchema.safeParse({ name });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project name.",
    };
  }

  const ctx = await getWorkspaceContext();
  if (ctx.role !== "owner") {
    return { ok: false, error: "Only workspace owners can create projects." };
  }

  const repo = getRepository();
  const existingProjects = await repo.listProjectsForOrg(ctx.organization.id);
  if (!isWithinProjectLimit(ctx.organization.plan, existingProjects.length)) {
    const plan = PLANS[ctx.organization.plan];
    return {
      ok: false,
      error: `Project limit (${plan.maxProjects}) reached on the ${plan.name} plan.`,
    };
  }

  let slug = toSlug(parsed.data.name);
  const existingSlugs = new Set(existingProjects.map((p) => p.slug));
  if (existingSlugs.has(slug)) {
    let suffix = 2;
    while (existingSlugs.has(`${slug}-${suffix}`)) suffix += 1;
    slug = `${slug}-${suffix}`;
  }

  const key = generateApiKey();
  const project = await repo.createProject({
    orgId: ctx.organization.id,
    name: parsed.data.name,
    slug,
    apiKeyHash: key.hash,
    apiKeyPrefix: key.prefix,
    retentionDays: PLANS[ctx.organization.plan].retentionDays,
  });

  revalidatePath("/dashboard");
  return {
    ok: true,
    project: {
      id: project.id,
      name: project.name,
      slug: project.slug,
      apiKeyPrefix: project.apiKeyPrefix,
      oneTimeApiKey: key.plaintext,
    },
  };
}

export interface RotateKeyActionResult {
  ok: boolean;
  error?: string;
  oneTimeApiKey?: string;
  apiKeyPrefix?: string;
}

export async function rotateProjectApiKeyAction(
  projectSlug: string
): Promise<RotateKeyActionResult> {
  try {
    const ctx = await requireProjectAccess(projectSlug, "owner");
    const repo = getRepository();
    const key = generateApiKey();
    const updated = await repo.rotateProjectApiKey({
      projectId: ctx.project.id,
      orgId: ctx.organization.id,
      apiKeyHash: key.hash,
      apiKeyPrefix: key.prefix,
    });
    if (!updated) {
      return { ok: false, error: "Project not found." };
    }
    revalidatePath(`/dashboard/${projectSlug}/settings`);
    return {
      ok: true,
      oneTimeApiKey: key.plaintext,
      apiKeyPrefix: updated.apiKeyPrefix,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to rotate key.",
    };
  }
}

export async function deleteProjectAction(
  projectSlug: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireProjectAccess(projectSlug, "owner");
    const repo = getRepository();
    await repo.deleteProject(ctx.project.id, ctx.organization.id);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unable to delete project.",
    };
  }
}
