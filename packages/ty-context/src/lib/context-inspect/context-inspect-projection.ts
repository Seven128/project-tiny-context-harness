import { compareUtf8Paths } from "../context-catalog/catalog-paths.js";
import {
  estimateTokens,
  inspectContextNodeAdvisories,
} from "../context-catalog/catalog-health.js";
import type { ContextCatalog } from "../context-catalog/catalog-types.js";
import {
  normalizeContextRoutingMode,
  type ContextRole,
} from "../context-catalog/catalog-portable-contract.js";
import { DEFAULT_CONTEXT_FILE_SOFT_BUDGET_BYTES } from "../context-default-footprint.js";
import type { ContextMarkdownCatalogAnalysis } from "../context-markdown/context-markdown-types.js";
import type { ContextInspectResult } from "./context-inspect-types.js";

const CORE_ROLES = new Map<string, ContextRole>([
  ["project_context/global.md", "global"],
  ["project_context/architecture.md", "architecture"],
]);

export function projectContextInspection(input: {
  catalog: ContextCatalog;
  markdown: ContextMarkdownCatalogAnalysis;
  context_path: string;
}): ContextInspectResult {
  const fileAnalysis = input.markdown.files.find(
    (candidate) => candidate.path === input.context_path,
  );
  if (!fileAnalysis)
    throw new Error(`Context Markdown analysis omitted ${input.context_path}`);
  const registered = input.catalog.registered_contexts.find(
    (candidate) => candidate.path === input.context_path,
  );
  const coreRole = CORE_ROLES.get(input.context_path);
  const reasons = [
    ...(input.catalog.default_footprint.get(input.context_path) ?? []),
  ].sort(compareUtf8Paths);
  const declarationKeys = new Set(
    fileAnalysis.declarations.map((entry) => `${entry.type}\0${entry.id}`),
  );
  const source = coreRole !== undefined ? "core" : (registered?.source ?? null);
  const role = coreRole ?? registered?.role ?? null;
  const owns = [...(registered?.context?.owns ?? [])];
  const routing = registered?.context?.routing
    ? (normalizeContextRoutingMode(registered.context.routing) ?? null)
    : null;
  const selectedInDefault = reasons.length > 0;
  const advisories = inspectContextNodeAdvisories({
    path: input.context_path,
    source: registered || coreRole !== undefined ? source : "unregistered",
    role,
    routing,
    selected_in_default: selectedInDefault,
    owns,
    bytes: fileAnalysis.bytes,
    default_file_soft_budget_bytes: DEFAULT_CONTEXT_FILE_SOFT_BUDGET_BYTES,
  });
  return {
    schema_version: 1,
    path: input.context_path,
    registration:
      registered || coreRole !== undefined ? "registered" : "unregistered",
    source,
    role,
    read_policy: registered?.read_policy ?? null,
    summary: registered?.area?.summary ?? registered?.context?.summary ?? null,
    owns,
    routing,
    read_when: registered?.context?.read_when ?? null,
    triggers: [...(registered?.context?.triggers ?? [])],
    default_children: [...(registered?.context?.default_children ?? [])],
    bytes: fileAnalysis.bytes,
    est_tokens: estimateTokens(fileAnalysis.bytes),
    default_footprint: {
      selected: selectedInDefault,
      reasons,
    },
    referenced_by: input.markdown.references
      .filter(
        (reference) =>
          reference.status === "valid" &&
          reference.target_path === input.context_path,
      )
      .sort(referenceOrder),
    references: [...fileAnalysis.references].sort(referenceOrder),
    stable_key_declarations: fileAnalysis.declarations,
    stable_key_conflicts: input.markdown.declaration_conflicts.filter(
      (conflict) => declarationKeys.has(`${conflict.type}\0${conflict.id}`),
    ),
    advisories,
    diagnostics: input.catalog.diagnostics.filter(
      (diagnostic) =>
        diagnostic.severity === "error" ||
        diagnostic.path === undefined ||
        diagnostic.path === input.context_path,
    ),
  };
}

function referenceOrder(
  left: ContextInspectResult["references"][number],
  right: ContextInspectResult["references"][number],
): number {
  return (
    compareUtf8Paths(left.source_path, right.source_path) ||
    left.line - right.line ||
    left.column - right.column ||
    compareUtf8Paths(left.destination, right.destination)
  );
}
