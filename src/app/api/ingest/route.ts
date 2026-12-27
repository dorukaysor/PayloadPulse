import { after, NextResponse } from "next/server";
import { dispatchDriftAlerts } from "@/lib/alerts/dispatch";
import { isWithinEventQuota, PLANS } from "@/lib/billing/plans";
import { getRepository, getRepositoryMode } from "@/lib/db/repository";
import {
  diffSchemas,
  generateSchemaDiffText,
  generateTypeScriptInterface,
  generateZodSchema,
  inferSchema,
  redactPayload,
} from "@/lib/engine";
import { hashSchema } from "@/lib/engine/hash.server";
import { SITE_URL } from "@/lib/site";
import {
  MAX_INGEST_BODY_BYTES,
  PayloadTooLargeError,
  readBoundedTextBody,
} from "@/lib/http/read-body";
import { checkIngestRateLimit } from "@/lib/redis/client";
import {
  extractBearerToken,
  hashApiKey,
  isValidApiKeyFormat,
} from "@/lib/security/api-keys";

const STREAM_NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function resolveStreamAndPayload(
  request: Request,
  parsedBody: unknown
): { streamName: string; payload: unknown } | { error: string } {
  const url = new URL(request.url);
  const headerOrQueryStream = (
    request.headers.get("x-payloadpulse-stream") ??
    url.searchParams.get("stream") ??
    ""
  ).trim();

  if (headerOrQueryStream) {
    if (!STREAM_NAME_REGEX.test(headerOrQueryStream)) {
      return {
        error:
          "Invalid stream name. Use 1-128 chars matching [A-Za-z0-9._:/-].",
      };
    }
    return { streamName: headerOrQueryStream, payload: parsedBody };
  }

  // Envelope fallback: { stream: "...", payload: ... }
  if (
    typeof parsedBody === "object" &&
    parsedBody !== null &&
    !Array.isArray(parsedBody) &&
    "stream" in parsedBody &&
    "payload" in parsedBody &&
    typeof (parsedBody as { stream?: unknown }).stream === "string"
  ) {
    const envelopeStream = (parsedBody as { stream: string }).stream.trim();
    if (!STREAM_NAME_REGEX.test(envelopeStream)) {
      return {
        error:
          "Invalid envelope `stream` field. Use 1-128 chars matching [A-Za-z0-9._:/-].",
      };
    }
    return {
      streamName: envelopeStream,
      payload: (parsedBody as { payload: unknown }).payload,
    };
  }

  return {
    error:
      "Missing stream identifier. Provide X-PayloadPulse-Stream header, ?stream=<name> query param, or send a { stream, payload } JSON envelope.",
  };
}

export async function POST(request: Request) {
  // 1. Bearer API key auth
  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token || !isValidApiKeyFormat(token)) {
    return NextResponse.json(
      { error: "Missing or malformed Bearer API key (expected pp_live_...)." },
      { status: 401 }
    );
  }

  const repo = getRepository();
  const match = await repo.findProjectByApiKeyHash(hashApiKey(token));
  if (!match) {
    return NextResponse.json({ error: "Invalid API key." }, { status: 401 });
  }

  const { project, organization } = match;
  const plan = PLANS[organization.plan];

  // 2. Rate limiting (Upstash Redis sliding window or local dev fallback)
  const rateLimit = await checkIngestRateLimit(project.id, plan.rateLimitPerMinute);
  if (!rateLimit.allowed) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((rateLimit.resetAtMs - Date.now()) / 1000)
    );
    return NextResponse.json(
      { error: "Rate limit exceeded for this project." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSeconds),
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  // 3. Monthly event quota check
  if (!isWithinEventQuota(organization.plan, organization.periodEventCount)) {
    return NextResponse.json(
      {
        error: `Monthly event quota (${plan.monthlyEvents}) reached for the ${plan.name} plan.`,
      },
      { status: 429 }
    );
  }

  // 4. Bounded body read (strict 128KB cap)
  let rawBody: string;
  try {
    rawBody = await readBoundedTextBody(request, MAX_INGEST_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (!rawBody.trim()) {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Request body is not valid JSON." },
      { status: 400 }
    );
  }

  // 5. Resolve stream name + payload (supports raw body + header/query OR envelope)
  const resolved = resolveStreamAndPayload(request, parsedBody);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: 400 });
  }

  const { streamName, payload } = resolved;

  // 6. Redact PII/secrets -> Infer canonical AST -> Compute SHA-256 fingerprint
  const redacted = redactPayload(payload);
  const incomingAst = inferSchema(redacted.value);
  const incomingHash = hashSchema(incomingAst);

  // 7. Compare against stream baseline
  const existingStream = await repo.findStream(project.id, streamName);
  if (!existingStream) {
    const created = await repo.createStreamBaseline({
      projectId: project.id,
      name: streamName,
      schema: incomingAst,
      hash: incomingHash,
    });

    return NextResponse.json(
      {
        status: "baseline_created",
        stream: created.name,
        streamId: created.id,
        hash: created.baselineHash,
        redactedFields: redacted.stats.redactedCount,
        storageMode: getRepositoryMode(),
      },
      { status: 202 }
    );
  }

  await repo.incrementStreamCounters(existingStream.id, organization.id);

  if (existingStream.baselineHash === incomingHash) {
    return NextResponse.json(
      {
        status: "ok",
        stream: existingStream.name,
        streamId: existingStream.id,
        hash: incomingHash,
        redactedFields: redacted.stats.redactedCount,
      },
      { status: 202 }
    );
  }

  // 8. Hash mismatch — run AST diff engine honoring muted field paths
  const diffResult = diffSchemas(
    existingStream.baselineSchemaJson,
    incomingAst,
    existingStream.mutedPathsJson
  );

  if (!diffResult.overallSeverity) {
    return NextResponse.json(
      {
        status: "muted_drift",
        stream: existingStream.name,
        streamId: existingStream.id,
        hash: incomingHash,
        mutedChanges: diffResult.mutedCount,
      },
      { status: 202 }
    );
  }

  const zodPatch = generateZodSchema(incomingAst, streamName);
  const tsPatch = generateTypeScriptInterface(incomingAst, streamName);
  const diffText = generateSchemaDiffText(
    existingStream.baselineSchemaJson,
    incomingAst,
    streamName
  );

  const { event, isNew } = await repo.recordDriftEvent({
    streamId: existingStream.id,
    previousHash: existingStream.baselineHash,
    detectedHash: incomingHash,
    severity: diffResult.overallSeverity,
    diffJson: diffResult.items,
    detectedSchemaJson: incomingAst,
    redactedSampleJson: redacted.value,
    zodPatch,
    tsPatch,
  });

  // 9. Non-blocking post-response alert dispatch via Next.js after()
  const appUrl = SITE_URL;
  after(async () => {
    await dispatchDriftAlerts({
      projectId: project.id,
      detectedHash: incomingHash,
      context: {
        projectName: project.name,
        projectSlug: project.slug,
        streamId: existingStream.id,
        streamName: existingStream.name,
        driftEventId: event.id,
        severity: diffResult.overallSeverity!,
        diffItems: diffResult.items,
        diffText,
        zodPatch,
        appUrl,
        detectedAtIso: event.lastSeenAt.toISOString(),
      },
    });
  });

  return NextResponse.json(
    {
      status: "drift_detected",
      isNew,
      stream: existingStream.name,
      streamId: existingStream.id,
      driftEventId: event.id,
      severity: event.severity,
      occurrenceCount: event.occurrenceCount,
      hash: incomingHash,
      redactedFields: redacted.stats.redactedCount,
    },
    { status: 202 }
  );
}
