import { createHash } from "node:crypto";
import { serializeCanonical } from "./inferencer";
import type { SchemaNode } from "./types";

/**
 * Computes a deterministic SHA-256 hex fingerprint for a canonicalized SchemaNode AST.
 */
export function hashSchema(node: SchemaNode): string {
  return createHash("sha256").update(serializeCanonical(node), "utf8").digest("hex");
}
