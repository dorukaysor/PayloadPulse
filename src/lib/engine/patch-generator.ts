import { canonicalizeSchema } from "./inferencer";
import type { SchemaNode } from "./types";

const SAFE_IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function formatObjectKey(key: string): string {
  return SAFE_IDENT.test(key) ? key : JSON.stringify(key);
}

function toIdentifier(name: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join("");
  const base = cleaned || "Payload";
  return /^[0-9]/.test(base) ? `Schema${base}` : base;
}

function emitZod(node: SchemaNode, indentLevel: number): string {
  const indent = "  ".repeat(indentLevel);
  const childIndent = "  ".repeat(indentLevel + 1);

  switch (node.kind) {
    case "string":
      return "z.string()";
    case "number":
      return "z.number()";
    case "boolean":
      return "z.boolean()";
    case "null":
      return "z.null()";
    case "unknown":
      return "z.unknown()";
    case "array":
      return `z.array(${emitZod(node.element, indentLevel)})`;
    case "union": {
      const hasNull = node.members.some((m) => m.kind === "null");
      const nonNull = node.members.filter((m) => m.kind !== "null");
      if (hasNull && nonNull.length === 1) {
        return `${emitZod(nonNull[0], indentLevel)}.nullable()`;
      }
      const rendered = nonNull.map((m) => emitZod(m, indentLevel));
      const unionExpr =
        rendered.length === 1
          ? rendered[0]
          : `z.union([${rendered.join(", ")}])`;
      return hasNull ? `${unionExpr}.nullable()` : unionExpr;
    }
    case "object": {
      const keys = Object.keys(node.properties);
      if (keys.length === 0) return "z.object({})";
      const lines = keys.map(
        (key) =>
          `${childIndent}${formatObjectKey(key)}: ${emitZod(
            node.properties[key],
            indentLevel + 1
          )},`
      );
      return `z.object({\n${lines.join("\n")}\n${indent}})`;
    }
  }
}

function emitTs(node: SchemaNode, indentLevel: number): string {
  const indent = "  ".repeat(indentLevel);
  const childIndent = "  ".repeat(indentLevel + 1);

  switch (node.kind) {
    case "string":
    case "number":
    case "boolean":
    case "null":
    case "unknown":
      return node.kind;
    case "array": {
      const inner = emitTs(node.element, indentLevel);
      return node.element.kind === "union" ? `Array<${inner}>` : `${inner}[]`;
    }
    case "union":
      return node.members.map((m) => emitTs(m, indentLevel)).join(" | ");
    case "object": {
      const keys = Object.keys(node.properties);
      if (keys.length === 0) return "Record<string, never>";
      const lines = keys.map(
        (key) =>
          `${childIndent}${formatObjectKey(key)}: ${emitTs(
            node.properties[key],
            indentLevel + 1
          )};`
      );
      return `{\n${lines.join("\n")}\n${indent}}`;
    }
  }
}

/**
 * Generates a copy-pasteable Zod schema module from a SchemaNode AST.
 */
export function generateZodSchema(rawNode: SchemaNode, rootName = "Payload"): string {
  const node = canonicalizeSchema(rawNode);
  const ident = toIdentifier(rootName);
  return [
    `import { z } from "zod";`,
    "",
    `export const ${ident}Schema = ${emitZod(node, 0)};`,
    "",
    `export type ${ident} = z.infer<typeof ${ident}Schema>;`,
  ].join("\n");
}

/**
 * Generates a standalone TypeScript interface/type declaration from a SchemaNode AST.
 */
export function generateTypeScriptInterface(
  rawNode: SchemaNode,
  rootName = "Payload"
): string {
  const node = canonicalizeSchema(rawNode);
  const ident = toIdentifier(rootName);
  if (node.kind === "object") {
    return `export interface ${ident} ${emitTs(node, 0)}`;
  }
  return `export type ${ident} = ${emitTs(node, 0)};`;
}

/**
 * Generates a compact unified line-by-line diff between two SchemaNode ASTs
 * for PR descriptions, Slack/Discord alerts, and copyable patch previews.
 */
export function generateSchemaDiffText(
  baseline: SchemaNode,
  incoming: SchemaNode,
  rootName = "Payload"
): string {
  const beforeLines = generateTypeScriptInterface(baseline, rootName).split("\n");
  const afterLines = generateTypeScriptInterface(incoming, rootName).split("\n");

  const output: string[] = [`--- baseline/${rootName}`, `+++ detected/${rootName}`];
  const maxLen = Math.max(beforeLines.length, afterLines.length);

  // Simple LCS-based line diff keeps output clean for typical schema sizes
  const m = beforeLines.length;
  const n = afterLines.length;

  if (m * n > 40_000) {
    for (let i = 0; i < maxLen; i++) {
      if (beforeLines[i] === afterLines[i]) {
        output.push(` ${beforeLines[i]}`);
      } else {
        if (beforeLines[i] !== undefined) output.push(`-${beforeLines[i]}`);
        if (afterLines[i] !== undefined) output.push(`+${afterLines[i]}`);
      }
    }
    return output.join("\n");
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (beforeLines[i] === afterLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (beforeLines[i] === afterLines[j]) {
      output.push(` ${beforeLines[i]}`);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      output.push(`-${beforeLines[i]}`);
      i += 1;
    } else {
      output.push(`+${afterLines[j]}`);
      j += 1;
    }
  }
  while (i < m) {
    output.push(`-${beforeLines[i]}`);
    i += 1;
  }
  while (j < n) {
    output.push(`+${afterLines[j]}`);
    j += 1;
  }

  return output.join("\n");
}
