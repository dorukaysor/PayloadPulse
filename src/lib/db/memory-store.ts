import { randomUUID } from "node:crypto";
import {
  diffSchemas,
  generateTypeScriptInterface,
  generateZodSchema,
  inferSchema,
  redactPayload,
} from "@/lib/engine";
import { hashSchema } from "@/lib/engine/hash.server";
import { hashApiKey } from "@/lib/security/api-keys";
import type {
  AlertChannelRecord,
  AlertDeliveryInput,
  AlertDeliveryRecord,
  CleanupResult,
  DashboardOverviewResult,
  DriftEventRecord,
  MemberRole,
  OrganizationMemberRecord,
  OrganizationRecord,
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

/**
 * Deterministic API key seeded only in the local in-memory fallback store
 * (when DATABASE_URL is not configured) for zero-config local testing.
 */
export const DEV_DEMO_API_KEY = "pp_live_dev_demo_key_payloadpulse_01";
export const DEV_DEMO_ORG_ID = "00000000-0000-4000-8000-000000000001";
export const DEV_DEMO_USER_ID = "00000000-0000-4000-8000-000000000099";

interface MemoryState {
  organizations: Map<string, OrganizationRecord>;
  organizationMembers: Map<string, OrganizationMemberRecord>;
  projects: Map<string, ProjectRecord>;
  streams: Map<string, StreamRecord>;
  driftEvents: Map<string, DriftEventRecord>;
  alertChannels: Map<string, AlertChannelRecord>;
  alertDeliveries: AlertDeliveryRecord[];
}

const globalForMemory = globalThis as typeof globalThis & {
  __payloadPulseMemoryStateV2?: MemoryState;
};

function createSeededState(includeDemoStreams = true): MemoryState {
  const now = new Date();
  const orgId = DEV_DEMO_ORG_ID;
  const projectId = "00000000-0000-4000-8000-000000000002";

  const org: OrganizationRecord = {
    id: orgId,
    name: "Local Demo Org",
    plan: "indie",
    billingProvider: "stripe",
    billingCustomerId: "cus_demo_local",
    billingSubscriptionId: null,
    periodEventCount: includeDemoStreams ? 18_420 : 0,
    periodResetAt: now,
    createdAt: now,
  };

  const member: OrganizationMemberRecord = {
    id: "00000000-0000-4000-8000-000000000003",
    orgId,
    userId: DEV_DEMO_USER_ID,
    role: "owner",
    createdAt: now,
  };

  const project: ProjectRecord = {
    id: projectId,
    orgId,
    name: "Production API",
    slug: "local-demo",
    apiKeyHash: hashApiKey(DEV_DEMO_API_KEY),
    apiKeyPrefix: DEV_DEMO_API_KEY.slice(0, 14),
    retentionDays: 30,
    createdAt: new Date(now.getTime() - 14 * 86_400_000),
  };

  const state: MemoryState = {
    organizations: new Map([[orgId, org]]),
    organizationMembers: new Map([[member.id, member]]),
    projects: new Map([[projectId, project]]),
    streams: new Map(),
    driftEvents: new Map(),
    alertChannels: new Map(),
    alertDeliveries: [],
  };

  if (includeDemoStreams) {
    // 1. Stripe invoice.paid with an open breaking drift event
    const stripeBase = inferSchema(
      redactPayload({
        id: "evt_1P9x2kL8mN4q",
        type: "invoice.paid",
        customer_email: "maya@acme.io",
        amount_paid: 1900,
        currency: "usd",
        subscription: { id: "sub_9012", status: "active" },
        api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH1234"].join("_"),
      }).value
    );
    const stripeBaseHash = hashSchema(stripeBase);
    const stripeIncomingRedacted = redactPayload({
      id: "evt_1P9y1aB4cD7e",
      type: "invoice.paid",
      customer_email: null,
      amount_paid: "59.00",
      currency: "usd",
      billing_reason: "subscription_cycle",
      api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH9999"].join("_"),
    }).value;
    const stripeIncoming = inferSchema(stripeIncomingRedacted);
    const stripeIncomingHash = hashSchema(stripeIncoming);
    const stripeDiff = diffSchemas(stripeBase, stripeIncoming);
    const stripeStreamId = "00000000-0000-4000-8000-000000000101";
    const stripeEventId = "00000000-0000-4000-8000-000000000201";

    state.streams.set(stripeStreamId, {
      id: stripeStreamId,
      projectId,
      name: "stripe.invoice.paid",
      baselineSchemaJson: stripeBase,
      baselineHash: stripeBaseHash,
      mutedPathsJson: [],
      lastSeenAt: new Date(now.getTime() - 4 * 60_000),
      eventCount: 12_480,
      createdAt: new Date(now.getTime() - 12 * 86_400_000),
    });

    state.driftEvents.set(stripeEventId, {
      id: stripeEventId,
      streamId: stripeStreamId,
      previousHash: stripeBaseHash,
      detectedHash: stripeIncomingHash,
      severity: "breaking",
      diffJson: stripeDiff.items,
      detectedSchemaJson: stripeIncoming,
      redactedSampleJson: stripeIncomingRedacted,
      zodPatch: generateZodSchema(stripeIncoming, "stripe.invoice.paid"),
      tsPatch: generateTypeScriptInterface(stripeIncoming, "stripe.invoice.paid"),
      status: "open",
      occurrenceCount: 14,
      detectedAt: new Date(now.getTime() - 38 * 60_000),
      lastSeenAt: new Date(now.getTime() - 4 * 60_000),
    });

    // 2. AI Agent tool call with a non-breaking drift
    const agentBase = inferSchema(
      redactPayload({
        tool: "search_customers",
        confidence: 0.94,
        results: [{ id: "cus_01", email: "ops@orbit.app", plan: "team", mrr: 59 }],
      }).value
    );
    const agentBaseHash = hashSchema(agentBase);
    const agentIncomingRedacted = redactPayload({
      tool: "search_customers",
      confidence: 0.91,
      latency_ms: 142,
      results: [{ id: "cus_02", email: "dev@signal.co", plan: "indie", mrr: 19 }],
    }).value;
    const agentIncoming = inferSchema(agentIncomingRedacted);
    const agentIncomingHash = hashSchema(agentIncoming);
    const agentDiff = diffSchemas(agentBase, agentIncoming);
    const agentStreamId = "00000000-0000-4000-8000-000000000102";
    const agentEventId = "00000000-0000-4000-8000-000000000202";

    state.streams.set(agentStreamId, {
      id: agentStreamId,
      projectId,
      name: "agent.search_customers",
      baselineSchemaJson: agentBase,
      baselineHash: agentBaseHash,
      mutedPathsJson: [],
      lastSeenAt: new Date(now.getTime() - 18 * 60_000),
      eventCount: 4_110,
      createdAt: new Date(now.getTime() - 9 * 86_400_000),
    });

    state.driftEvents.set(agentEventId, {
      id: agentEventId,
      streamId: agentStreamId,
      previousHash: agentBaseHash,
      detectedHash: agentIncomingHash,
      severity: "non_breaking",
      diffJson: agentDiff.items,
      detectedSchemaJson: agentIncoming,
      redactedSampleJson: agentIncomingRedacted,
      zodPatch: generateZodSchema(agentIncoming, "agent.search_customers"),
      tsPatch: generateTypeScriptInterface(agentIncoming, "agent.search_customers"),
      status: "open",
      occurrenceCount: 3,
      detectedAt: new Date(now.getTime() - 2 * 3_600_000),
      lastSeenAt: new Date(now.getTime() - 18 * 60_000),
    });

    // 3. GitHub PR webhook (healthy)
    const ghBase = inferSchema(
      redactPayload({
        action: "opened",
        number: 412,
        sender: { login: "doruk", email: "doruk@payloadpulse.dev" },
        pull_request: { draft: false, merged: false, changed_files: 6 },
      }).value
    );
    const ghStreamId = "00000000-0000-4000-8000-000000000103";

    state.streams.set(ghStreamId, {
      id: ghStreamId,
      projectId,
      name: "github.pull_request",
      baselineSchemaJson: ghBase,
      baselineHash: hashSchema(ghBase),
      mutedPathsJson: [],
      lastSeenAt: new Date(now.getTime() - 2 * 60_000),
      eventCount: 1_830,
      createdAt: new Date(now.getTime() - 14 * 86_400_000),
    });

    // Alert channel + delivery audit history
    const channelId = "00000000-0000-4000-8000-000000000301";
    state.alertChannels.set(channelId, {
      id: channelId,
      projectId,
      name: "#eng-webhooks",
      type: "slack",
      destinationUrl: "https://hooks.slack.com/services/T00000000/B00000000/DEMO",
      minSeverity: "breaking",
      enabled: true,
      createdAt: new Date(now.getTime() - 10 * 86_400_000),
    });

    state.alertDeliveries.push(
      {
        id: "00000000-0000-4000-8000-000000000401",
        channelId,
        channelName: "#eng-webhooks",
        driftEventId: stripeEventId,
        status: "sent",
        responseCode: 200,
        errorMessage: null,
        attemptedAt: new Date(now.getTime() - 37 * 60_000),
      },
      {
        id: "00000000-0000-4000-8000-000000000402",
        channelId,
        channelName: "#eng-webhooks",
        driftEventId: stripeEventId,
        status: "deduped",
        responseCode: null,
        errorMessage: null,
        attemptedAt: new Date(now.getTime() - 4 * 60_000),
      }
    );
  }

  return state;
}

export function getMemoryState(): MemoryState {
  if (!globalForMemory.__payloadPulseMemoryStateV2) {
    // Keep unit tests deterministic with empty streams when running under Vitest
    const isTest = Boolean(process.env.VITEST);
    globalForMemory.__payloadPulseMemoryStateV2 = createSeededState(!isTest);
  }
  return globalForMemory.__payloadPulseMemoryStateV2;
}

export function resetMemoryState(includeDemoStreams = false): void {
  globalForMemory.__payloadPulseMemoryStateV2 = createSeededState(includeDemoStreams);
}

function summarizeStreams(state: MemoryState, projectId: string): StreamSummary[] {
  const result: StreamSummary[] = [];
  for (const stream of state.streams.values()) {
    if (stream.projectId !== projectId) continue;
    let openBreakingCount = 0;
    let openNonBreakingCount = 0;
    let latestDriftAt: Date | null = null;

    for (const evt of state.driftEvents.values()) {
      if (evt.streamId !== stream.id) continue;
      if (!latestDriftAt || evt.lastSeenAt > latestDriftAt) {
        latestDriftAt = evt.lastSeenAt;
      }
      if (evt.status === "open") {
        if (evt.severity === "breaking") openBreakingCount += 1;
        else openNonBreakingCount += 1;
      }
    }

    result.push({
      ...stream,
      openBreakingCount,
      openNonBreakingCount,
      latestDriftAt,
    });
  }

  return result.sort((a, b) => {
    if (b.openBreakingCount !== a.openBreakingCount) {
      return b.openBreakingCount - a.openBreakingCount;
    }
    return b.lastSeenAt.getTime() - a.lastSeenAt.getTime();
  });
}

function summarizeProjects(state: MemoryState, orgId: string): ProjectSummary[] {
  const projects: ProjectSummary[] = [];
  for (const project of state.projects.values()) {
    if (project.orgId !== orgId) continue;
    const streams = summarizeStreams(state, project.id);
    projects.push({
      ...project,
      streamCount: streams.length,
      openBreakingCount: streams.reduce((acc, s) => acc + s.openBreakingCount, 0),
      openNonBreakingCount: streams.reduce(
        (acc, s) => acc + s.openNonBreakingCount,
        0
      ),
      totalEvents: streams.reduce((acc, s) => acc + s.eventCount, 0),
    });
  }
  return projects.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function createMemoryRepository(): PayloadPulseRepository {
  return {
    async findProjectByApiKeyHash(apiKeyHash: string): Promise<ProjectWithOrg | null> {
      const state = getMemoryState();
      for (const project of state.projects.values()) {
        if (project.apiKeyHash === apiKeyHash) {
          const organization = state.organizations.get(project.orgId);
          if (!organization) return null;
          return { project, organization };
        }
      }
      return null;
    },

    async findStream(projectId: string, name: string): Promise<StreamRecord | null> {
      const state = getMemoryState();
      for (const stream of state.streams.values()) {
        if (stream.projectId === projectId && stream.name === name) {
          return stream;
        }
      }
      return null;
    },

    async createStreamBaseline(input): Promise<StreamRecord> {
      const state = getMemoryState();
      const now = new Date();
      const stream: StreamRecord = {
        id: randomUUID(),
        projectId: input.projectId,
        name: input.name,
        baselineSchemaJson: input.schema,
        baselineHash: input.hash,
        mutedPathsJson: [],
        lastSeenAt: now,
        eventCount: 1,
        createdAt: now,
      };
      state.streams.set(stream.id, stream);

      const project = state.projects.get(input.projectId);
      if (project) {
        const org = state.organizations.get(project.orgId);
        if (org) org.periodEventCount += 1;
      }
      return stream;
    },

    async incrementStreamCounters(streamId: string, orgId: string): Promise<void> {
      const state = getMemoryState();
      const stream = state.streams.get(streamId);
      if (stream) {
        stream.eventCount += 1;
        stream.lastSeenAt = new Date();
      }
      const org = state.organizations.get(orgId);
      if (org) {
        org.periodEventCount += 1;
      }
    },

    async recordDriftEvent(input: RecordDriftInput): Promise<RecordDriftResult> {
      const state = getMemoryState();
      const now = new Date();

      for (const existing of state.driftEvents.values()) {
        if (
          existing.streamId === input.streamId &&
          existing.detectedHash === input.detectedHash &&
          existing.status === "open"
        ) {
          existing.occurrenceCount += 1;
          existing.lastSeenAt = now;
          return { event: existing, isNew: false };
        }
      }

      const event: DriftEventRecord = {
        id: randomUUID(),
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
      };
      state.driftEvents.set(event.id, event);
      return { event, isNew: true };
    },

    async listEnabledAlertChannels(projectId: string): Promise<AlertChannelRecord[]> {
      const state = getMemoryState();
      return Array.from(state.alertChannels.values()).filter(
        (ch) => ch.projectId === projectId && ch.enabled
      );
    },

    async recordAlertDelivery(input: AlertDeliveryInput): Promise<void> {
      const state = getMemoryState();
      const channel = state.alertChannels.get(input.channelId);
      state.alertDeliveries.unshift({
        id: randomUUID(),
        channelId: input.channelId,
        channelName: channel?.name,
        driftEventId: input.driftEventId,
        status: input.status,
        responseCode: input.responseCode ?? null,
        errorMessage: input.errorMessage ?? null,
        attemptedAt: new Date(),
      });
    },

    async cleanupExpiredRecords(now = new Date()): Promise<CleanupResult> {
      const state = getMemoryState();
      let deletedDriftEvents = 0;
      let deletedAlertDeliveries = 0;

      for (const [id, event] of state.driftEvents.entries()) {
        const stream = state.streams.get(event.streamId);
        const project = stream ? state.projects.get(stream.projectId) : undefined;
        const retentionDays = project?.retentionDays ?? 7;
        const cutoffMs = now.getTime() - retentionDays * 86_400_000;
        if (event.detectedAt.getTime() < cutoffMs) {
          state.driftEvents.delete(id);
          deletedDriftEvents += 1;
        }
      }

      const remainingDeliveries: AlertDeliveryRecord[] = [];
      for (const delivery of state.alertDeliveries) {
        const channel = state.alertChannels.get(delivery.channelId);
        const project = channel ? state.projects.get(channel.projectId) : undefined;
        const retentionDays = project?.retentionDays ?? 7;
        const cutoffMs = now.getTime() - retentionDays * 86_400_000;
        if (delivery.attemptedAt.getTime() < cutoffMs) {
          deletedAlertDeliveries += 1;
        } else {
          remainingDeliveries.push(delivery);
        }
      }
      state.alertDeliveries = remainingDeliveries;

      return { deletedDriftEvents, deletedAlertDeliveries };
    },

    async syncOrganizationPlanByCustomer(input): Promise<boolean> {
      const state = getMemoryState();
      for (const org of state.organizations.values()) {
        if (org.billingCustomerId === input.billingCustomerId) {
          org.plan = input.plan;
          org.billingSubscriptionId = input.billingSubscriptionId;
          for (const project of state.projects.values()) {
            if (project.orgId === org.id) {
              project.retentionDays = input.retentionDays;
            }
          }
          return true;
        }
      }
      return false;
    },

    async ensureUserWorkspace(input): Promise<OrganizationWithRole> {
      const state = getMemoryState();
      for (const member of state.organizationMembers.values()) {
        if (member.userId === input.userId) {
          const org = state.organizations.get(member.orgId);
          if (org) return { organization: org, role: member.role };
        }
      }
      const org = state.organizations.get(DEV_DEMO_ORG_ID)!;
      return { organization: org, role: "owner" };
    },

    async getDashboardOverview(
      orgId: string,
      role: MemberRole
    ): Promise<DashboardOverviewResult> {
      const state = getMemoryState();
      const organization =
        state.organizations.get(orgId) ?? state.organizations.get(DEV_DEMO_ORG_ID)!;
      const projects = summarizeProjects(state, organization.id);

      const recentDrifts: DashboardOverviewResult["recentDrifts"] = [];
      for (const project of projects) {
        for (const stream of state.streams.values()) {
          if (stream.projectId !== project.id) continue;
          for (const event of state.driftEvents.values()) {
            if (event.streamId !== stream.id || event.status !== "open") continue;
            recentDrifts.push({
              event,
              streamName: stream.name,
              projectSlug: project.slug,
              projectName: project.name,
            });
          }
        }
      }

      recentDrifts.sort(
        (a, b) => b.event.lastSeenAt.getTime() - a.event.lastSeenAt.getTime()
      );

      return {
        organization,
        role,
        projects,
        totalStreams: projects.reduce((acc, p) => acc + p.streamCount, 0),
        openBreakingCount: projects.reduce((acc, p) => acc + p.openBreakingCount, 0),
        openNonBreakingCount: projects.reduce(
          (acc, p) => acc + p.openNonBreakingCount,
          0
        ),
        recentDrifts: recentDrifts.slice(0, 8),
      };
    },

    async listProjectsForOrg(orgId: string): Promise<ProjectSummary[]> {
      return summarizeProjects(getMemoryState(), orgId);
    },

    async findProjectBySlug(orgId: string, slug: string): Promise<ProjectRecord | null> {
      const state = getMemoryState();
      for (const project of state.projects.values()) {
        if (project.orgId === orgId && project.slug === slug) {
          return project;
        }
      }
      return null;
    },

    async createProject(input): Promise<ProjectRecord> {
      const state = getMemoryState();
      const project: ProjectRecord = {
        id: randomUUID(),
        orgId: input.orgId,
        name: input.name,
        slug: input.slug,
        apiKeyHash: input.apiKeyHash,
        apiKeyPrefix: input.apiKeyPrefix,
        retentionDays: input.retentionDays,
        createdAt: new Date(),
      };
      state.projects.set(project.id, project);
      return project;
    },

    async rotateProjectApiKey(input): Promise<ProjectRecord | null> {
      const state = getMemoryState();
      const project = state.projects.get(input.projectId);
      if (!project || project.orgId !== input.orgId) return null;
      project.apiKeyHash = input.apiKeyHash;
      project.apiKeyPrefix = input.apiKeyPrefix;
      return project;
    },

    async deleteProject(projectId: string, orgId: string): Promise<boolean> {
      const state = getMemoryState();
      const project = state.projects.get(projectId);
      if (!project || project.orgId !== orgId) return false;
      state.projects.delete(projectId);
      for (const [sid, stream] of state.streams.entries()) {
        if (stream.projectId === projectId) {
          state.streams.delete(sid);
          for (const [eid, evt] of state.driftEvents.entries()) {
            if (evt.streamId === sid) state.driftEvents.delete(eid);
          }
        }
      }
      return true;
    },

    async listOrgMembers(orgId: string): Promise<OrganizationMemberRecord[]> {
      const state = getMemoryState();
      return Array.from(state.organizationMembers.values()).filter(
        (m) => m.orgId === orgId
      );
    },

    async listStreamsForProject(projectId: string): Promise<StreamSummary[]> {
      return summarizeStreams(getMemoryState(), projectId);
    },

    async getStreamDetail(
      projectId: string,
      streamId: string
    ): Promise<StreamDetailResult | null> {
      const state = getMemoryState();
      const stream = state.streams.get(streamId);
      if (!stream || stream.projectId !== projectId) return null;
      const driftEvents = Array.from(state.driftEvents.values())
        .filter((e) => e.streamId === streamId)
        .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
      return { stream, driftEvents };
    },

    async acceptDriftBaseline(input): Promise<boolean> {
      const state = getMemoryState();
      const stream = state.streams.get(input.streamId);
      const event = state.driftEvents.get(input.driftEventId);
      if (
        !stream ||
        stream.projectId !== input.projectId ||
        !event ||
        event.streamId !== stream.id
      ) {
        return false;
      }

      stream.baselineSchemaJson = event.detectedSchemaJson;
      stream.baselineHash = event.detectedHash;
      event.status = "accepted";
      return true;
    },

    async muteDriftEvent(input): Promise<boolean> {
      const state = getMemoryState();
      const stream = state.streams.get(input.streamId);
      const event = state.driftEvents.get(input.driftEventId);
      if (
        !stream ||
        stream.projectId !== input.projectId ||
        !event ||
        event.streamId !== stream.id
      ) {
        return false;
      }
      event.status = "muted";
      return true;
    },

    async toggleMuteFieldPath(input): Promise<string[] | null> {
      const state = getMemoryState();
      const stream = state.streams.get(input.streamId);
      if (!stream || stream.projectId !== input.projectId) return null;

      const set = new Set(stream.mutedPathsJson);
      if (set.has(input.path)) {
        set.delete(input.path);
      } else {
        set.add(input.path);
      }
      stream.mutedPathsJson = Array.from(set).sort();
      return stream.mutedPathsJson;
    },

    async listAlertChannelsForProject(
      projectId: string
    ): Promise<AlertChannelRecord[]> {
      const state = getMemoryState();
      return Array.from(state.alertChannels.values())
        .filter((ch) => ch.projectId === projectId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async listAlertDeliveriesForProject(
      projectId: string,
      limit = 25
    ): Promise<AlertDeliveryRecord[]> {
      const state = getMemoryState();
      const channelIds = new Set(
        Array.from(state.alertChannels.values())
          .filter((ch) => ch.projectId === projectId)
          .map((ch) => ch.id)
      );
      return state.alertDeliveries
        .filter((d) => channelIds.has(d.channelId))
        .slice(0, limit);
    },

    async createAlertChannel(input): Promise<AlertChannelRecord> {
      const state = getMemoryState();
      const channel: AlertChannelRecord = {
        id: randomUUID(),
        projectId: input.projectId,
        name: input.name,
        type: input.type,
        destinationUrl: input.destinationUrl,
        minSeverity: input.minSeverity,
        enabled: true,
        createdAt: new Date(),
      };
      state.alertChannels.set(channel.id, channel);
      return channel;
    },

    async updateAlertChannel(input): Promise<AlertChannelRecord | null> {
      const state = getMemoryState();
      const channel = state.alertChannels.get(input.channelId);
      if (!channel || channel.projectId !== input.projectId) return null;
      if (typeof input.enabled === "boolean") channel.enabled = input.enabled;
      if (input.minSeverity) channel.minSeverity = input.minSeverity;
      if (input.name) channel.name = input.name;
      return channel;
    },

    async deleteAlertChannel(
      projectId: string,
      channelId: string
    ): Promise<boolean> {
      const state = getMemoryState();
      const channel = state.alertChannels.get(channelId);
      if (!channel || channel.projectId !== projectId) return false;
      state.alertChannels.delete(channelId);
      state.alertDeliveries = state.alertDeliveries.filter(
        (d) => d.channelId !== channelId
      );
      return true;
    },

    async findAlertChannel(
      projectId: string,
      channelId: string
    ): Promise<AlertChannelRecord | null> {
      const state = getMemoryState();
      const channel = state.alertChannels.get(channelId);
      if (!channel || channel.projectId !== projectId) return null;
      return channel;
    },
  };
}
