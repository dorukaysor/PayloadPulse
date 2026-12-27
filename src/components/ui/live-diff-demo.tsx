"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import { GlassCard, GlassTabs } from "@/components/liquid-glass";
import {
  diffSchemas,
  generateSchemaDiffText,
  generateZodSchema,
  inferSchema,
  redactPayload,
  serializeCanonical,
} from "@/lib/engine";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

interface DemoScenario {
  id: string;
  label: string;
  streamName: string;
  baseline: Record<string, unknown>;
  nonBreaking: Record<string, unknown>;
  breaking: Record<string, unknown>;
}

const SCENARIOS: DemoScenario[] = [
  {
    id: "stripe",
    label: "Stripe invoice",
    streamName: "stripe.invoice.paid",
    baseline: {
      id: "evt_1P9x2kL8mN4q",
      type: "invoice.paid",
      customer_email: "maya@acme.io",
      amount_paid: 1900,
      currency: "usd",
      subscription: {
        id: "sub_9012",
        status: "active",
      },
      api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH1234"].join("_"),
    },
    nonBreaking: {
      id: "evt_1P9x8zQ1wR2t",
      type: "invoice.paid",
      customer_email: "liam@northstar.dev",
      amount_paid: 5900,
      currency: "usd",
      billing_reason: "subscription_cycle",
      subscription: {
        id: "sub_9044",
        status: "active",
      },
      api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH9999"].join("_"),
    },
    breaking: {
      id: "evt_1P9y1aB4cD7e",
      type: "invoice.paid",
      customer_email: null,
      amount_paid: "59.00",
      currency: "usd",
      billing_reason: "subscription_cycle",
      api_key: ["sk", "live", "51ExampleSecretKeyABCDEFGH9999"].join("_"),
    },
  },
  {
    id: "agent",
    label: "Agent tool call",
    streamName: "agent.search_customers",
    baseline: {
      tool: "search_customers",
      confidence: 0.94,
      results: [
        {
          id: "cus_01",
          email: "ops@orbit.app",
          plan: "team",
          mrr: 59,
        },
      ],
      authorization:
        "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.abc123def456",
    },
    nonBreaking: {
      tool: "search_customers",
      confidence: 0.91,
      latency_ms: 142,
      results: [
        {
          id: "cus_02",
          email: "dev@signal.co",
          plan: "indie",
          mrr: 19,
        },
      ],
      authorization:
        "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyIn0.xyz789uvw000",
    },
    breaking: {
      tool: "search_customers",
      confidence: "high",
      results: [
        {
          id: "cus_03",
          email: "dev@signal.co",
          mrr: "19",
        },
      ],
      authorization:
        "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzIn0.xyz789uvw000",
    },
  },
  {
    id: "github",
    label: "GitHub PR",
    streamName: "github.pull_request",
    baseline: {
      action: "opened",
      number: 412,
      sender: {
        login: "doruk",
        email: "doruk@payloadpulse.dev",
      },
      pull_request: {
        draft: false,
        merged: false,
        changed_files: 6,
      },
    },
    nonBreaking: {
      action: "synchronize",
      number: 412,
      installation_id: 88312,
      sender: {
        login: "doruk",
        email: "doruk@payloadpulse.dev",
      },
      pull_request: {
        draft: false,
        merged: false,
        changed_files: 9,
      },
    },
    breaking: {
      action: "opened",
      number: "412",
      sender: {
        login: "doruk",
        email: "doruk@payloadpulse.dev",
      },
      pull_request: {
        draft: null,
        changed_files: 9,
      },
    },
  },
];

function shortFingerprint(canonicalJson: string): string {
  let h = 2166136261;
  for (let i = 0; i < canonicalJson.length; i++) {
    h ^= canonicalJson.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

type Mode = "baseline" | "nonBreaking" | "breaking";
type OutputTab = "diff" | "zod" | "redacted";

export function LiveDiffDemo() {
  const [scenarioId, setScenarioId] = useState<string>(SCENARIOS[0].id);
  const [mode, setMode] = useState<Mode>("breaking");
  const [outputTab, setOutputTab] = useState<OutputTab>("diff");

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const computed = useMemo(() => {
    const baseRedacted = redactPayload(scenario.baseline);
    const incomingRaw =
      mode === "baseline"
        ? scenario.baseline
        : mode === "nonBreaking"
          ? scenario.nonBreaking
          : scenario.breaking;
    const incomingRedacted = redactPayload(incomingRaw);

    const baselineAst = inferSchema(baseRedacted.value);
    const incomingAst = inferSchema(incomingRedacted.value);
    const baselineHash = shortFingerprint(serializeCanonical(baselineAst));
    const incomingHash = shortFingerprint(serializeCanonical(incomingAst));
    const diff = diffSchemas(baselineAst, incomingAst);
    const diffText = generateSchemaDiffText(
      baselineAst,
      incomingAst,
      scenario.streamName
    );
    const zodPatch = generateZodSchema(incomingAst, scenario.streamName);

    return {
      redacted: incomingRedacted,
      baselineHash,
      incomingHash,
      diff,
      diffText,
      zodPatch,
    };
  }, [scenario, mode]);

  const activeCopyText =
    outputTab === "diff"
      ? computed.diffText
      : outputTab === "zod"
        ? computed.zodPatch
        : JSON.stringify(computed.redacted.value, null, 2);

  return (
    <GlassCard className="overflow-hidden rounded-2xl border border-border">
      {/* Control strip with liquid-glass segmented tabs */}
      <div className="flex flex-col gap-3 border-b border-border bg-code-header/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <GlassTabs
          aria-label="Sample scenario"
          size="sm"
          value={scenarioId}
          onValueChange={setScenarioId}
          options={SCENARIOS.map((s) => ({ value: s.id, label: s.label }))}
        />

        <GlassTabs
          aria-label="Drift mode"
          size="sm"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "baseline", label: "Baseline" },
            { value: "nonBreaking", label: "Optional key" },
            { value: "breaking", label: "Breaking drift" },
          ]}
        />
      </div>

      {/* Instrument telemetry strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/65 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="text-foreground font-medium">{scenario.streamName}</span>
          <span className="text-muted">/</span>
          <span className="text-muted tabular-nums">
            base {computed.baselineHash}
          </span>
          <span className="text-muted">→</span>
          <span
            className={cn(
              "tabular-nums font-medium",
              computed.baselineHash === computed.incomingHash
                ? "text-[var(--status-ok)]"
                : computed.diff.overallSeverity === "breaking"
                  ? "text-[var(--status-break)]"
                  : "text-[var(--status-warn)]"
            )}
          >
            {computed.incomingHash}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
            {computed.redacted.stats.redactedCount} redacted
          </span>

          {computed.diff.overallSeverity === "breaking" ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--status-break)]">
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
              {computed.diff.breakingCount} breaking, {computed.diff.nonBreakingCount} optional
            </span>
          ) : computed.diff.overallSeverity === "non_breaking" ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--status-warn)]">
              <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
              {computed.diff.nonBreakingCount} non-breaking
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--status-ok)]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Hash matched
            </span>
          )}
        </div>
      </div>

      {/* Split bench */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="border-b border-border bg-surface/50 p-4 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between text-xs text-muted">
            <span>Structural mutations</span>
            <span className="font-mono tabular-nums">{computed.diff.items.length}</span>
          </div>

          {computed.diff.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-code-bg p-4 text-xs leading-6 text-text-secondary">
              No drift detected. PayloadPulse increments the stream counter and returns{" "}
              <code className="font-mono text-foreground">202 Accepted</code> without storing a duplicate drift event.
            </div>
          ) : (
            <ul className="space-y-2">
              {computed.diff.items.map((item) => (
                <li
                  key={`${item.path}-${item.kind}`}
                  className="rounded-xl border px-3 py-2.5 text-xs"
                  style={{
                    borderColor:
                      item.severity === "breaking"
                        ? "var(--status-break-border)"
                        : "var(--status-warn-border)",
                    backgroundColor:
                      item.severity === "breaking"
                        ? "var(--status-break-soft)"
                        : "var(--status-warn-soft)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-foreground">{item.path}</span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[11px] font-medium",
                        item.severity === "breaking"
                          ? "text-[var(--status-break)]"
                          : "text-[var(--status-warn)]"
                      )}
                    >
                      {item.severity === "breaking" ? "breaking" : "non-breaking"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-text-secondary">
                    <span className="font-sans text-muted">
                      {item.kind.replaceAll("_", " ")}
                    </span>
                    {item.before && (
                      <span className="text-[var(--status-break)] line-through">
                        {item.before}
                      </span>
                    )}
                    {item.before && item.after && <span className="text-muted">→</span>}
                    {item.after && (
                      <span className="text-[var(--status-ok)]">{item.after}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col bg-code-bg lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-code-header px-3 py-2">
            <GlassTabs
              aria-label="Output format"
              size="sm"
              value={outputTab}
              onValueChange={setOutputTab}
              options={[
                { value: "diff", label: "Contract diff" },
                { value: "zod", label: "Zod patch" },
                { value: "redacted", label: "Redacted sample" },
              ]}
            />
            <CopyButton text={activeCopyText} />
          </div>

          <pre className="code-scroll max-h-[340px] flex-1 overflow-x-auto p-4 font-mono text-xs leading-6 text-code-fg">
            {outputTab === "diff" ? (
              computed.diffText.split("\n").map((line, index) => (
                <div
                  key={`${index}-${line.slice(0, 8)}`}
                  className="-mx-2 rounded-sm px-2"
                  style={
                    line.startsWith("+") && !line.startsWith("+++")
                      ? { backgroundColor: "var(--status-ok-soft)", color: "var(--status-ok)" }
                      : line.startsWith("-") && !line.startsWith("---")
                        ? { backgroundColor: "var(--status-break-soft)", color: "var(--status-break)" }
                        : line.startsWith("---") || line.startsWith("+++")
                          ? { color: "var(--text-muted)" }
                          : undefined
                  }
                >
                  {line || " "}
                </div>
              ))
            ) : (
              <code>{activeCopyText}</code>
            )}
          </pre>
        </div>
      </div>
    </GlassCard>
  );
}
