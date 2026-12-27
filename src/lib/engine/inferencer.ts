import type { SchemaNode } from "./types";

export interface InferOptions {
  maxDepth?: number;
}

const DEFAULT_MAX_DEPTH = 32;

function mergeObjects(
  a: { kind: "object"; properties: Record<string, SchemaNode> },
  b: { kind: "object"; properties: Record<string, SchemaNode> }
): SchemaNode {
  const keys = new Set([...Object.keys(a.properties), ...Object.keys(b.properties)]);
  const merged: Record<string, SchemaNode> = {};
  for (const key of Array.from(keys).sort()) {
    const left = a.properties[key];
    const right = b.properties[key];
    if (left && right) {
      merged[key] = mergeSchemaNodes(left, right);
    } else if (left) {
      merged[key] = left;
    } else if (right) {
      merged[key] = right;
    }
  }
  return { kind: "object", properties: merged };
}

function flattenUnionMembers(node: SchemaNode): SchemaNode[] {
  if (node.kind === "union") {
    return node.members.flatMap(flattenUnionMembers);
  }
  return [node];
}

export function serializeCanonical(node: SchemaNode): string {
  return JSON.stringify(canonicalizeSchema(node));
}

export function mergeSchemaNodes(a: SchemaNode, b: SchemaNode): SchemaNode {
  const canonA = canonicalizeSchema(a);
  const canonB = canonicalizeSchema(b);

  if (serializeCanonical(canonA) === serializeCanonical(canonB)) {
    return canonA;
  }

  if (canonA.kind === "unknown") return canonB;
  if (canonB.kind === "unknown") return canonA;

  if (canonA.kind === "array" && canonB.kind === "array") {
    return {
      kind: "array",
      element: mergeSchemaNodes(canonA.element, canonB.element),
    };
  }

  if (canonA.kind === "object" && canonB.kind === "object") {
    return mergeObjects(canonA, canonB);
  }

  const rawMembers = [...flattenUnionMembers(canonA), ...flattenUnionMembers(canonB)];
  return canonicalizeUnion(rawMembers);
}

function canonicalizeUnion(members: SchemaNode[]): SchemaNode {
  // Collapse multiple objects into a single merged object branch and arrays into a merged array branch
  let mergedObject: Extract<SchemaNode, { kind: "object" }> | null = null;
  let mergedArray: Extract<SchemaNode, { kind: "array" }> | null = null;
  const others = new Map<string, SchemaNode>();

  for (const raw of members.flatMap(flattenUnionMembers)) {
    const node = canonicalizeSchema(raw);
    if (node.kind === "object") {
      mergedObject = mergedObject
        ? (mergeObjects(mergedObject, node) as Extract<SchemaNode, { kind: "object" }>)
        : node;
    } else if (node.kind === "array") {
      mergedArray = mergedArray
        ? { kind: "array", element: mergeSchemaNodes(mergedArray.element, node.element) }
        : node;
    } else {
      others.set(JSON.stringify(node), node);
    }
  }

  const deduped: SchemaNode[] = Array.from(others.values());
  if (mergedArray) deduped.push(mergedArray);
  if (mergedObject) deduped.push(mergedObject);

  deduped.sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));

  if (deduped.length === 0) return { kind: "unknown" };
  if (deduped.length === 1) return deduped[0];
  return { kind: "union", members: deduped };
}

/**
 * Recursively sorts object keys and normalizes/deduplicates union members so
 * structurally identical schemas always serialize identically.
 */
export function canonicalizeSchema(node: SchemaNode): SchemaNode {
  switch (node.kind) {
    case "string":
    case "number":
    case "boolean":
    case "null":
    case "unknown":
      return { kind: node.kind };
    case "array":
      return { kind: "array", element: canonicalizeSchema(node.element) };
    case "object": {
      const sortedProps: Record<string, SchemaNode> = {};
      for (const key of Object.keys(node.properties).sort()) {
        sortedProps[key] = canonicalizeSchema(node.properties[key]);
      }
      return { kind: "object", properties: sortedProps };
    }
    case "union":
      return canonicalizeUnion(node.members);
  }
}

/**
 * Infers a canonical structural SchemaNode AST from any JSON-compatible value.
 */
export function inferSchema(value: unknown, options: InferOptions = {}): SchemaNode {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;

  function visit(current: unknown, depth: number): SchemaNode {
    if (depth > maxDepth) {
      return { kind: "unknown" };
    }
    if (current === null || current === undefined) {
      return { kind: "null" };
    }
    if (typeof current === "string") {
      return { kind: "string" };
    }
    if (typeof current === "number") {
      return { kind: "number" };
    }
    if (typeof current === "boolean") {
      return { kind: "boolean" };
    }
    if (Array.isArray(current)) {
      if (current.length === 0) {
        return { kind: "array", element: { kind: "unknown" } };
      }
      let elementNode = visit(current[0], depth + 1);
      for (let i = 1; i < current.length; i++) {
        elementNode = mergeSchemaNodes(elementNode, visit(current[i], depth + 1));
      }
      return { kind: "array", element: elementNode };
    }
    if (typeof current === "object") {
      const properties: Record<string, SchemaNode> = {};
      for (const key of Object.keys(current as Record<string, unknown>).sort()) {
        properties[key] = visit((current as Record<string, unknown>)[key], depth + 1);
      }
      return { kind: "object", properties };
    }
    return { kind: "unknown" };
  }

  return canonicalizeSchema(visit(value, 0));
}

export function formatSchemaType(node: SchemaNode): string {
  switch (node.kind) {
    case "string":
    case "number":
    case "boolean":
    case "null":
    case "unknown":
      return node.kind;
    case "array":
      return `array<${formatSchemaType(node.element)}>`;
    case "object": {
      const keys = Object.keys(node.properties);
      if (keys.length === 0) return "{}";
      return `{ ${keys.slice(0, 4).join(", ")}${keys.length > 4 ? ", ..." : ""} }`;
    }
    case "union":
      return node.members.map(formatSchemaType).join(" | ");
  }
}
