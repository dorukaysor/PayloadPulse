"use client";

import { Bell, Settings, X } from "lucide-react";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog";
import { Button } from "@/components/ui/button";
import type {
  AlertChannelRecord,
  AlertDeliveryRecord,
  OrganizationMemberRecord,
} from "@/lib/db/types";
import { AlertChannelsClient } from "./alert-channels-client";
import { ProjectSettingsClient } from "./project-settings-client";

interface ProjectHeaderActionsProps {
  projectSlug: string;
  projectName: string;
  apiKeyPrefix: string;
  retentionDays: number;
  planName: string;
  maxSeats: number;
  currentUserId: string;
  currentUserEmail: string;
  channels: AlertChannelRecord[];
  deliveries: AlertDeliveryRecord[];
  members: OrganizationMemberRecord[];
}

export function ProjectHeaderActions({
  projectSlug,
  projectName,
  apiKeyPrefix,
  retentionDays,
  planName,
  maxSeats,
  currentUserId,
  currentUserEmail,
  channels,
  deliveries,
  members,
}: ProjectHeaderActionsProps) {
  return (
    <div className="flex items-center gap-2">
      {/* Alerts Popup */}
      <GlassDialog>
        <GlassDialogTrigger asChild>
          <Button size="sm" variant="secondary">
            <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
            Alerts
          </Button>
        </GlassDialogTrigger>
        <GlassDialogContent className="!w-[min(94vw,820px)] !max-w-[820px] !p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <GlassDialogTitle>Alert channels</GlassDialogTitle>
              <GlassDialogDescription className="!mt-0 text-xs text-text-secondary">
                Route breaking schema drifts to Slack, Discord, or any HTTPS webhook. Alerts deduplicate automatically over a 1-hour window.
              </GlassDialogDescription>
            </div>
            <GlassDialogClose
              aria-label="Close alerts"
              className="!h-8 !w-8 !shrink-0 !rounded-lg !px-0 !py-0 !flex !items-center !justify-center"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </GlassDialogClose>
          </div>
          <div className="code-scroll mt-4 max-h-[68vh] overflow-y-auto pr-1">
            <AlertChannelsClient
              projectSlug={projectSlug}
              channels={channels}
              deliveries={deliveries}
            />
          </div>
        </GlassDialogContent>
      </GlassDialog>

      {/* Settings Popup */}
      <GlassDialog>
        <GlassDialogTrigger asChild>
          <Button size="sm" variant="secondary">
            <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
            Settings
          </Button>
        </GlassDialogTrigger>
        <GlassDialogContent className="!w-[min(94vw,680px)] !max-w-[680px] !p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <GlassDialogTitle>Project settings</GlassDialogTitle>
              <GlassDialogDescription className="!mt-0 text-xs text-text-secondary">
                Manage API keys, retention policy, and workspace access for {projectName}.
              </GlassDialogDescription>
            </div>
            <GlassDialogClose
              aria-label="Close settings"
              className="!h-8 !w-8 !shrink-0 !rounded-lg !px-0 !py-0 !flex !items-center !justify-center"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </GlassDialogClose>
          </div>
          <div className="code-scroll mt-4 max-h-[68vh] overflow-y-auto space-y-6 pr-1">
            <ProjectSettingsClient
              projectSlug={projectSlug}
              projectName={projectName}
              initialPrefix={apiKeyPrefix}
              retentionDays={retentionDays}
              planName={planName}
            />

            <section className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="border-b border-border bg-code-header px-4 py-2.5 text-xs text-muted">
                Workspace members ({members.length} / {maxSeats})
              </div>
              <ul className="divide-y divide-border-subtle">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between px-4 py-3 text-xs"
                  >
                    <span className="font-mono text-foreground/85">
                      {member.userId === currentUserId
                        ? currentUserEmail
                        : member.userId}
                    </span>
                    <span className="font-mono text-muted">{member.role}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  );
}
