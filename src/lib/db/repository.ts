import "server-only";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import { createMemoryRepository } from "./memory-store";
import {
  alertChannels,
  alertDeliveries,
  driftEvents,
  organizationMembers,
  organizations,
  projects,
  streams,
} from "./schema";
import type {
  AlertChannelRecord,
  AlertDeliveryInput,
  AlertDeliveryRecord,
  CleanupResult,
  DashboardOverviewResult,
  MemberRole,
  OrganizationMemberRecord,
  OrganizationWithRole,
  PayloadPulseRepository,
  ProjectRecord,
  ProjectSummary,
  ProjectWithOrg,
  RecordDriftInput,
  RecordDriftResult,
  StreamDetailResult,
  StreamRecord,
  StreamSummary,
} from "./types";

function createPostgresRepository(): PayloadPulseRepository {
  return {
    async findProjectByApiKeyHash(apiKeyHash: string): Promise<ProjectWithOrg | null> {
      const db = getDb();
      const rows = await db
        .select({ project: projects, organization: organizations })
        .from(projects)
        .innerJoin(organizations, eq(projects.orgId, organizations.id))
        .where(eq(projects.apiKeyHash, apiKeyHash))
        .limit(1);

      return rows[0] ?? null;
    },

    async findStream(projectId: string, name: string): Promise<StreamRecord | null> {
      const db = getDb();
      const rows = await db
        .select()
        .from(streams)
        .where(and(eq(streams.projectId, projectId), eq(streams.name, name)))
        .limit(1);
      return rows[0] ?? null;
    },

    async createStreamBaseline(input): Promise<StreamRecord> {
      const db = getDb();
      const [inserted] = await db
        .insert(streams)
        .values({
          projectId: input.projectId,
          name: input.name,
          baselineSchemaJson: input.schema,
          baselineHash: input.hash,
          mutedPathsJson: [],
          eventCount: 1,
        })
        .onConflictDoNothing()
        .returning();

      if (inserted) {
        const [proj] = await db
          .select({ orgId: projects.orgId })
          .from(projects)
          .where(eq(projects.id, input.projectId))
          .limit(1);
        if (proj) {
          await db
            .update(organizations)
            .set({ periodEventCount: sql`${organizations.periodEventCount} + 1` })
            .where(eq(organizations.id, proj.orgId));
        }
        return inserted;
      }

      const existing = await this.findStream(input.projectId, input.name);
      if (!existing) {
        throw new Error("Failed to create or load stream baseline.");
      }
      return existing;
    },

    async incrementStreamCounters(streamId: string, orgId: string): Promise<void> {
      const db = getDb();
      await Promise.all([
        db
          .update(streams)
          .set({
            eventCount: sql`${streams.eventCount} + 1`,
            lastSeenAt: new Date(),
          })
          .where(eq(streams.id, streamId)),
        db
          .update(organizations)
          .set({
            periodEventCount: sql`${organizations.periodEventCount} + 1`,
          })
          .where(eq(organizations.id, orgId)),
      ]);
    },

    async recordDriftEvent(input: RecordDriftInput): Promise<RecordDriftResult> {
      const db = getDb();
      const now = new Date();

      const [existing] = await db
        .select()
        .from(driftEvents)
        .where(
          and(
            eq(driftEvents.streamId, input.streamId),
            eq(driftEvents.detectedHash, input.detectedHash),
            eq(driftEvents.status, "open")
          )
        )
        .limit(1);

      if (existing) {
        const [updated] = await db
          .update(driftEvents)
          .set({
            occurrenceCount: sql`${driftEvents.occurrenceCount} + 1`,
            lastSeenAt: now,
          })
          .where(eq(driftEvents.id, existing.id))
          .returning();
        return { event: updated ?? existing, isNew: false };
      }

      const [inserted] = await db
        .insert(driftEvents)
        .values({
          streamId: input.streamId,
          previousHash: input.previousHash,
          detectedHash: input.detectedHash,
          severity: input.severity,
          diffJson: input.diffJson,
          detectedSchemaJson: input.detectedSchemaJson,
          redactedSampleJson: input.redactedSampleJson,
          zodPatch: input.zodPatch,
          tsPatch: input.tsPatch,
          status: "open",
          occurrenceCount: 1,
          detectedAt: now,
          lastSeenAt: now,
        })
        .returning();

      return { event: inserted, isNew: true };
    },

    async listEnabledAlertChannels(projectId: string): Promise<AlertChannelRecord[]> {
      const db = getDb();
      return db
        .select()
        .from(alertChannels)
        .where(
          and(
            eq(alertChannels.projectId, projectId),
            eq(alertChannels.enabled, true)
          )
        );
    },

    async recordAlertDelivery(input: AlertDeliveryInput): Promise<void> {
      const db = getDb();
      await db.insert(alertDeliveries).values({
        channelId: input.channelId,
        driftEventId: input.driftEventId,
        status: input.status,
        responseCode: input.responseCode ?? null,
        errorMessage: input.errorMessage ?? null,
      });
    },

    async cleanupExpiredRecords(now = new Date()): Promise<CleanupResult> {
      const db = getDb();
      const allProjects = await db
        .select({ id: projects.id, retentionDays: projects.retentionDays })
        .from(projects);

      let deletedDriftEvents = 0;
      let deletedAlertDeliveries = 0;

      for (const project of allProjects) {
        const cutoff = new Date(now.getTime() - project.retentionDays * 86_400_000);
        const projectStreams = await db
          .select({ id: streams.id })
          .from(streams)
          .where(eq(streams.projectId, project.id));

        for (const stream of projectStreams) {
          const deleted = await db
            .delete(driftEvents)
            .where(
              and(
                eq(driftEvents.streamId, stream.id),
                lt(driftEvents.detectedAt, cutoff)
              )
            )
            .returning({ id: driftEvents.id });
          deletedDriftEvents += deleted.length;
        }

        const projectChannels = await db
          .select({ id: alertChannels.id })
          .from(alertChannels)
          .where(eq(alertChannels.projectId, project.id));

        for (const channel of projectChannels) {
          const deleted = await db
            .delete(alertDeliveries)
            .where(
              and(
                eq(alertDeliveries.channelId, channel.id),
                lt(alertDeliveries.attemptedAt, cutoff)
              )
            )
            .returning({ id: alertDeliveries.id });
          deletedAlertDeliveries += deleted.length;
        }
      }

      return { deletedDriftEvents, deletedAlertDeliveries };
    },

    async syncOrganizationPlanByCustomer(input): Promise<boolean> {
      const db = getDb();
      const [updated] = await db
        .update(organizations)
        .set({
          plan: input.plan,
          billingSubscriptionId: input.billingSubscriptionId,
        })
        .where(eq(organizations.billingCustomerId, input.billingCustomerId))
        .returning({ id: organizations.id });

      if (!updated) return false;

      await db
        .update(projects)
        .set({ retentionDays: input.retentionDays })
        .where(eq(projects.orgId, updated.id));

      return true;
    },

    async ensureUserWorkspace(input): Promise<OrganizationWithRole> {
      const db = getDb();
      const existing = await db
        .select({ organization: organizations, role: organizationMembers.role })
        .from(organizationMembers)
        .innerJoin(organizations, eq(organizationMembers.orgId, organizations.id))
        .where(eq(organizationMembers.userId, input.userId))
        .limit(1);

      if (existing[0]) {
        return existing[0];
      }

      const orgName = input.email
        ? `${input.email.split("@")[0]}'s Workspace`
        : "My Workspace";

      const [org] = await db
        .insert(organizations)
        .values({ name: orgName, plan: "free" })
        .returning();

      await db.insert(organizationMembers).values({
        orgId: org.id,
        userId: input.userId,
        role: "owner",
      });

      return { organization: org, role: "owner" };
    },

    async listProjectsForOrg(orgId: string): Promise<ProjectSummary[]> {
      const db = getDb();
      const projectRows = await db
        .select()
        .from(projects)
        .where(eq(projects.orgId, orgId))
        .orderBy(desc(projects.createdAt));

      const summaries: ProjectSummary[] = [];
      for (const project of projectRows) {
        const streamList = await this.listStreamsForProject(project.id);
        summaries.push({
          ...project,
          streamCount: streamList.length,
          openBreakingCount: streamList.reduce((a, s) => a + s.openBreakingCount, 0),
          openNonBreakingCount: streamList.reduce(
            (a, s) => a + s.openNonBreakingCount,
            0
          ),
          totalEvents: streamList.reduce((a, s) => a + s.eventCount, 0),
        });
      }
      return summaries;
    },

    async getDashboardOverview(
      orgId: string,
      role: MemberRole
    ): Promise<DashboardOverviewResult> {
      const db = getDb();
      const [organization] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, orgId))
        .limit(1);

      if (!organization) {
        throw new Error("Organization not found.");
      }

      const projectList = await this.listProjectsForOrg(orgId);
      const recentDrifts: DashboardOverviewResult["recentDrifts"] = [];

      if (projectList.length > 0) {
        const projectMap = new Map(projectList.map((p) => [p.id, p]));
        const streamRows = await db
          .select()
          .from(streams)
          .where(
            inArray(
              streams.projectId,
              projectList.map((p) => p.id)
            )
          );

        if (streamRows.length > 0) {
          const streamMap = new Map(streamRows.map((s) => [s.id, s]));
          const driftRows = await db
            .select()
            .from(driftEvents)
            .where(
              and(
                inArray(
                  driftEvents.streamId,
                  streamRows.map((s) => s.id)
                ),
                eq(driftEvents.status, "open")
              )
            )
            .orderBy(desc(driftEvents.lastSeenAt))
            .limit(8);

          for (const event of driftRows) {
            const st = streamMap.get(event.streamId);
            const pr = st ? projectMap.get(st.projectId) : undefined;
            if (st && pr) {
              recentDrifts.push({
                event,
                streamName: st.name,
                projectSlug: pr.slug,
                projectName: pr.name,
              });
            }
          }
        }
      }

      return {
        organization,
        role,
        projects: projectList,
        totalStreams: projectList.reduce((a, p) => a + p.streamCount, 0),
        openBreakingCount: projectList.reduce((a, p) => a + p.openBreakingCount, 0),
        openNonBreakingCount: projectList.reduce(
          (a, p) => a + p.openNonBreakingCount,
          0
        ),
        recentDrifts,
      };
    },

    async findProjectBySlug(orgId: string, slug: string): Promise<ProjectRecord | null> {
      const db = getDb();
      const [row] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.orgId, orgId), eq(projects.slug, slug)))
        .limit(1);
      return row ?? null;
    },

    async createProject(input): Promise<ProjectRecord> {
      const db = getDb();
      const [created] = await db
        .insert(projects)
        .values({
          orgId: input.orgId,
          name: input.name,
          slug: input.slug,
          apiKeyHash: input.apiKeyHash,
          apiKeyPrefix: input.apiKeyPrefix,
          retentionDays: input.retentionDays,
        })
        .returning();
      return created;
    },

    async rotateProjectApiKey(input): Promise<ProjectRecord | null> {
      const db = getDb();
      const [updated] = await db
        .update(projects)
        .set({
          apiKeyHash: input.apiKeyHash,
          apiKeyPrefix: input.apiKeyPrefix,
        })
        .where(
          and(eq(projects.id, input.projectId), eq(projects.orgId, input.orgId))
        )
        .returning();
      return updated ?? null;
    },

    async deleteProject(projectId: string, orgId: string): Promise<boolean> {
      const db = getDb();
      const deleted = await db
        .delete(projects)
        .where(and(eq(projects.id, projectId), eq(projects.orgId, orgId)))
        .returning({ id: projects.id });
      return deleted.length > 0;
    },

    async listOrgMembers(orgId: string): Promise<OrganizationMemberRecord[]> {
      const db = getDb();
      return db
        .select()
        .from(organizationMembers)
        .where(eq(organizationMembers.orgId, orgId));
    },

    async listStreamsForProject(projectId: string): Promise<StreamSummary[]> {
      const db = getDb();
      const streamRows = await db
        .select()
        .from(streams)
        .where(eq(streams.projectId, projectId))
        .orderBy(desc(streams.lastSeenAt));

      if (streamRows.length === 0) return [];

      const eventRows = await db
        .select()
        .from(driftEvents)
        .where(
          inArray(
            driftEvents.streamId,
            streamRows.map((s) => s.id)
          )
        );

      return streamRows
        .map((stream) => {
          const own = eventRows.filter((e) => e.streamId === stream.id);
          let latestDriftAt: Date | null = null;
          let openBreakingCount = 0;
          let openNonBreakingCount = 0;

          for (const e of own) {
            if (!latestDriftAt || e.lastSeenAt > latestDriftAt) {
              latestDriftAt = e.lastSeenAt;
            }
            if (e.status === "open") {
              if (e.severity === "breaking") openBreakingCount += 1;
              else openNonBreakingCount += 1;
            }
          }

          return {
            ...stream,
            openBreakingCount,
            openNonBreakingCount,
            latestDriftAt,
          };
        })
        .sort((a, b) => {
          if (b.openBreakingCount !== a.openBreakingCount) {
            return b.openBreakingCount - a.openBreakingCount;
          }
          return b.lastSeenAt.getTime() - a.lastSeenAt.getTime();
        });
    },

    async getStreamDetail(
      projectId: string,
      streamId: string
    ): Promise<StreamDetailResult | null> {
      const db = getDb();
      const [stream] = await db
        .select()
        .from(streams)
        .where(and(eq(streams.id, streamId), eq(streams.projectId, projectId)))
        .limit(1);

      if (!stream) return null;

      const events = await db
        .select()
        .from(driftEvents)
        .where(eq(driftEvents.streamId, streamId))
        .orderBy(desc(driftEvents.lastSeenAt));

      return { stream, driftEvents: events };
    },

    async acceptDriftBaseline(input): Promise<boolean> {
      const db = getDb();
      const [stream] = await db
        .select()
        .from(streams)
        .where(
          and(eq(streams.id, input.streamId), eq(streams.projectId, input.projectId))
        )
        .limit(1);
      if (!stream) return false;

      const [event] = await db
        .select()
        .from(driftEvents)
        .where(
          and(
            eq(driftEvents.id, input.driftEventId),
            eq(driftEvents.streamId, stream.id)
          )
        )
        .limit(1);
      if (!event) return false;

      await Promise.all([
        db
          .update(streams)
          .set({
            baselineSchemaJson: event.detectedSchemaJson,
            baselineHash: event.detectedHash,
          })
          .where(eq(streams.id, stream.id)),
        db
          .update(driftEvents)
          .set({ status: "accepted" })
          .where(eq(driftEvents.id, event.id)),
      ]);
      return true;
    },

    async muteDriftEvent(input): Promise<boolean> {
      const db = getDb();
      const [stream] = await db
        .select({ id: streams.id })
        .from(streams)
        .where(
          and(eq(streams.id, input.streamId), eq(streams.projectId, input.projectId))
        )
        .limit(1);
      if (!stream) return false;

      const updated = await db
        .update(driftEvents)
        .set({ status: "muted" })
        .where(
          and(
            eq(driftEvents.id, input.driftEventId),
            eq(driftEvents.streamId, stream.id)
          )
        )
        .returning({ id: driftEvents.id });

      return updated.length > 0;
    },

    async toggleMuteFieldPath(input): Promise<string[] | null> {
      const db = getDb();
      const [stream] = await db
        .select({ id: streams.id, mutedPathsJson: streams.mutedPathsJson })
        .from(streams)
        .where(
          and(eq(streams.id, input.streamId), eq(streams.projectId, input.projectId))
        )
        .limit(1);
      if (!stream) return null;

      const set = new Set(stream.mutedPathsJson);
      if (set.has(input.path)) set.delete(input.path);
      else set.add(input.path);
      const nextPaths = Array.from(set).sort();

      await db
        .update(streams)
        .set({ mutedPathsJson: nextPaths })
        .where(eq(streams.id, stream.id));

      return nextPaths;
    },

    async listAlertChannelsForProject(
      projectId: string
    ): Promise<AlertChannelRecord[]> {
      const db = getDb();
      return db
        .select()
        .from(alertChannels)
        .where(eq(alertChannels.projectId, projectId))
        .orderBy(desc(alertChannels.createdAt));
    },

    async listAlertDeliveriesForProject(
      projectId: string,
      limit = 25
    ): Promise<AlertDeliveryRecord[]> {
      const db = getDb();
      const rows = await db
        .select({
          id: alertDeliveries.id,
          channelId: alertDeliveries.channelId,
          channelName: alertChannels.name,
          driftEventId: alertDeliveries.driftEventId,
          status: alertDeliveries.status,
          responseCode: alertDeliveries.responseCode,
          errorMessage: alertDeliveries.errorMessage,
          attemptedAt: alertDeliveries.attemptedAt,
        })
        .from(alertDeliveries)
        .innerJoin(alertChannels, eq(alertDeliveries.channelId, alertChannels.id))
        .where(eq(alertChannels.projectId, projectId))
        .orderBy(desc(alertDeliveries.attemptedAt))
        .limit(limit);

      return rows;
    },

    async createAlertChannel(input): Promise<AlertChannelRecord> {
      const db = getDb();
      const [created] = await db
        .insert(alertChannels)
        .values({
          projectId: input.projectId,
          name: input.name,
          type: input.type,
          destinationUrl: input.destinationUrl,
          minSeverity: input.minSeverity,
          enabled: true,
        })
        .returning();
      return created;
    },

    async updateAlertChannel(input): Promise<AlertChannelRecord | null> {
      const db = getDb();
      const patch: Partial<typeof alertChannels.$inferInsert> = {};
      if (typeof input.enabled === "boolean") patch.enabled = input.enabled;
      if (input.minSeverity) patch.minSeverity = input.minSeverity;
      if (input.name) patch.name = input.name;

      const [updated] = await db
        .update(alertChannels)
        .set(patch)
        .where(
          and(
            eq(alertChannels.id, input.channelId),
            eq(alertChannels.projectId, input.projectId)
          )
        )
        .returning();
      return updated ?? null;
    },

    async deleteAlertChannel(
      projectId: string,
      channelId: string
    ): Promise<boolean> {
      const db = getDb();
      const deleted = await db
        .delete(alertChannels)
        .where(
          and(
            eq(alertChannels.id, channelId),
            eq(alertChannels.projectId, projectId)
          )
        )
        .returning({ id: alertChannels.id });
      return deleted.length > 0;
    },

    async findAlertChannel(
      projectId: string,
      channelId: string
    ): Promise<AlertChannelRecord | null> {
      const db = getDb();
      const [row] = await db
        .select()
        .from(alertChannels)
        .where(
          and(
            eq(alertChannels.id, channelId),
            eq(alertChannels.projectId, projectId)
          )
        )
        .limit(1);
      return row ?? null;
    },
  };
}

let cachedRepo: PayloadPulseRepository | null = null;
let cachedMode: "postgres" | "memory" | null = null;

export function getRepositoryMode(): "postgres" | "memory" {
  return isDatabaseConfigured() ? "postgres" : "memory";
}

export function getRepository(): PayloadPulseRepository {
  const mode = getRepositoryMode();
  if (!cachedRepo || cachedMode !== mode) {
    cachedRepo =
      mode === "postgres" ? createPostgresRepository() : createMemoryRepository();
    cachedMode = mode;
  }
  return cachedRepo;
}
