export type PlanId = "free" | "indie" | "team";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthlyUsd: number;
  maxProjects: number | null; // null = unlimited
  monthlyEvents: number;
  retentionDays: number;
  maxAlertChannels: number | null; // null = unlimited
  maxSeats: number;
  rateLimitPerMinute: number;
  features: string[];
  highlighted?: boolean;
  ctaLabel: string;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For side projects and trying live contract linting.",
    priceMonthlyUsd: 0,
    maxProjects: 1,
    monthlyEvents: 50_000,
    retentionDays: 7,
    maxAlertChannels: 1,
    maxSeats: 1,
    rateLimitPerMinute: 120,
    features: [
      "1 project",
      "50,000 events / month",
      "7-day drift history",
      "1 alert channel (webhook)",
      "Automatic PII & secret redaction",
    ],
    ctaLabel: "Start Free",
  },
  indie: {
    id: "indie",
    name: "Indie / Solo",
    tagline: "For solo founders shipping webhooks and AI agents in production.",
    priceMonthlyUsd: 19,
    maxProjects: 5,
    monthlyEvents: 500_000,
    retentionDays: 30,
    maxAlertChannels: 5,
    maxSeats: 1,
    rateLimitPerMinute: 600,
    features: [
      "5 projects",
      "500,000 events / month",
      "30-day drift history",
      "Slack & Discord alert routing",
      "One-click Zod & TypeScript patch export",
    ],
    highlighted: true,
    ctaLabel: "Get Started",
  },
  team: {
    id: "team",
    name: "Team",
    tagline: "For small engineering teams and agencies managing many integrations.",
    priceMonthlyUsd: 59,
    maxProjects: null,
    monthlyEvents: 2_500_000,
    retentionDays: 90,
    maxAlertChannels: null,
    maxSeats: 10,
    rateLimitPerMinute: 2_000,
    features: [
      "Unlimited projects",
      "2,500,000 events / month",
      "90-day drift history",
      "GitHub PR / Issue alert formatting",
      "Up to 10 team seats (Owner / Member)",
    ],
    ctaLabel: "Upgrade to Team",
  },
};

export const PLAN_LIST: PlanDefinition[] = [
  PLANS.free,
  PLANS.indie,
  PLANS.team,
];

export function isWithinProjectLimit(planId: PlanId, currentCount: number): boolean {
  const limit = PLANS[planId].maxProjects;
  return limit === null || currentCount < limit;
}

export function isWithinEventQuota(planId: PlanId, currentCount: number): boolean {
  return currentCount < PLANS[planId].monthlyEvents;
}

export function isWithinAlertChannelLimit(planId: PlanId, currentCount: number): boolean {
  const limit = PLANS[planId].maxAlertChannels;
  return limit === null || currentCount < limit;
}
