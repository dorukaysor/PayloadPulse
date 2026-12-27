import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, Terminal } from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import Hairline from "@/components/ui/hairline";
import { REDACTION_RULES } from "@/lib/engine";
import { REPO_URL, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs — Ingest API & Self-Hosting",
  description:
    "How to send webhook and AI agent payloads to PayloadPulse, understand PII redaction rules, and deploy your own instance on Vercel, Supabase, and Upstash.",
};

const RAW_CURL = `curl -X POST ${SITE_URL}/api/ingest \\
  -H "Authorization: Bearer pp_live_your_key" \\
  -H "X-PayloadPulse-Stream: stripe.invoice.paid" \\
  -H "Content-Type: application/json" \\
  -d '{"id":"evt_1","amount":1900,"customer_email":"buyer@acme.io"}'`;

const ENVELOPE_TS = `await fetch("${SITE_URL}/api/ingest", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.PAYLOADPULSE_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    stream: "agent.search_customers",
    payload: toolResult,
  }),
});`;

const RESPONSE_EXAMPLE = `{
  "status": "drift_detected",
  "isNew": true,
  "stream": "stripe.invoice.paid",
  "streamId": "00000000-0000-4000-8000-000000000101",
  "driftEventId": "00000000-0000-4000-8000-000000000201",
  "severity": "breaking",
  "occurrenceCount": 1,
  "hash": "9f86d081884c7d659a2feaa0c55ad015...",
  "redactedFields": 2
}`;

export default function DocsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 space-y-12">
        <div>
          <p className="font-mono text-xs text-muted">Documentation</p>
          <h1 className="mt-2.5 text-3xl font-medium tracking-[-0.025em] text-foreground sm:text-4xl">
            Ingest API and self-hosting guide
          </h1>
          <p className="mt-3 text-sm leading-6 text-text-secondary">
            PayloadPulse runs as a single Next.js 16 app. Point any webhook or wrap any LLM tool-call in under a minute.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              variant="default"
              render={<Link href="/dashboard" />}
            >
              Open dashboard
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              render={
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer" />
              }
            >
              View source on GitHub
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          </div>
        </div>

        <Hairline variant="subtle" borderColor="rgba(255,255,255,0.08)" thickness={1} />

        {/* Ingest API */}
        <section id="ingest" className="space-y-5">
          <div>
            <h2 className="text-xl font-medium tracking-[-0.015em] text-foreground">
              POST /api/ingest
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-text-secondary">
              Accepts JSON payloads up to <code className="font-mono text-xs text-foreground">128KB</code> authenticated with a project API key (<code className="font-mono text-xs text-foreground">Authorization: Bearer pp_live_...</code>). Supports both raw webhook bodies and a JSON envelope.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border bg-code-header px-4 py-2 text-xs">
              <span className="inline-flex items-center gap-2 font-mono text-text-secondary">
                <Terminal className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
                Mode 1 · Raw webhook + header (or ?stream=)
              </span>
              <CopyButton text={RAW_CURL} />
            </div>
            <pre className="code-scroll overflow-x-auto bg-background p-4 font-mono text-xs leading-6 text-foreground/85">
              <code>{RAW_CURL}</code>
            </pre>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border bg-code-header px-4 py-2 text-xs">
              <span className="font-mono text-text-secondary">
                Mode 2 · Envelope for AI agent tool calls (TypeScript)
              </span>
              <CopyButton text={ENVELOPE_TS} />
            </div>
            <pre className="code-scroll overflow-x-auto bg-background p-4 font-mono text-xs leading-6 text-foreground/85">
              <code>{ENVELOPE_TS}</code>
            </pre>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="border-b border-border bg-code-header px-4 py-2 text-xs font-mono text-text-secondary">
              Sample 202 Accepted response
            </div>
            <pre className="code-scroll overflow-x-auto bg-background p-4 font-mono text-xs leading-6 text-foreground/85">
              <code>{RESPONSE_EXAMPLE}</code>
            </pre>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-code-header text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-foreground/85">
                <tr>
                  <td className="px-4 py-2.5 font-mono text-[var(--status-ok)]">202</td>
                  <td className="px-4 py-2.5">Accepted (<code className="font-mono">baseline_created</code>, <code className="font-mono">ok</code>, <code className="font-mono">muted_drift</code>, or <code className="font-mono">drift_detected</code>). Alerts dispatch post-response via <code className="font-mono">after()</code>.</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-[var(--status-warn)]">400</td>
                  <td className="px-4 py-2.5">Invalid JSON body or missing/invalid stream name.</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-[var(--status-break)]">401</td>
                  <td className="px-4 py-2.5">Missing, malformed, or unrecognized Bearer API key.</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-[var(--status-break)]">413</td>
                  <td className="px-4 py-2.5">Request payload exceeds the 128KB cap (checked on header and stream).</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-[var(--status-warn)]">429</td>
                  <td className="px-4 py-2.5">Per-project sliding-window rate limit or monthly quota reached.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <Hairline variant="subtle" borderColor="rgba(255,255,255,0.08)" thickness={1} />

        {/* Self-Hosting */}
        <section id="self-host" className="space-y-5">
          <div>
            <h2 className="text-xl font-medium tracking-[-0.015em] text-foreground">
              Self-hosting
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-text-secondary">
              Deploy on Vercel with Supabase and Upstash Redis. Without database or Redis env vars, PayloadPulse runs out of the box with its built-in in-memory demo store.
            </p>
          </div>

          <ol className="space-y-3 text-sm text-foreground/85 list-decimal list-inside">
            <li>
              Import <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline decoration-border-strong underline-offset-4 hover:text-foreground">dorukaysor/PayloadPulse</a> into Vercel.
            </li>
            <li>
              Copy <code className="font-mono text-xs text-foreground">.env.example</code> values into Vercel Environment Variables (Supabase URL/keys, pooled <code className="font-mono text-xs text-foreground">DATABASE_URL</code>, Upstash Redis URL/token, and <code className="font-mono text-xs text-foreground">CRON_SECRET</code>).
            </li>
            <li>
              Run <code className="font-mono text-xs text-foreground">npm run db:generate && npm run db:migrate</code> and apply <code className="font-mono text-xs text-foreground">supabase/migrations/0001_rls.sql</code> in the Supabase SQL Editor.
            </li>
            <li>
              Deploy — Vercel automatically schedules the daily cleanup cron from <code className="font-mono text-xs text-foreground">vercel.json</code>.
            </li>
          </ol>
        </section>

        <Hairline variant="subtle" borderColor="rgba(255,255,255,0.08)" thickness={1} />

        {/* Redaction Summary */}
        <section id="redaction" className="space-y-4">
          <h2 className="text-xl font-medium tracking-[-0.015em] text-foreground">
            Redaction pipeline
          </h2>
          <p className="text-sm text-text-secondary">
            Every payload passes through these rules before persistence while keeping JSON structural types intact.
          </p>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-code-header text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Rule</th>
                  <th className="px-4 py-2.5 font-medium">Replacement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {REDACTION_RULES.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-4 py-2.5 font-medium text-foreground">{rule.label}</td>
                    <td className="px-4 py-2.5 font-mono text-[var(--status-ok)]">{rule.replacement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
