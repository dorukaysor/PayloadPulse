import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { SchemaDiffItem, SchemaNode } from "@/lib/engine/types";

export const planEnum = pgEnum("plan_tier", ["free", "indie", "team"]);
export const memberRoleEnum = pgEnum("member_role", ["owner", "member"]);
export const driftSeverityEnum = pgEnum("drift_severity", [
  "breaking",
  "non_breaking",
]);
export const driftStatusEnum = pgEnum("drift_status", [
  "open",
  "accepted",
  "muted",
]);
export const alertChannelTypeEnum = pgEnum("alert_channel_type", [
  "slack",
  "discord",
  "webhook",
]);
export const alertMinSeverityEnum = pgEnum("alert_min_severity", [
  "breaking",
  "all",
]);
export const alertDeliveryStatusEnum = pgEnum("alert_delivery_status", [
  "sent",
  "failed",
  "deduped",
]);

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  plan: planEnum("plan").notNull().default("free"),
  billingProvider: text("billing_provider").default("stripe"),
  billingCustomerId: text("billing_customer_id"),
  billingSubscriptionId: text("billing_subscription_id"),
  periodEventCount: bigint("period_event_count", { mode: "number" })
    .notNull()
    .default(0),
  periodResetAt: timestamp("period_reset_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    role: memberRoleEnum("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("org_members_org_user_idx").on(table.orgId, table.userId),
    index("org_members_user_idx").on(table.userId),
  ]
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    apiKeyHash: text("api_key_hash").notNull(),
    apiKeyPrefix: text("api_key_prefix").notNull(),
    retentionDays: integer("retention_days").notNull().default(7),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("projects_org_slug_idx").on(table.orgId, table.slug),
    uniqueIndex("projects_api_key_hash_idx").on(table.apiKeyHash),
  ]
);

export const streams = pgTable(
  "streams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    baselineSchemaJson: jsonb("baseline_schema_json").$type<SchemaNode>().notNull(),
    baselineHash: text("baseline_hash").notNull(),
    mutedPathsJson: jsonb("muted_paths_json").$type<string[]>().notNull().default([]),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    eventCount: bigint("event_count", { mode: "number" }).notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("streams_project_name_idx").on(table.projectId, table.name),
  ]
);

export const driftEvents = pgTable(
  "drift_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    streamId: uuid("stream_id")
      .notNull()
      .references(() => streams.id, { onDelete: "cascade" }),
    previousHash: text("previous_hash").notNull(),
    detectedHash: text("detected_hash").notNull(),
    severity: driftSeverityEnum("severity").notNull(),
    diffJson: jsonb("diff_json").$type<SchemaDiffItem[]>().notNull(),
    detectedSchemaJson: jsonb("detected_schema_json").$type<SchemaNode>().notNull(),
    redactedSampleJson: jsonb("redacted_sample_json").notNull(),
    zodPatch: text("zod_patch").notNull(),
    tsPatch: text("ts_patch").notNull(),
    status: driftStatusEnum("status").notNull().default("open"),
    occurrenceCount: integer("occurrence_count").notNull().default(1),
    detectedAt: timestamp("detected_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("drift_events_stream_hash_status_idx").on(
      table.streamId,
      table.detectedHash,
      table.status
    ),
    index("drift_events_stream_detected_idx").on(
      table.streamId,
      table.detectedAt
    ),
  ]
);

export const alertChannels = pgTable(
  "alert_channels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: alertChannelTypeEnum("type").notNull(),
    destinationUrl: text("destination_url").notNull(),
    minSeverity: alertMinSeverityEnum("min_severity").notNull().default("breaking"),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("alert_channels_project_idx").on(table.projectId)]
);

export const alertDeliveries = pgTable(
  "alert_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => alertChannels.id, { onDelete: "cascade" }),
    driftEventId: uuid("drift_event_id").references(() => driftEvents.id, {
      onDelete: "cascade",
    }),
    status: alertDeliveryStatusEnum("status").notNull(),
    responseCode: integer("response_code"),
    errorMessage: text("error_message"),
    attemptedAt: timestamp("attempted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("alert_deliveries_channel_idx").on(table.channelId),
    index("alert_deliveries_attempted_idx").on(table.attemptedAt),
  ]
);
