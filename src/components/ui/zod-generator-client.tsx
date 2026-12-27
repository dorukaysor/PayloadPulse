"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Download, Lock, ShieldCheck, Upload } from "lucide-react";
import { ArrowRightIcon } from "@animateicons/react/lucide";
import { GlassButton, GlassCard, GlassTabs } from "@/components/liquid-glass";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import {
  generateTypeScriptInterface,
  generateZodSchema,
  inferSchema,
  parseSampleInput,
  redactPayload,
  type SampleInputFormat,
} from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

const SAMPLE_PRESETS: Record<SampleInputFormat, string> = {
  json: `{
  "id": "evt_1P9x2kL8mN4q",
  "type": "invoice.paid",
  "customer_email": "maya@acme.io",
  "amount_paid": 1900,
  "currency": "usd",
  "paid": true,
  "refunded_at": null,
  "line_items": [
    { "price_id": "price_indie", "quantity": 1, "unit_amount": 1900 }
  ],
  "api_key": "whsec_demo_example_ABCDEFGH123456"
}`,
  curl: `curl -X POST https://api.example.com/webhooks/stripe \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer pp_live_example" \\
  --data-raw '{"type":"agent.tool_result","tool":"lookup_order","email":"buyer@shop.io","order_id":"ord_901","total":84.5,"items":[{"sku":"pro-seat","qty":2}]}'`,
  har: `{
  "log": {
    "entries": [
      {
        "request": {
          "method": "POST",
          "url": "https://api.example.com/v1/webhooks/github",
          "postData": {
            "text": "{\\"action\\":\\"opened\\",\\"number\\":412,\\"draft\\":false,\\"author\\":\\"doruk\\"}"
          }
        },
        "response": {
          "content": {
            "text": "{\\"ok\\":true,\\"delivery_id\\":\\"dlv_9831\\",\\"latency_ms\\":42}"
          }
        }
      }
    ]
  }
}`,
};

type OutputFormat = "zod" | "ts" | "ast";

export function ZodGeneratorClient() {
  const [inputFormat, setInputFormat] = useState<SampleInputFormat>("json");
  const [rawInput, setRawInput] = useState<string>(SAMPLE_PRESETS.json);
  const [schemaName, setSchemaName] = useState<string>("WebhookPayload");
  const [applyRedaction, setApplyRedaction] = useState<boolean>(true);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("zod");
  const [selectedHarId, setSelectedHarId] = useState<string | null>(null);

  const result = useMemo(() => {
    try {
      const parsed = parseSampleInput(rawInput, inputFormat);
      const selectedHar =
        parsed.harCandidates?.find((c) => c.id === selectedHarId) ??
        parsed.harCandidates?.[0];
      const activePayload = selectedHar ? selectedHar.payload : parsed.payload;

      const redacted = applyRedaction
        ? redactPayload(activePayload)
        : { value: activePayload, stats: { redactedCount: 0, rulesTriggered: [] } };

      const ast = inferSchema(redacted.value);
      const name = schemaName.trim() || parsed.suggestedName || "Payload";

      return {
        ok: true as const,
        parsed,
        activeHarId: selectedHar?.id ?? null,
        redacted,
        zodCode: generateZodSchema(ast, name),
        tsCode: generateTypeScriptInterface(ast, name),
        astCode: JSON.stringify(ast, null, 2),
      };
    } catch (error) {
      return {
        ok: false as const,
        error: error instanceof Error ? error.message : "Failed to parse input.",
      };
    }
  }, [rawInput, inputFormat, selectedHarId, applyRedaction, schemaName]);

  const activeOutput = result.ok
    ? outputFormat === "zod"
      ? result.zodCode
      : outputFormat === "ts"
        ? result.tsCode
        : result.astCode
    : "";

  function handleFormatChange(next: SampleInputFormat) {
    setInputFormat(next);
    setSelectedHarId(null);
    if (
      rawInput === SAMPLE_PRESETS.json ||
      rawInput === SAMPLE_PRESETS.curl ||
      rawInput === SAMPLE_PRESETS.har
    ) {
      setRawInput(SAMPLE_PRESETS[next]);
    }
  }

  function handleHarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setInputFormat("har");
        setSelectedHarId(null);
        setRawInput(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function handleDownload() {
    if (!result.ok) return;
    const ext = outputFormat === "ast" ? "json" : "ts";
    const fileName = `${(schemaName.trim() || "payload")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.${ext}`;
    const blob = new Blob([activeOutput], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <GlassCard className="flex flex-col gap-3 rounded-2xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <GlassTabs
            aria-label="Input format"
            size="sm"
            value={inputFormat}
            onValueChange={handleFormatChange}
            options={[
              { value: "json", label: "Raw JSON" },
              { value: "curl", label: "cURL" },
              { value: "har", label: "HAR archive" },
            ]}
          />

          <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs text-text-secondary hover:border-border-strong hover:text-foreground cursor-pointer transition-colors duration-150">
            <Upload className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} />
            <span>Upload .har / .json</span>
            <input
              type="file"
              accept=".json,.har,application/json"
              onChange={handleHarUpload}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-text-secondary">
            <span>Name</span>
            <input
              type="text"
              value={schemaName}
              onChange={(e) => setSchemaName(e.target.value)}
              placeholder="WebhookPayload"
              className="h-8 w-40 rounded-lg border border-border bg-surface px-2.5 font-mono text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => setApplyRedaction((prev) => !prev)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer",
              applyRedaction
                ? "border-[var(--status-ok-border)] bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
                : "border-border bg-surface text-text-secondary hover:text-foreground"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Redaction {applyRedaction ? "on" : "off"}</span>
          </button>
        </div>
      </GlassCard>

      {/* Workbench */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="flex flex-col overflow-hidden rounded-2xl border border-border">
          <div className="flex items-center justify-between border-b border-border bg-code-header px-4 py-2.5 text-xs">
            <span className="font-medium text-text-secondary">
              {inputFormat === "json"
                ? "JSON payload"
                : inputFormat === "curl"
                  ? "cURL command (-d / --data-raw)"
                  : "HAR archive JSON"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted">
              <Lock className="h-3 w-3" strokeWidth={1.5} />
              Local browser only
            </span>
          </div>

          {result.ok && result.parsed.harCandidates && result.parsed.harCandidates.length > 0 && (
            <div className="border-b border-border bg-surface px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <span className="shrink-0">Entry</span>
                <GlassSelect
                  label="HAR entry"
                  hideLabel
                  size="sm"
                  value={result.activeHarId ?? ""}
                  onValueChange={(next) => {
                    if (next) setSelectedHarId(next);
                  }}
                  options={result.parsed.harCandidates.map((candidate) => ({
                    value: candidate.id,
                    label: candidate.label,
                  }))}
                  className="min-w-0 flex-1"
                />
              </div>
            </div>
          )}

          <textarea
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            rows={18}
            className="code-scroll w-full flex-1 resize-none bg-code-bg p-4 font-mono text-xs leading-6 text-code-fg placeholder:text-muted focus:outline-none"
            placeholder="Paste JSON, cURL, or HAR content"
          />
        </GlassCard>

        <GlassCard className="flex flex-col overflow-hidden rounded-2xl border border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-code-header px-3 py-2">
            <GlassTabs
              aria-label="Output format"
              size="sm"
              value={outputFormat}
              onValueChange={setOutputFormat}
              options={[
                { value: "zod", label: "Zod schema" },
                { value: "ts", label: "TypeScript" },
                { value: "ast", label: "Canonical AST" },
              ]}
            />

            {result.ok && (
              <div className="flex items-center gap-2">
                {applyRedaction && result.redacted.stats.redactedCount > 0 && (
                  <span className="hidden font-mono text-[11px] text-[var(--status-ok)] tabular-nums sm:inline">
                    {result.redacted.stats.redactedCount} redacted
                  </span>
                )}
                <Button variant="secondary" size="xs" onClick={handleDownload}>
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Save
                </Button>
                <CopyButton text={activeOutput} />
              </div>
            )}
          </div>

          {result.ok ? (
            <pre className="code-scroll min-h-[380px] flex-1 overflow-auto bg-code-bg p-4 font-mono text-xs leading-6 text-code-fg">
              <code>{activeOutput}</code>
            </pre>
          ) : (
            <div className="flex min-h-[380px] flex-1 items-start gap-2.5 bg-code-bg p-6 text-sm text-[var(--status-break)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{result.error}</span>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Funnel bar */}
      <GlassCard className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-foreground">
            Monitor this contract for breaking drift in production
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            PayloadPulse fingerprints live payloads continuously and sends deduplicated Slack or Discord alerts with updated Zod patches.
          </p>
        </div>
        <GlassButton
          size="sm"
          material="tinted"
          asChild
          icon={<ArrowRightIcon size={14} />}
          className="shrink-0 rounded-full bg-accent text-accent-foreground font-medium hover:bg-accent-hover"
        >
          <Link href="/docs#ingest">Read ingest docs</Link>
        </GlassButton>
      </GlassCard>
    </div>
  );
}
