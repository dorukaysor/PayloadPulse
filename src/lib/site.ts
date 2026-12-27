export const SITE_NAME = "PayloadPulse";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://payloadpulse.vercel.app"
).replace(/\/$/, "");
export const REPO_URL = "https://github.com/dorukaysor/PayloadPulse";

export const SITE_DESCRIPTION =
  "Lightweight webhook and AI agent tool-call drift linter. Samples live payloads, redacts PII before storage, diffs structural contracts, and emits Zod/TypeScript patches.";
