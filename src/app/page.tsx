import { Code2, Database, ShieldCheck, Terminal, Zap } from "lucide-react";
import ScrollAnimator, {
  ScrollAnimatorGroup,
} from "@/components/animations/ScrollAnimator";
import { GlassCard } from "@/components/liquid-glass";
import { HeroBackground } from "@/components/shared/hero-background";
import { CtaGlassLink, HeroActions } from "@/components/shared/hero-actions";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { CopyButton } from "@/components/ui/copy-button";
import Hairline from "@/components/ui/hairline";
import { LiveDiffDemo } from "@/components/ui/live-diff-demo";
import { REDACTION_RULES } from "@/lib/engine";
import { SITE_URL } from "@/lib/site";

const INGEST_SNIPPET = `curl -X POST ${SITE_URL}/api/ingest \\
  -H "Authorization: Bearer pp_live_your_key" \\
  -H "X-PayloadPulse-Stream: stripe.invoice.paid" \\
  -d @webhook.json`;

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero with quiet @animate-ui/react MotionGrid oscilloscope pulse */}
        <section className="relative overflow-hidden">
          <HeroBackground />
          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6 sm:pt-24 sm:pb-20">
            <ScrollAnimator direction="up" distance={16} className="max-w-3xl">
              <p className="font-mono text-xs text-accent-text">
                Webhook and AI agent contract drift linter
              </p>

              <h1 className="mt-4 text-4xl font-medium tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[56px] leading-[1.08]">
                Catch silent schema drift before it breaks production
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-7 text-text-secondary">
                PayloadPulse samples live webhook and LLM tool-call payloads,
                redacts PII before storage, diffs structural contracts via SHA-256
                fingerprints, and delivers copy-pasteable{" "}
                <code className="rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[13px] text-foreground">
                  zod
                </code>{" "}
                and TypeScript patches.
              </p>

              <HeroActions />
            </ScrollAnimator>

            {/* Ingest quickstart GlassCard */}
            <ScrollAnimator
              direction="up"
              distance={14}
              delay={0.08}
              className="mt-12 max-w-2xl"
            >
              <GlassCard className="overflow-hidden rounded-2xl border border-border">
                <div className="flex items-center justify-between border-b border-border bg-code-header/80 px-4 py-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-mono text-text-secondary">
                    <Terminal className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
                    POST /api/ingest
                  </span>
                  <CopyButton text={INGEST_SNIPPET} />
                </div>
                <pre className="code-scroll overflow-x-auto bg-code-bg/90 p-4 font-mono text-xs leading-6 text-code-fg">
                  <code>{INGEST_SNIPPET}</code>
                </pre>
              </GlassCard>
            </ScrollAnimator>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Hairline variant="subtle" borderColor="var(--border)" thickness={1} />
        </div>

        {/* Interactive Diff Bench */}
        <section id="demo" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <ScrollAnimator direction="up" distance={16}>
            <div className="mb-8 max-w-2xl">
              <h2 className="text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-3xl">
                Live contract diff bench
              </h2>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Runs directly on the same redactor, AST inferencer, diff engine, and Zod patch generator that power the ingestion API.
              </p>
            </div>
            <LiveDiffDemo />
          </ScrollAnimator>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Hairline variant="subtle" borderColor="var(--border)" thickness={1} />
        </div>

        {/* Core Wedges in frosted Material GlassCards */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-3xl">
            Focused on contracts, not raw log storage
          </h2>

          <ScrollAnimatorGroup
            stagger={0.07}
            className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <ScrollAnimator direction="up" distance={14}>
              <GlassCard className="h-full rounded-2xl border border-border p-6">
                <Database className="h-4 w-4 text-accent-text" strokeWidth={1.5} />
                <h3 className="mt-4 text-sm font-medium text-foreground">
                  Zero raw-log hoarding
                </h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">
                  Store canonical AST hashes, diff events, and PII-redacted samples instead of gigabytes of raw webhook bodies.
                </p>
              </GlassCard>
            </ScrollAnimator>

            <ScrollAnimator direction="up" distance={14}>
              <GlassCard className="h-full rounded-2xl border border-border p-6">
                <Zap className="h-4 w-4 text-accent-text" strokeWidth={1.5} />
                <h3 className="mt-4 text-sm font-medium text-foreground">
                  Zero-config onboarding
                </h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">
                  Skip Protobuf and Avro CI ceremony. Send one event to{" "}
                  <code className="font-mono text-xs text-foreground">/api/ingest</code>{" "}
                  and the baseline contract is inferred automatically.
                </p>
              </GlassCard>
            </ScrollAnimator>

            <ScrollAnimator direction="up" distance={14}>
              <GlassCard className="h-full rounded-2xl border border-border p-6">
                <Code2 className="h-4 w-4 text-accent-text" strokeWidth={1.5} />
                <h3 className="mt-4 text-sm font-medium text-foreground">
                  Actionable patches, quiet alerts
                </h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">
                  Breaking alerts deduplicate over a 1-hour window and ship with ready-to-paste{" "}
                  <code className="font-mono text-xs text-foreground">zod</code> and TypeScript diffs.
                </p>
              </GlassCard>
            </ScrollAnimator>
          </ScrollAnimatorGroup>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Hairline variant="subtle" borderColor="var(--border)" thickness={1} />
        </div>

        {/* Redaction Rules */}
        <section id="redaction" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <ScrollAnimator direction="up" distance={14}>
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-1.5 h-4 w-4 shrink-0 text-accent-text"
                strokeWidth={1.5}
              />
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.02em] text-foreground sm:text-3xl">
                  Plain-English redaction rules
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
                  Unredacted payloads are never persisted. Every sample passes through these rules while keeping JSON structural types intact.
                </p>
              </div>
            </div>

            <GlassCard className="mt-8 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-code-header/80 text-xs text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Rule</th>
                    <th className="px-4 py-3 font-medium">Matched patterns</th>
                    <th className="px-4 py-3 font-medium">Replacement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {REDACTION_RULES.map((rule) => (
                    <tr
                      key={rule.id}
                      className="transition-colors duration-150 hover:bg-surface-elevated/60"
                    >
                      <td className="px-4 py-3 text-xs font-medium text-foreground whitespace-nowrap">
                        {rule.label}
                      </td>
                      <td className="px-4 py-3 text-xs leading-5 text-text-secondary">
                        {rule.description}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--status-ok)] whitespace-nowrap">
                        {rule.replacement}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassCard>
          </ScrollAnimator>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Hairline variant="dashed" borderColor="var(--border-strong)" thickness={1} />
        </div>

        {/* Lead Magnet CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <GlassCard className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border p-6 sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="text-lg font-medium tracking-[-0.015em] text-foreground">
                Need a hardened Zod schema right now
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Paste any JSON sample, cURL command, or HAR archive. Everything runs locally in your browser with no signup.
              </p>
            </div>
            <CtaGlassLink href="/tools/zod-generator" label="Launch Zod generator" />
          </GlassCard>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
