export interface RedactionRuleDoc {
  id: string;
  label: string;
  description: string;
  replacement: string;
  preservesType: boolean;
}

export const REDACTION_RULES: RedactionRuleDoc[] = [
  {
    id: "sensitive_keys",
    label: "Sensitive field names",
    description:
      "Keys matching authorization, cookie, token, secret, password, api_key, private_key, credit_card, cvv, ssn, or signature.",
    replacement: "[REDACTED:sensitive_key]",
    preservesType: true,
  },
  {
    id: "bearer_jwt",
    label: "Bearer tokens & JWTs",
    description:
      "Authorization Bearer headers and three-segment eyJ... JSON Web Tokens.",
    replacement: "[REDACTED:bearer] / [REDACTED:jwt]",
    preservesType: true,
  },
  {
    id: "provider_secrets",
    label: "API keys & webhook secrets",
    description:
      "Stripe (sk_live_, whsec_, pk_live_, rk_live_), GitHub (ghp_, github_pat_), AWS (AKIA...), Slack (xox...), and OpenAI/Anthropic-style sk- keys.",
    replacement: "[REDACTED:secret]",
    preservesType: true,
  },
  {
    id: "email",
    label: "Email addresses",
    description: "Standard RFC-like email values inside any string field.",
    replacement: "[REDACTED:email]",
    preservesType: true,
  },
  {
    id: "payment_card",
    label: "Payment card numbers",
    description: "13–19 digit sequences that pass the Luhn checksum.",
    replacement: "[REDACTED:card]",
    preservesType: true,
  },
  {
    id: "phone",
    label: "Phone numbers",
    description:
      "International E.164 and grouped phone numbers, excluding ISO-8601 timestamps and UUIDs.",
    replacement: "[REDACTED:phone]",
    preservesType: true,
  },
  {
    id: "high_entropy",
    label: "High-entropy strings",
    description:
      "Unrecognized strings >= 28 chars with Shannon entropy >= 4.3 (excluding UUIDs, ISO timestamps, and plain URLs without tokens).",
    replacement: "[REDACTED:high_entropy]",
    preservesType: true,
  },
];

export interface RedactionOptions {
  maxDepth?: number;
  maxObjectKeys?: number;
  maxArrayLength?: number;
  maxStringLength?: number;
}

export interface RedactionStats {
  redactedCount: number;
  rulesTriggered: string[];
}

export interface RedactionResult {
  value: unknown;
  stats: RedactionStats;
}

const DEFAULT_MAX_DEPTH = 32;
const DEFAULT_MAX_OBJECT_KEYS = 200;
const DEFAULT_MAX_ARRAY_LENGTH = 50;
const DEFAULT_MAX_STRING_LENGTH = 256;

const SENSITIVE_KEY_PATTERNS = new Set([
  "authorization",
  "proxyauthorization",
  "cookie",
  "setcookie",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "authtoken",
  "bearertoken",
  "sessiontoken",
  "csrftoken",
  "secret",
  "clientsecret",
  "webhooksecret",
  "signingsecret",
  "apikey",
  "xapikey",
  "password",
  "passwd",
  "pwd",
  "passphrase",
  "privatekey",
  "creditcard",
  "cardnumber",
  "pan",
  "cvv",
  "cvc",
  "ssn",
  "socialsecurity",
  "signature",
  "stripesignature",
]);

const BEARER_REGEX = /^Bearer\s+[A-Za-z0-9._~+/=-]+$/i;
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/;
const PROVIDER_SECRET_REGEX =
  /\b(?:(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,})\b/;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const CARD_CANDIDATE_REGEX = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/;
const PHONE_REGEX = /^(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (SENSITIVE_KEY_PATTERNS.has(normalized)) return true;
  if (
    normalized.endsWith("secret") ||
    normalized.endsWith("apikey") ||
    normalized.endsWith("password") ||
    normalized.endsWith("privatekey") ||
    normalized.endsWith("accesstoken") ||
    normalized.endsWith("refreshtoken")
  ) {
    return true;
  }
  return false;
}

export function passesLuhn(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19 || !/^\d+$/.test(digits)) {
    return false;
  }
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function shannonEntropy(input: string): number {
  if (input.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const ch of input) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / input.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function isSafePlainUrl(value: string): boolean {
  if (!value.startsWith("http://") && !value.startsWith("https://")) {
    return false;
  }
  try {
    const url = new URL(value);
    return !url.search && !url.username && !url.password;
  } catch {
    return false;
  }
}

function sanitizeString(
  raw: string,
  maxStringLength: number,
  record: (rule: string) => void
): string {
  const trimmed = raw.trim();

  if (BEARER_REGEX.test(trimmed)) {
    record("bearer_jwt");
    return "[REDACTED:bearer]";
  }

  if (JWT_REGEX.test(trimmed)) {
    record("bearer_jwt");
    return "[REDACTED:jwt]";
  }

  if (PROVIDER_SECRET_REGEX.test(trimmed)) {
    record("provider_secrets");
    return "[REDACTED:secret]";
  }

  const cardMatch = trimmed.match(CARD_CANDIDATE_REGEX);
  if (cardMatch) {
    const digits = cardMatch[0].replace(/[ -]/g, "");
    if (passesLuhn(digits)) {
      record("payment_card");
      return "[REDACTED:card]";
    }
  }

  if (EMAIL_REGEX.test(trimmed)) {
    record("email");
    return "[REDACTED:email]";
  }

  if (!UUID_REGEX.test(trimmed) && !ISO_DATE_REGEX.test(trimmed) && PHONE_REGEX.test(trimmed)) {
    record("phone");
    return "[REDACTED:phone]";
  }

  if (
    trimmed.length >= 28 &&
    !trimmed.includes(" ") &&
    !UUID_REGEX.test(trimmed) &&
    !ISO_DATE_REGEX.test(trimmed) &&
    !isSafePlainUrl(trimmed) &&
    shannonEntropy(trimmed) >= 4.3
  ) {
    record("high_entropy");
    return "[REDACTED:high_entropy]";
  }

  if (raw.length > maxStringLength) {
    return `${raw.slice(0, maxStringLength)}...[TRUNCATED]`;
  }

  return raw;
}

/**
 * Recursively strips PII and secrets from a JSON payload while preserving JSON structural types.
 * Never mutates the input value.
 */
export function redactPayload(input: unknown, options: RedactionOptions = {}): RedactionResult {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxObjectKeys = options.maxObjectKeys ?? DEFAULT_MAX_OBJECT_KEYS;
  const maxArrayLength = options.maxArrayLength ?? DEFAULT_MAX_ARRAY_LENGTH;
  const maxStringLength = options.maxStringLength ?? DEFAULT_MAX_STRING_LENGTH;

  let redactedCount = 0;
  const triggered = new Set<string>();
  const record = (rule: string) => {
    redactedCount += 1;
    triggered.add(rule);
  };

  function visit(value: unknown, depth: number, keyHint?: string): unknown {
    if (value === null || value === undefined) {
      return null;
    }

    if (depth > maxDepth) {
      if (typeof value === "string") return "[TRUNCATED:depth]";
      if (typeof value === "number") return 0;
      if (typeof value === "boolean") return false;
      return null;
    }

    if (keyHint && isSensitiveKey(keyHint)) {
      if (typeof value === "string") {
        record("sensitive_keys");
        return "[REDACTED:sensitive_key]";
      }
      if (typeof value === "number") {
        record("sensitive_keys");
        return 0;
      }
      if (typeof value === "boolean") {
        record("sensitive_keys");
        return false;
      }
    }

    if (typeof value === "string") {
      return sanitizeString(value, maxStringLength, record);
    }

    if (typeof value === "number" || typeof value === "boolean") {
      return value;
    }

    if (Array.isArray(value)) {
      return value.slice(0, maxArrayLength).map((item) => visit(item, depth + 1));
    }

    if (typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>).slice(0, maxObjectKeys);
      const output: Record<string, unknown> = {};
      for (const [k, v] of entries) {
        output[k] = visit(v, depth + 1, k);
      }
      return output;
    }

    return null;
  }

  return {
    value: visit(input, 0),
    stats: {
      redactedCount,
      rulesTriggered: Array.from(triggered).sort(),
    },
  };
}
