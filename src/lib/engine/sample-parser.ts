export type SampleInputFormat = "json" | "curl" | "har";

export interface HarCandidate {
  id: string;
  label: string;
  kind: "request" | "response";
  url: string;
  method: string;
  payload: unknown;
}

export interface ParsedSampleResult {
  payload: unknown;
  sourceFormat: SampleInputFormat;
  suggestedName: string;
  harCandidates?: HarCandidate[];
}

function deriveNameFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const last = segments.at(-1) ?? "WebhookPayload";
    return last.replace(/[^A-Za-z0-9]+/g, "_") || "WebhookPayload";
  } catch {
    return "WebhookPayload";
  }
}

function unescapeBashSingle(value: string): string {
  return value.replace(/'\\''/g, "'");
}

function unescapeBashDouble(value: string): string {
  return value.replace(/\\(["\\$`])/g, "$1").replace(/\\n/g, "\n");
}

function extractCurlDataAndUrl(input: string): { body: string | null; url: string | null } {
  // Join shell line continuations (`\` in bash/zsh, backtick in PowerShell)
  const normalized = input.replace(/\\\r?\n/g, " ").replace(/`\r?\n/g, " ");

  const urlMatch = normalized.match(/https?:\/\/[^\s'"]+/);
  const url = urlMatch ? urlMatch[0] : null;

  const flagRegex = /(?:^|\s)(?:-d|--data|--data-raw|--data-binary)\s+/g;
  let match: RegExpExecArray | null;
  while ((match = flagRegex.exec(normalized)) !== null) {
    let idx = match.index + match[0].length;
    if (idx >= normalized.length) continue;

    // Handle ANSI-C quoting $'...'
    if (normalized[idx] === "$" && normalized[idx + 1] === "'") {
      idx += 2;
      let buf = "";
      while (idx < normalized.length) {
        if (normalized[idx] === "\\" && normalized[idx + 1] === "'") {
          buf += "'";
          idx += 2;
          continue;
        }
        if (normalized[idx] === "'") break;
        buf += normalized[idx];
        idx += 1;
      }
      return { body: buf, url };
    }

    const quote = normalized[idx];
    if (quote === "'" || quote === '"') {
      idx += 1;
      let buf = "";
      while (idx < normalized.length) {
        if (quote === "'") {
          if (normalized.slice(idx, idx + 4) === "'\\''") {
            buf += "'\\''";
            idx += 4;
            continue;
          }
          if (normalized[idx] === "'") break;
          buf += normalized[idx];
          idx += 1;
        } else {
          if (normalized[idx] === "\\" && idx + 1 < normalized.length) {
            buf += normalized[idx] + normalized[idx + 1];
            idx += 2;
            continue;
          }
          if (normalized[idx] === '"') break;
          buf += normalized[idx];
          idx += 1;
        }
      }
      const unescaped = quote === "'" ? unescapeBashSingle(buf) : unescapeBashDouble(buf);
      return { body: unescaped, url };
    }

    // Unquoted payload token until whitespace
    const end = normalized.indexOf(" ", idx);
    return {
      body: end === -1 ? normalized.slice(idx) : normalized.slice(idx, end),
      url,
    };
  }

  return { body: null, url };
}

function parseHarCandidates(harObject: Record<string, unknown>): HarCandidate[] {
  const log = harObject.log as { entries?: unknown[] } | undefined;
  const entries = Array.isArray(log?.entries) ? log.entries : [];
  const candidates: HarCandidate[] = [];

  entries.forEach((rawEntry, index) => {
    const entry = rawEntry as {
      request?: {
        method?: string;
        url?: string;
        postData?: { text?: string; mimeType?: string };
      };
      response?: {
        content?: { text?: string; mimeType?: string };
      };
    };

    const method = entry.request?.method ?? "GET";
    const url = entry.request?.url ?? "";
    const shortUrl = url.length > 64 ? `${url.slice(0, 61)}...` : url;

    const reqText = entry.request?.postData?.text;
    if (reqText) {
      try {
        const parsed = JSON.parse(reqText);
        candidates.push({
          id: `${index}-req`,
          label: `${method} (req) ${shortUrl}`,
          kind: "request",
          url,
          method,
          payload: parsed,
        });
      } catch {
        // Skip non-JSON request bodies
      }
    }

    const resText = entry.response?.content?.text;
    if (resText) {
      try {
        const parsed = JSON.parse(resText);
        candidates.push({
          id: `${index}-res`,
          label: `${method} (res) ${shortUrl}`,
          kind: "response",
          url,
          method,
          payload: parsed,
        });
      } catch {
        // Skip non-JSON response bodies
      }
    }
  });

  return candidates;
}

/**
 * Parses raw JSON, a cURL command containing `-d/--data/--data-raw`, or a HAR archive
 * into a structured JSON payload ready for schema inference.
 */
export function parseSampleInput(
  rawInput: string,
  hint: SampleInputFormat | "auto" = "auto"
): ParsedSampleResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Paste a JSON payload, cURL command, or HAR file to generate a schema.");
  }

  const effectiveFormat: SampleInputFormat =
    hint !== "auto"
      ? hint
      : /^curl\s+/i.test(trimmed)
        ? "curl"
        : "json";

  if (effectiveFormat === "curl") {
    const { body, url } = extractCurlDataAndUrl(trimmed);
    if (!body) {
      throw new Error(
        "Could not find a JSON body in that cURL command. Include -d, --data, or --data-raw."
      );
    }
    try {
      const parsed = JSON.parse(body);
      const suggestedName =
        typeof parsed === "object" &&
        parsed !== null &&
        typeof (parsed as { type?: unknown }).type === "string"
          ? (parsed as { type: string }).type
          : url
            ? deriveNameFromUrl(url)
            : "WebhookPayload";
      return {
        payload: parsed,
        sourceFormat: "curl",
        suggestedName,
      };
    } catch {
      throw new Error("The cURL request body is not valid JSON.");
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch {
    throw new Error(
      effectiveFormat === "har"
        ? "HAR input must be valid JSON."
        : "Invalid JSON. Check for trailing commas or missing quotes."
    );
  }

  const isHarShape =
    typeof parsedJson === "object" &&
    parsedJson !== null &&
    "log" in parsedJson &&
    typeof (parsedJson as { log?: unknown }).log === "object" &&
    Array.isArray((parsedJson as { log?: { entries?: unknown[] } }).log?.entries);

  if (effectiveFormat === "har" || isHarShape) {
    if (!isHarShape) {
      throw new Error("Expected a HAR archive with a top-level log.entries array.");
    }
    const candidates = parseHarCandidates(parsedJson as Record<string, unknown>);
    if (candidates.length === 0) {
      throw new Error("No JSON request or response bodies were found in this HAR archive.");
    }
    return {
      payload: candidates[0].payload,
      sourceFormat: "har",
      suggestedName: deriveNameFromUrl(candidates[0].url),
      harCandidates: candidates,
    };
  }

  const suggestedName =
    typeof parsedJson === "object" &&
    parsedJson !== null &&
    typeof (parsedJson as { type?: unknown }).type === "string"
      ? (parsedJson as { type: string }).type
      : "Payload";

  return {
    payload: parsedJson,
    sourceFormat: "json",
    suggestedName,
  };
}
