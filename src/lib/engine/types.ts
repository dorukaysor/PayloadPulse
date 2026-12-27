export type PrimitiveKind = "string" | "number" | "boolean" | "null" | "unknown";

export type SchemaNode =
  | { kind: PrimitiveKind }
  | { kind: "array"; element: SchemaNode }
  | { kind: "object"; properties: Record<string, SchemaNode> }
  | { kind: "union"; members: SchemaNode[] };

export type Severity = "breaking" | "non_breaking";

export type DiffChangeKind =
  | "removed_key"
  | "added_key"
  | "type_changed"
  | "nullability_changed"
  | "array_element_changed"
  | "union_narrowed"
  | "union_widened";

export interface SchemaDiffItem {
  path: string;
  kind: DiffChangeKind;
  severity: Severity;
  before?: string;
  after?: string;
  muted?: boolean;
}

export interface DriftDiffResult {
  items: SchemaDiffItem[];
  overallSeverity: Severity | null;
  breakingCount: number;
  nonBreakingCount: number;
  mutedCount: number;
}
