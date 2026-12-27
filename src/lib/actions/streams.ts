"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProjectAccess } from "@/lib/auth/dal";
import { getRepository } from "@/lib/db/repository";

const MutePathSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .refine((v) => v.startsWith("$"), "Field path must start with $."),
});

export async function acceptDriftBaselineAction(input: {
  projectSlug: string;
  streamId: string;
  driftEventId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireProjectAccess(input.projectSlug);
    const repo = getRepository();
    const ok = await repo.acceptDriftBaseline({
      projectId: ctx.project.id,
      streamId: input.streamId,
      driftEventId: input.driftEventId,
    });
    if (!ok) {
      return { ok: false, error: "Drift event not found." };
    }
    revalidatePath(`/dashboard/${input.projectSlug}`);
    revalidatePath(`/dashboard/${input.projectSlug}/streams/${input.streamId}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to accept baseline.",
    };
  }
}

export async function muteDriftEventAction(input: {
  projectSlug: string;
  streamId: string;
  driftEventId: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireProjectAccess(input.projectSlug);
    const repo = getRepository();
    const ok = await repo.muteDriftEvent({
      projectId: ctx.project.id,
      streamId: input.streamId,
      driftEventId: input.driftEventId,
    });
    if (!ok) {
      return { ok: false, error: "Drift event not found." };
    }
    revalidatePath(`/dashboard/${input.projectSlug}`);
    revalidatePath(`/dashboard/${input.projectSlug}/streams/${input.streamId}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to mute event.",
    };
  }
}

export async function toggleMuteFieldPathAction(input: {
  projectSlug: string;
  streamId: string;
  path: string;
}): Promise<{ ok: boolean; mutedPaths?: string[]; error?: string }> {
  const parsed = MutePathSchema.safeParse({ path: input.path });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid field path.",
    };
  }

  try {
    const ctx = await requireProjectAccess(input.projectSlug);
    const repo = getRepository();
    const nextPaths = await repo.toggleMuteFieldPath({
      projectId: ctx.project.id,
      streamId: input.streamId,
      path: parsed.data.path,
    });
    if (!nextPaths) {
      return { ok: false, error: "Stream not found." };
    }
    revalidatePath(`/dashboard/${input.projectSlug}/streams/${input.streamId}`);
    return { ok: true, mutedPaths: nextPaths };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to update muted fields.",
    };
  }
}
