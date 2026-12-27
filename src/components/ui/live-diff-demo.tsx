"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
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

/** Compact browser-safe fingerprint preview (server uses SHA-256). */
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
    <div className="rounded-xl border border-border bg-surface overflow-hidden">
      {/* Control strip */}
      <div className="flex flex-col gap-3 border-b border-border bg-[#0e0e11] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Sample scenario">
          {SCENARIOS.map((item) => {
            const active = scenarioId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScenarioId(item.id)}
                className={cn(
                  "relative h-8 rounded-md px-3 text-xs font-medium transition-colors duration-150 cursor-pointer",
                  active ? "text-foreground" : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="demo-scenario-pill"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-md border border-border-strong bg-surface-elevated"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-border bg-background p-1 self-start sm:self-auto">
          {(
            [
              { key: "baseline", label: "Baseline" },
              { key: "nonBreaking", label: "Optional key" },
              { key: "breaking", label: "Breaking drift" },
            ] as const
          ).map((opt) => {
            const active = mode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMode(opt.key)}
                className={cn(
                  "relative h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer",
                  active
                    ? opt.key === "breaking"
                      ? "text-rose-200"
                      : opt.key === "nonBreaking"
                        ? "text-amber-200"
                        : "text-emerald-200"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="demo-mode-pill"
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      "absolute inset-0 rounded-md border",
                      opt.key === "breaking"
                        ? "border-rose-500/30 bg-rose-500/10"
                        : opt.key === "nonBreaking"
                          ? "border-amber-500/30 bg-amber-500/10"
                          : "border-emerald-500/30 bg-emerald-500/10"
                    )}
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Instrument telemetry strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="text-foreground">{scenario.streamName}</span>
          <span className="text-zinc-600">/</span>
          <span className="text-muted tabular-nums">
            base {computed.baselineHash}
          </span>
          <span className="text-zinc-600">→</span>
          <span
            className={cn(
              "tabular-nums",
              computed.baselineHash === computed.incomingHash
                ? "text-emerald-400"
                : computed.diff.overallSeverity === "breaking"
                  ? "text-rose-400"
                  : "text-amber-400"
            )}
          >
            {computed.incomingHash}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" strokeWidth={1.5} />
            {computed.redacted.stats.redactedCount} redacted
          </span>

          {computed.diff.overallSeverity === "breaking" ? (
            <span className="inline-flex items-center gap-1.5 text-rose-300 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
              {computed.diff.breakingCount} breaking, {computed.diff.nonBreakingCount} optional
            </span>
          ) : computed.diff.overallSeverity === "non_breaking" ? (
            <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
              <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
              {computed.diff.nonBreakingCount} non-breaking
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Hash matched
            </span>
          )}
        </div>
      </div>

      {/* Split bench */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: AST Mutation List */}
        <div className="border-b border-border p-4 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between text-xs text-muted">
            <span>Structural mutations</span>
            <span className="font-mono tabular-nums">{computed.diff.items.length}</span>
          </div>

          {computed.diff.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background/60 p-4 text-xs leading-6 text-zinc-400">
              No drift detected. PayloadPulse increments the stream counter and returns{" "}
              <code className="font-mono text-zinc-200">202 Accepted</code> without inserting a duplicate drift event.
            </div>
          ) : (
            <ul className="space-y-2">
              {computed.diff.items.map((item) => (
                <li
                  key={`${item.path}-${item.kind}`}
                  className={cn(
                    "rounded-lg border px-3 py-2.5 text-xs",
                    item.severity === "breaking"
                      ? "border-rose-500/20 bg-rose-500/[0.04]"
                      : "border-amber-500/20 bg-amber-500/[0.04]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-foreground">{item.path}</span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[11px]",
                        item.severity === "breaking"
                          ? "text-rose-300"
                          : "text-amber-300"
                      )}
                    >
                      {item.severity === "breaking" ? "breaking" : "non-breaking"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                    <span className="font-sans text-muted">
                      {item.kind.replaceAll("_", " ")}
                    </span>
                    {item.before && (
                      <span className="text-rose-300/85 line-through">{item.before}</span>
                    )}
                    {item.before && item.after && <span className="text-zinc-600">→</span>}
                    {item.after && <span className="text-emerald-300">{item.after}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Code Output */}
        <div className="flex flex-col bg-background lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border bg-[#0e0e11] px-3 py-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { key: "diff", label: "Contract diff" },
                  { key: "zod", label: "Zod patch" },
                  { key: "redacted", label: "Redacted sample" },
                ] as const
              ).map((tab) => {
                const active = outputTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setOutputTab(tab.key)}
                    className={cn(
                      "relative h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer",
                      active ? "text-foreground" : "text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="demo-output-tab"
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-md border border-border-strong bg-surface-elevated"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <CopyButton text={activeCopyText} />
          </div>

          <pre className="code-scroll max-h-[340px] flex-1 overflow-x-auto p-4 font-mono text-xs leading-6">
            {outputTab === "diff" ? (
              computed.diffText.split("\n").map((line, index) => (
                <div
                  key={`${index}-${line.slice(0, 8)}`}
                  className={cn(
                    "-mx-2 rounded-sm px-2",
                    line.startsWith("+") && !line.startsWith("+++")
                      ? "bg-emerald-500/[0.08] text-emerald-300"
                      : line.startsWith("-") && !line.startsWith("---")
                        ? "bg-rose-500/[0.08] text-rose-300"
                        : line.startsWith("---") || line.startsWith("+++")
                          ? "text-zinc-500"
                          : "text-zinc-300"
                  )}
                >
                  {line || " "}
                </div>
              ))
            ) : (
              <code className="text-zinc-200">{activeCopyText}</code>
            )}
          </pre>
        </div>
      </div>
    </div>
  );
}
