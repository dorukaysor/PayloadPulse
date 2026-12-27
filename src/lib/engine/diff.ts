import {
  canonicalizeSchema,
  formatSchemaType,
  serializeCanonical,
} from "./inferencer";
import type { DriftDiffResult, SchemaDiffItem, SchemaNode } from "./types";

function matchesMutedPath(path: string, mutedPaths: string[]): boolean {
  for (const pattern of mutedPaths) {
    const trimmed = pattern.trim();
    if (!trimmed) continue;
    if (trimmed === path) return true;
    if (trimmed.endsWith(".*")) {
      const prefix = trimmed.slice(0, -1); // keeps trailing dot
      if (path.startsWith(prefix)) return true;
    }
  }
  return false;
}

function includesNull(node: SchemaNode): boolean {
  if (node.kind === "null") return true;
  if (node.kind === "union") return node.members.some((m) => m.kind === "null");
  return false;
}

function formatPropertyPath(basePath: string, key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)
    ? `${basePath}.${key}`
    : `${basePath}["${key}"]`;
}

/**
 * Compares a baseline contract AST against an incoming AST and classifies each mutation
 * as `breaking` or `non_breaking`, applying optional path muting rules.
 */
export function diffSchemas(
  rawBaseline: SchemaNode,
  rawIncoming: SchemaNode,
  mutedPaths: string[] = []
): DriftDiffResult {
  const baseline = canonicalizeSchema(rawBaseline);
  const incoming = canonicalizeSchema(rawIncoming);
  const rawItems: SchemaDiffItem[] = [];

  function compare(path: string, prev: SchemaNode, next: SchemaNode): void {
    if (serializeCanonical(prev) === serializeCanonical(next)) {
      return;
    }

    // Empty baseline array refined into concrete element type is non-breaking
    if (prev.kind === "unknown" && next.kind !== "unknown") {
      rawItems.push({
        path,
        kind: "type_changed",
        severity: "non_breaking",
        before: formatSchemaType(prev),
        after: formatSchemaType(next),
      });
      return;
    }

    // Object vs object
    if (prev.kind === "object" && next.kind === "object") {
      const allKeys = Array.from(
        new Set([...Object.keys(prev.properties), ...Object.keys(next.properties)])
      ).sort();

      for (const key of allKeys) {
        const childPath = formatPropertyPath(path, key);
        const left = prev.properties[key];
        const right = next.properties[key];

        if (left && !right) {
          rawItems.push({
            path: childPath,
            kind: "removed_key",
            severity: "breaking",
            before: formatSchemaType(left),
          });
        } else if (!left && right) {
          rawItems.push({
            path: childPath,
            kind: "added_key",
            severity: "non_breaking",
            after: formatSchemaType(right),
          });
        } else if (left && right) {
          compare(childPath, left, right);
        }
      }
      return;
    }

    // Array vs array
    if (prev.kind === "array" && next.kind === "array") {
      const beforeEl = prev.element;
      const afterEl = next.element;
      if (serializeCanonical(beforeEl) !== serializeCanonical(afterEl)) {
        const childPath = `${path}[]`;
        if (beforeEl.kind === "object" && afterEl.kind === "object") {
          compare(childPath, beforeEl, afterEl);
        } else if (beforeEl.kind === "unknown" && afterEl.kind !== "unknown") {
          rawItems.push({
            path: childPath,
            kind: "array_element_changed",
            severity: "non_breaking",
            before: formatSchemaType(beforeEl),
            after: formatSchemaType(afterEl),
          });
        } else if (afterEl.kind === "unknown" && beforeEl.kind !== "unknown") {
          // Receiving an empty array when baseline had typed items shouldn't break contract unless consumer enforces min(1)
          rawItems.push({
            path: childPath,
            kind: "array_element_changed",
            severity: "non_breaking",
            before: formatSchemaType(beforeEl),
            after: formatSchemaType(afterEl),
          });
        } else {
          const prevNull = includesNull(beforeEl);
          const nextNull = includesNull(afterEl);
          rawItems.push({
            path: childPath,
            kind: prevNull !== nextNull ? "nullability_changed" : "array_element_changed",
            severity: "breaking",
            before: formatSchemaType(beforeEl),
            after: formatSchemaType(afterEl),
          });
        }
      }
      return;
    }

    // Union handling
    if (prev.kind === "union" || next.kind === "union") {
      const prevMembers = prev.kind === "union" ? prev.members : [prev];
      const nextMembers = next.kind === "union" ? next.members : [next];

      const prevSet = new Map(prevMembers.map((m) => [serializeCanonical(m), m]));
      const nextSet = new Map(nextMembers.map((m) => [serializeCanonical(m), m]));

      const removed = Array.from(prevSet.entries()).filter(([k]) => !nextSet.has(k));
      const added = Array.from(nextSet.entries()).filter(([k]) => !prevSet.has(k));

      const prevHasNull = includesNull(prev);
      const nextHasNull = includesNull(next);

      if (prevHasNull !== nextHasNull) {
        rawItems.push({
          path,
          kind: "nullability_changed",
          severity: "breaking",
          before: formatSchemaType(prev),
          after: formatSchemaType(next),
        });
        return;
      }

      if (removed.length > 0) {
        rawItems.push({
          path,
          kind: "union_narrowed",
          severity: "breaking",
          before: formatSchemaType(prev),
          after: formatSchemaType(next),
        });
        return;
      }

      if (added.length > 0) {
        rawItems.push({
          path,
          kind: "union_widened",
          severity: "breaking",
          before: formatSchemaType(prev),
          after: formatSchemaType(next),
        });
        return;
      }
    }

    // Nullability flip between primitive / object / array and null
    if (includesNull(prev) !== includesNull(next)) {
      rawItems.push({
        path,
        kind: "nullability_changed",
        severity: "breaking",
        before: formatSchemaType(prev),
        after: formatSchemaType(next),
      });
      return;
    }

    // Fundamental type flip
    rawItems.push({
      path,
      kind: "type_changed",
      severity: "breaking",
      before: formatSchemaType(prev),
      after: formatSchemaType(next),
    });
  }

  compare("$", baseline, incoming);

  let breakingCount = 0;
  let nonBreakingCount = 0;
  let mutedCount = 0;

  const items = rawItems.map((item) => {
    const muted = mutedPaths.length > 0 && matchesMutedPath(item.path, mutedPaths);
    if (muted) {
      mutedCount += 1;
      return { ...item, muted: true };
    }
    if (item.severity === "breaking") {
      breakingCount += 1;
    } else {
      nonBreakingCount += 1;
    }
    return item;
  });

  const overallSeverity =
    breakingCount > 0 ? "breaking" : nonBreakingCount > 0 ? "non_breaking" : null;

  return {
    items,
    overallSeverity,
    breakingCount,
    nonBreakingCount,
    mutedCount,
  };
}
