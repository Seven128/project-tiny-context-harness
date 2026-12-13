import type { CatalogDiagnostic } from "../context-catalog/catalog-types.js";
import type { ContextHealthAdvisory } from "../context-catalog/catalog-health.js";
import type {
  ContextRole,
  ContextRoutingMode,
} from "../context-catalog/catalog-portable-contract.js";
import type { DefaultContextSelectionReason } from "../context-catalog/catalog-default-footprint.js";
import type {
  ContextMarkdownReference,
  ContextStableKeyConflict,
  ContextStableKeyDeclaration,
} from "../context-markdown/context-markdown-types.js";
export interface ContextInspectResult {
  schema_version: 1;
  path: string;
  registration: "registered" | "unregistered";
  source: "core" | "area" | "context" | null;
  role: ContextRole | null;
  read_policy: string | null;
  summary: string | null;
  owns: string[];
  routing: ContextRoutingMode | null;
  read_when: string | null;
  triggers: string[];
  default_children: string[];
  bytes: number;
  est_tokens: number;
  default_footprint: {
    selected: boolean;
    reasons: DefaultContextSelectionReason[];
  };
  referenced_by: ContextMarkdownReference[];
  references: ContextMarkdownReference[];
  stable_key_declarations: ContextStableKeyDeclaration[];
  stable_key_conflicts: ContextStableKeyConflict[];
  advisories: ContextHealthAdvisory[];
  diagnostics: CatalogDiagnostic[];
}

export interface ContextInspectInput {
  project_root: string;
  context_path: string;
}
