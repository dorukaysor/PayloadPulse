import type { PlanId } from "@/lib/billing/plans";
import type { SchemaDiffItem, SchemaNode, Severity } from "@/lib/engine/types";

export type MemberRole = "owner" | "member";
export type AlertChannelType = "slack" | "discord" | "webhook";
export type AlertMinSeverity = "breaking" | "all";
export type AlertDeliveryStatus = "sent" | "failed" | "deduped";
export type DriftStatus = "open" | "accepted" | "muted";

export interface OrganizationRecord {
  id: string;
  name: string;
  plan: PlanId;
  billingProvider: string | null;
  billingCustomerId: string | null;
  billingSubscriptionId: string | null;
  periodEventCount: number;
  periodResetAt: Date;
  createdAt: Date;
}

export interface OrganizationMemberRecord {
  id: string;
  orgId: string;
  userId: string;
  role: MemberRole;
  createdAt: Date;
}

export interface OrganizationWithRole {
  organization: OrganizationRecord;
  role: MemberRole;
}

export interface ProjectRecord {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  apiKeyHash: string;
  apiKeyPrefix: string;
  retentionDays: number;
  createdAt: Date;
}

export interface ProjectWithOrg {
  project: ProjectRecord;
  organization: OrganizationRecord;
}

export interface ProjectSummary extends ProjectRecord {
  streamCount: number;
  openBreakingCount: number;
  openNonBreakingCount: number;
  totalEvents: number;
}

export interface StreamRecord {
  id: string;
  projectId: string;
  name: string;
  baselineSchemaJson: SchemaNode;
  baselineHash: string;
  mutedPathsJson: string[];
  lastSeenAt: Date;
  eventCount: number;
  createdAt: Date;
}

export interface StreamSummary extends StreamRecord {
  openBreakingCount: number;
  openNonBreakingCount: number;
  latestDriftAt: Date | null;
}

export interface DriftEventRecord {
  id: string;
  streamId: string;
  previousHash: string;
  detectedHash: string;
  severity: Severity;
  diffJson: SchemaDiffItem[];
  detectedSchemaJson: SchemaNode;
  redactedSampleJson: unknown;
  zodPatch: string;
  tsPatch: string;
  status: DriftStatus;
  occurrenceCount: number;
  detectedAt: Date;
  lastSeenAt: Date;
}

export interface AlertChannelRecord {
  id: string;
  projectId: string;
  name: string;
  type: AlertChannelType;
  destinationUrl: string;
  minSeverity: AlertMinSeverity;
  enabled: boolean;
  createdAt: Date;
}

export interface AlertDeliveryRecord {
  id: string;
  channelId: string;
  channelName?: string;
  driftEventId: string | null;
  status: AlertDeliveryStatus;
  responseCode: number | null;
  errorMessage: string | null;
  attemptedAt: Date;
}

export interface AlertDeliveryInput {
  channelId: string;
  driftEventId: string | null;
  status: AlertDeliveryStatus;
  responseCode?: number | null;
  errorMessage?: string | null;
}

export interface RecordDriftInput {
  streamId: string;
  previousHash: string;
  detectedHash: string;
  severity: Severity;
  diffJson: SchemaDiffItem[];
  detectedSchemaJson: SchemaNode;
  redactedSampleJson: unknown;
  zodPatch: string;
  tsPatch: string;
}

export interface RecordDriftResult {
  event: DriftEventRecord;
  isNew: boolean;
}

export interface CleanupResult {
  deletedDriftEvents: number;
  deletedAlertDeliveries: number;
}

export interface StreamDetailResult {
  stream: StreamRecord;
  driftEvents: DriftEventRecord[];
}

export interface DashboardOverviewResult {
  organization: OrganizationRecord;
  role: MemberRole;
  projects: ProjectSummary[];
  totalStreams: number;
  openBreakingCount: number;
  openNonBreakingCount: number;
  recentDrifts: Array<{
    event: DriftEventRecord;
    streamName: string;
    projectSlug: string;
    projectName: string;
  }>;
}

export interface PayloadPulseRepository {
  // Ingest / webhook / cron methods
  findProjectByApiKeyHash(apiKeyHash: string): Promise<ProjectWithOrg | null>;
  findStream(projectId: string, name: string): Promise<StreamRecord | null>;
  createStreamBaseline(input: {
    projectId: string;
    name: string;
    schema: SchemaNode;
    hash: string;
  }): Promise<StreamRecord>;
  incrementStreamCounters(streamId: string, orgId: string): Promise<void>;
  recordDriftEvent(input: RecordDriftInput): Promise<RecordDriftResult>;
  listEnabledAlertChannels(projectId: string): Promise<AlertChannelRecord[]>;
  recordAlertDelivery(input: AlertDeliveryInput): Promise<void>;
  cleanupExpiredRecords(now?: Date): Promise<CleanupResult>;
  syncOrganizationPlanByCustomer(input: {
    billingCustomerId: string;
    billingSubscriptionId: string | null;
    plan: PlanId;
    retentionDays: number;
  }): Promise<boolean>;

  // Auth / workspace / dashboard methods
  ensureUserWorkspace(input: {
    userId: string;
    email?: string;
  }): Promise<OrganizationWithRole>;
  getDashboardOverview(orgId: string, role: MemberRole): Promise<DashboardOverviewResult>;
  listProjectsForOrg(orgId: string): Promise<ProjectSummary[]>;
  findProjectBySlug(orgId: string, slug: string): Promise<ProjectRecord | null>;
  createProject(input: {
    orgId: string;
    name: string;
    slug: string;
    apiKeyHash: string;
    apiKeyPrefix: string;
    retentionDays: number;
  }): Promise<ProjectRecord>;
  rotateProjectApiKey(input: {
    projectId: string;
    orgId: string;
    apiKeyHash: string;
    apiKeyPrefix: string;
  }): Promise<ProjectRecord | null>;
  deleteProject(projectId: string, orgId: string): Promise<boolean>;
  listOrgMembers(orgId: string): Promise<OrganizationMemberRecord[]>;

  // Stream & drift actions
  listStreamsForProject(projectId: string): Promise<StreamSummary[]>;
  getStreamDetail(projectId: string, streamId: string): Promise<StreamDetailResult | null>;
  acceptDriftBaseline(input: {
    projectId: string;
    streamId: string;
    driftEventId: string;
  }): Promise<boolean>;
  muteDriftEvent(input: {
    projectId: string;
    streamId: string;
    driftEventId: string;
  }): Promise<boolean>;
  toggleMuteFieldPath(input: {
    projectId: string;
    streamId: string;
    path: string;
  }): Promise<string[] | null>;

  // Alert channels & deliveries
  listAlertChannelsForProject(projectId: string): Promise<AlertChannelRecord[]>;
  listAlertDeliveriesForProject(
    projectId: string,
    limit?: number
  ): Promise<AlertDeliveryRecord[]>;
  createAlertChannel(input: {
    projectId: string;
    name: string;
    type: AlertChannelType;
    destinationUrl: string;
    minSeverity: AlertMinSeverity;
  }): Promise<AlertChannelRecord>;
  updateAlertChannel(input: {
    projectId: string;
    channelId: string;
    enabled?: boolean;
    minSeverity?: AlertMinSeverity;
    name?: string;
  }): Promise<AlertChannelRecord | null>;
  deleteAlertChannel(projectId: string, channelId: string): Promise<boolean>;
  findAlertChannel(
    projectId: string,
    channelId: string
  ): Promise<AlertChannelRecord | null>;
}
