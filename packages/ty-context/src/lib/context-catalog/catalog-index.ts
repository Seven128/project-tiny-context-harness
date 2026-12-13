import path from "node:path";
import type { DefaultContextSelectionReason } from "./catalog-default-footprint.js";
import {
  buildContextForAdvisories,
  estimateTokens,
  type ContextForAdvisory,
} from "./catalog-health.js";
import { compareUtf8Paths, normalizeContextPath } from "./catalog-paths.js";
import {
  normalizeContextRoutingMode,
  type ContextRole,
  type ContextRoutingMode,
} from "./catalog-portable-contract.js";
import type { CatalogDiagnostic, ContextCatalog } from "./catalog-types.js";

export { estimateTokens, type ContextForAdvisory } from "./catalog-health.js";

const CORE_ROLES = new Map<string, ContextRole>([
  ["project_context/global.md", "global"],
  ["project_context/architecture.md", "architecture"],
]);

export interface ContextIndexEntry {
  path: string;
  source: "core" | "area" | "context" | "unregistered";
  role: ContextRole | null;
  read_policy: string | null;
  default: boolean;
  default_reasons: DefaultContextSelectionReason[];
  area_id: string | null;
  area_root: string | null;
  owns: string[];
  routing: ContextRoutingMode | null;
  summary: string | null;
  read_when: string | null;
  triggers: string[];
  bytes: number;
  est_tokens: number;
}

export interface ContextIndexResult {
  complete: boolean;
  default_count: number;
  default_bytes: number;
  default_est_tokens: number;
  total_count: number;
  entries: ContextIndexEntry[];
  diagnostics: CatalogDiagnostic[];
}

export interface ContextForOptions {
  targets?: string[];
  queries?: string[];
  with_defaults?: boolean;
  on_demand_file_soft_budget_bytes?: number;
  context_match_soft_budget_bytes?: number;
}

export interface ContextForMatch {
  entry: ContextIndexEntry;
  in_default: boolean;
  reasons: string[];
  specificity: number;
}

export interface ContextForResult {
  complete: boolean;
  targets: string[];
  queries: string[];
  with_defaults: boolean;
  matches: ContextForMatch[];
  total_bytes: number;
  total_est_tokens: number;
  advisories: ContextForAdvisory[];
  default_files: string[];
  diagnostics: CatalogDiagnostic[];
}

export function buildContextIndex(catalog: ContextCatalog): ContextIndexResult {
  const complete = !catalog.diagnostics.some(
    (entry) => entry.severity === "error",
  );
  const bytesByPath = new Map(
    catalog.context_files.map((file) => [file.path, file.bytes]),
  );
  const byPath = new Map<string, ContextIndexEntry>();

  const defaultReasonsFor = (
    contextPath: string,
  ): DefaultContextSelectionReason[] =>
    [...(catalog.default_footprint.get(contextPath) ?? [])].sort(
      compareUtf8Paths,
    );

  const addEntry = (entry: ContextIndexEntry): void => {
    if (!byPath.has(entry.path)) byPath.set(entry.path, entry);
  };

  for (const registered of catalog.registered_contexts) {
    const reasons = defaultReasonsFor(registered.path);
    const bytes = bytesByPath.get(registered.path) ?? 0;
    const isArea = registered.source === "area";
    addEntry({
      path: registered.path,
      source: registered.source,
      role: registered.role,
      read_policy:
        registered.read_policy ??
        (isArea
          ? registered.area?.default
            ? "default"
            : "on-demand"
          : "on-demand"),
      default: reasons.length > 0,
      default_reasons: reasons,
      area_id: registered.area?.id ?? null,
      area_root: registered.area?.root ?? null,
      owns: [...(registered.context?.owns ?? [])],
      routing: registered.context?.routing
        ? (normalizeContextRoutingMode(registered.context.routing) ?? null)
        : null,
      summary: registered.area?.summary ?? registered.context?.summary ?? null,
      read_when: registered.context?.read_when ?? null,
      triggers: [...(registered.context?.triggers ?? [])],
      bytes,
      est_tokens: estimateTokens(bytes),
    });
  }

  for (const [corePath, coreRole] of CORE_ROLES) {
    if (byPath.has(corePath)) continue;
    if (!bytesByPath.has(corePath) && !catalog.default_footprint.has(corePath))
      continue;
    const reasons = defaultReasonsFor(corePath);
    const bytes = bytesByPath.get(corePath) ?? 0;
    addEntry({
      path: corePath,
      source: "core",
      role: coreRole,
      read_policy: reasons.length > 0 ? "default" : "on-demand",
      default: reasons.length > 0,
      default_reasons: reasons,
      area_id: null,
      area_root: null,
      owns: [],
      routing: null,
      summary: null,
      read_when: null,
      triggers: [],
      bytes,
      est_tokens: estimateTokens(bytes),
    });
  }

  for (const file of catalog.unregistered_context_files) {
    if (byPath.has(file.path)) continue;
    const reasons = defaultReasonsFor(file.path);
    addEntry({
      path: file.path,
      source: "unregistered",
      role: null,
      read_policy: null,
      default: reasons.length > 0,
      default_reasons: reasons,
      area_id: null,
      area_root: null,
      owns: [],
      routing: null,
      summary: null,
      read_when: null,
      triggers: [],
      bytes: file.bytes,
      est_tokens: estimateTokens(file.bytes),
    });
  }

  for (const [defaultPath, rawReasons] of catalog.default_footprint) {
    if (byPath.has(defaultPath)) continue;
    const reasons = [...rawReasons].sort(compareUtf8Paths);
    const bytes = bytesByPath.get(defaultPath) ?? 0;
    addEntry({
      path: defaultPath,
      source: CORE_ROLES.has(defaultPath) ? "core" : "context",
      role: CORE_ROLES.get(defaultPath) ?? null,
      read_policy: "default",
      default: true,
      default_reasons: reasons,
      area_id: null,
      area_root: null,
      owns: [],
      routing: null,
      summary: null,
      read_when: null,
      triggers: [],
      bytes,
      est_tokens: estimateTokens(bytes),
    });
  }

  const entries = [...byPath.values()].sort((left, right) =>
    compareUtf8Paths(left.path, right.path),
  );
  const defaults = entries.filter((entry) => entry.default);
  const defaultBytes = defaults.reduce((sum, entry) => sum + entry.bytes, 0);

  return {
    complete,
    default_count: defaults.length,
    default_bytes: defaultBytes,
    default_est_tokens: estimateTokens(defaultBytes),
    total_count: entries.length,
    entries,
    diagnostics: catalog.diagnostics,
  };
}

export function normalizeTargetPath(
  projectRoot: string,
  rawTarget: string,
): string {
  const trimmed = rawTarget.trim();
  if (!trimmed || trimmed.includes("\0"))
    throw new Error(`Invalid target path: ${rawTarget}`);
  let candidate = trimmed.replaceAll("\\", "/");
  if (path.isAbsolute(trimmed) || /^[A-Za-z]:\//u.test(candidate)) {
    const resolved = path.resolve(trimmed);
    const rel = path.relative(path.resolve(projectRoot), resolved);
    if (rel.startsWith("..") || path.isAbsolute(rel))
      throw new Error(`Target path escapes repository root: ${rawTarget}`);
    candidate = rel.replaceAll("\\", "/") || ".";
  }
  const normalized =
    normalizeContextPath(candidate).replace(/\/+$/u, "") || ".";
  if (
    normalized.startsWith("/") ||
    normalized.split("/").some((segment) => segment === "..")
  )
    throw new Error(`Target path escapes repository root: ${rawTarget}`);
  return normalized;
}

export function matchOwnPattern(
  rawPattern: string,
  rawTarget: string,
): boolean {
  const pattern = normalizeContextPath(rawPattern).replace(/\/+$/u, "") || ".";
  const target = normalizeContextPath(rawTarget).replace(/\/+$/u, "") || ".";
  if (pattern === ".") return true;
  if (target === ".") return true;

  const hasWildcard = pattern.includes("*") || pattern.includes("?");
  if (!hasWildcard) {
    return (
      target === pattern ||
      target.startsWith(`${pattern}/`) ||
      pattern.startsWith(`${target}/`)
    );
  }

  const patternSegments = pattern.split("/");
  const targetSegments = target.split("/");
  if (matchSegments(patternSegments, targetSegments)) return true;

  // Also match when the caller queries an ancestor directory of a concrete prefix
  // (e.g. target "packages/ty-context/src" vs pattern "packages/ty-context/src/lib/*.ts").
  const staticPrefix: string[] = [];
  for (const segment of patternSegments) {
    if (segment.includes("*") || segment.includes("?")) break;
    staticPrefix.push(segment);
  }
  if (
    staticPrefix.length >= targetSegments.length &&
    targetSegments.every((segment, index) => staticPrefix[index] === segment)
  ) {
    return true;
  }

  return false;
}

export function resolveContextForTargets(
  catalog: ContextCatalog,
  options: ContextForOptions = {},
): ContextForResult {
  const index = buildContextIndex(catalog);
  const targets = (options.targets ?? []).map((target) =>
    normalizeTargetPath(catalog.project_root, target),
  );
  const queries = (options.queries ?? [])
    .map((query) => query.normalize("NFC").trim())
    .filter(Boolean);
  const withDefaults = options.with_defaults === true;

  const matched = new Map<
    string,
    { entry: ContextIndexEntry; reasons: Set<string>; specificity: number }
  >();

  const record = (
    entry: ContextIndexEntry,
    reason: string,
    specificity: number,
  ): void => {
    const existing = matched.get(entry.path);
    if (existing) {
      existing.reasons.add(reason);
      existing.specificity = Math.max(existing.specificity, specificity);
      return;
    }
    matched.set(entry.path, {
      entry,
      reasons: new Set([reason]),
      specificity,
    });
  };

  for (const entry of index.entries) {
    const isArchive = entry.role === "archive";
    for (const target of targets) {
      if (target === entry.path) {
        record(entry, `direct:${target}`, 400);
        continue;
      }
      if (isArchive) continue;
      for (const pattern of entry.owns) {
        if (matchOwnPattern(pattern, target)) {
          const staticLength = staticPrefixLength(pattern);
          record(entry, `owns:${pattern}`, 300 + staticLength);
        }
      }
      if (entry.area_root) {
        if (
          entry.area_root === "." ||
          target === entry.area_root ||
          target.startsWith(`${entry.area_root}/`) ||
          entry.area_root.startsWith(`${target}/`)
        ) {
          const specificity =
            entry.area_root === "." ? 50 : 200 + entry.area_root.length;
          record(entry, `area_root:${entry.area_root}`, specificity);
        }
      }
    }

    if (!isArchive) {
      for (const query of queries) {
        const needle = query.toLowerCase();
        const hitFields: string[] = [];
        if (entry.triggers.some((t) => t.toLowerCase().includes(needle)))
          hitFields.push("triggers");
        if (entry.summary?.toLowerCase().includes(needle))
          hitFields.push("summary");
        if (entry.read_when?.toLowerCase().includes(needle))
          hitFields.push("read_when");
        if (entry.area_id?.toLowerCase().includes(needle))
          hitFields.push("area");
        if (entry.role?.toLowerCase().includes(needle)) hitFields.push("role");
        if (entry.path.toLowerCase().includes(needle)) hitFields.push("path");
        if (hitFields.length > 0) {
          record(entry, `query:${query} (${hitFields.join(",")})`, 150);
        }
      }
    }

    if (withDefaults && entry.default) {
      record(entry, `default:${entry.default_reasons.join(",")}`, 100);
    }
  }

  const matches: ContextForMatch[] = [...matched.values()]
    .map(({ entry, reasons, specificity }) => ({
      entry,
      in_default: entry.default,
      reasons: [...reasons].sort(compareUtf8Paths),
      specificity,
    }))
    .sort(
      (left, right) =>
        right.specificity - left.specificity ||
        compareUtf8Paths(left.entry.path, right.entry.path),
    );

  const totalBytes = matches.reduce((sum, match) => sum + match.entry.bytes, 0);
  const advisories = buildContextForAdvisories({
    entries: index.entries,
    targets,
    matches,
    total_bytes: totalBytes,
    match_target: matchOwnPattern,
    on_demand_file_soft_budget_bytes: options.on_demand_file_soft_budget_bytes,
    context_match_soft_budget_bytes: options.context_match_soft_budget_bytes,
  });

  return {
    complete: index.complete,
    targets,
    queries,
    with_defaults: withDefaults,
    matches,
    total_bytes: totalBytes,
    total_est_tokens: estimateTokens(totalBytes),
    advisories,
    default_files: index.entries
      .filter((entry) => entry.default)
      .map((entry) => entry.path),
    diagnostics: index.diagnostics,
  };
}

export function renderContextIndexText(index: ContextIndexResult): string {
  const defaults = index.entries.filter((entry) => entry.default);
  const onDemand = index.entries.filter(
    (entry) => !entry.default && entry.source !== "unregistered",
  );
  const unregistered = index.entries.filter(
    (entry) => !entry.default && entry.source === "unregistered",
  );
  const lines: string[] = [];
  lines.push(
    `${index.complete ? "Default Context" : "Incomplete Default Context"} (${index.default_count} files, ${index.default_bytes} bytes, ~${index.default_est_tokens} tokens):`,
  );
  for (const entry of defaults) lines.push(`  ${formatIndexLine(entry)}`);
  if (onDemand.length > 0) {
    lines.push(`On-demand Context (${onDemand.length} files):`);
    for (const entry of onDemand) lines.push(`  ${formatIndexLine(entry)}`);
  }
  if (unregistered.length > 0) {
    lines.push(`Unregistered Context (${unregistered.length} files):`);
    for (const entry of unregistered) lines.push(`  ${formatIndexLine(entry)}`);
  }
  for (const diagnostic of index.diagnostics) {
    lines.push(`${diagnostic.severity}: ${diagnostic.message}`);
  }
  return `${lines.join("\n")}\n`;
}

export function renderContextForText(result: ContextForResult): string {
  const lines: string[] = [];
  const header = result.complete
    ? "Matched Context owners"
    : "Incomplete matched Context owners";
  lines.push(`${header} (${result.matches.length}):`);
  if (result.matches.length === 0) {
    lines.push(
      "  (no specific matches; inspect default Context or run context list --index)",
    );
  }
  const oversizedByPath = new Map(
    result.advisories
      .filter(
        (advisory) =>
          advisory.code === "oversized_match" && advisory.path !== undefined,
      )
      .map((advisory) => [advisory.path!, advisory]),
  );
  for (const match of result.matches) {
    const scopeTag = match.in_default ? "default" : "on-demand";
    const description = match.entry.summary ?? match.entry.read_when;
    const suffix = description ? ` — ${description}` : "";
    const oversized = oversizedByPath.get(match.entry.path);
    const sizeNote = oversized
      ? oversized.exceeds_single_read_window
        ? " [large; >45KB read window]"
        : " [large]"
      : "";
    lines.push(
      `  ${match.entry.path} [${scopeTag}; ${match.reasons.join(", ")}] (~${match.entry.est_tokens}t)${sizeNote}${suffix}`,
    );
  }
  for (const advisory of result.advisories) {
    lines.push(`advisory: ${advisory.message}`);
  }
  for (const diagnostic of result.diagnostics) {
    lines.push(`${diagnostic.severity}: ${diagnostic.message}`);
  }
  return `${lines.join("\n")}\n`;
}

function formatIndexLine(entry: ContextIndexEntry): string {
  const meta: string[] = [];
  if (entry.default && entry.default_reasons.length > 0)
    meta.push(entry.default_reasons.join(","));
  else if (entry.role) meta.push(entry.role);
  else meta.push(entry.source);
  if (entry.area_root) meta.push(`root=${entry.area_root}`);
  if (entry.routing === "topic-only") meta.push("topic-only");
  if (entry.owns.length > 0) {
    const preview =
      entry.owns.length <= 2
        ? entry.owns.join(",")
        : `${entry.owns.slice(0, 2).join(",")},+${entry.owns.length - 2}`;
    meta.push(`owns=${preview}`);
  }
  const description = entry.summary ?? entry.read_when;
  const triggerHint =
    !description && entry.triggers.length > 0
      ? ` — triggers: ${entry.triggers.join(", ")}`
      : "";
  const summaryPart = description ? ` — ${description}` : triggerHint;
  return `${entry.path} [${meta.join("; ")}] (~${entry.est_tokens}t)${summaryPart}`;
}

function staticPrefixLength(pattern: string): number {
  let length = 0;
  for (const character of pattern) {
    if (character === "*" || character === "?") break;
    length += 1;
  }
  return length;
}

function matchSegments(
  patternSegments: string[],
  targetSegments: string[],
): boolean {
  const memo = new Map<string, boolean>();
  const walk = (pIndex: number, tIndex: number): boolean => {
    const key = `${pIndex}:${tIndex}`;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let result = false;
    if (pIndex === patternSegments.length) {
      result = tIndex === targetSegments.length;
    } else if (patternSegments[pIndex] === "**") {
      result =
        walk(pIndex + 1, tIndex) ||
        (tIndex < targetSegments.length && walk(pIndex, tIndex + 1));
    } else if (tIndex < targetSegments.length) {
      result =
        matchSegment(patternSegments[pIndex], targetSegments[tIndex]) &&
        walk(pIndex + 1, tIndex + 1);
    }
    memo.set(key, result);
    return result;
  };
  return walk(0, 0);
}

function matchSegment(pattern: string, segment: string): boolean {
  let p = 0;
  let s = 0;
  let star = -1;
  let match = 0;
  while (s < segment.length) {
    if (
      p < pattern.length &&
      (pattern[p] === "?" || pattern[p] === segment[s])
    ) {
      p += 1;
      s += 1;
    } else if (p < pattern.length && pattern[p] === "*") {
      star = p;
      match = s;
      p += 1;
    } else if (star !== -1) {
      p = star + 1;
      match += 1;
      s = match;
    } else {
      return false;
    }
  }
  while (p < pattern.length && pattern[p] === "*") p += 1;
  return p === pattern.length;
}
