import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import {
  compareUtf8Paths,
  isPathWithin,
  normalizeContextPath,
} from "./catalog-paths.js";
import type {
  ContextRole,
  ContextRoutingMode,
} from "./catalog-portable-contract.js";

export const DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES = 24 * 1024;
export const DEFAULT_CONTEXT_MATCH_SOFT_BUDGET_BYTES = 32 * 1024;
export const SINGLE_READ_WINDOW_WARNING_BYTES = 45 * 1024;

export const ANTI_LOSSY_PROSE_GUIDANCE =
  "prefer staying above a soft budget over shortening or paraphrasing live rules, verify the destination owner preserves every constraint before removing suspected duplicates, and never compress into shorthand or move Context into code comments";

export function formatOnDemandSplitGuidance(
  routing?: ContextRoutingMode | null,
): string {
  return routing === "topic-only"
    ? "split by independent sub-topic (updating internal #anchor links and running sync)"
    : "split by narrower owns";
}

export const OWNERSHIP_ADVISORY_ROLES: ReadonlySet<ContextRole> = new Set([
  "architecture",
  "foundation",
  "domain",
  "subdomain",
  "contract",
  "decision-rationale",
  "implementation-index",
]);

export const OPERATIONAL_ON_DEMAND_ROLES: ReadonlySet<ContextRole> = new Set([
  "verification",
  "deployment",
]);

export interface ContextHealthEntryLike {
  path: string;
  source: "core" | "area" | "context" | "unregistered";
  role: ContextRole | null;
  routing?: ContextRoutingMode | null;
  default: boolean;
  area_root: string | null;
  owns: string[];
  bytes: number;
  est_tokens: number;
}

export interface ContextHealthAdvisory {
  code:
    | "oversized_default_file"
    | "oversized_on_demand_file"
    | "unowned_on_demand_node"
    | "catch_all_owns"
    | "archive_with_owns";
  message: string;
  bytes?: number;
  est_tokens?: number;
  soft_budget_bytes?: number;
  exceeds_single_read_window?: boolean;
  patterns?: string[];
}

export interface ContextForAdvisory {
  code:
    | "oversized_match"
    | "oversized_match_set"
    | "unowned_target"
    | "broad_fallback_target";
  message: string;
  path?: string;
  targets?: string[];
  bytes?: number;
  est_tokens?: number;
  exceeds_single_read_window?: boolean;
}

export interface OversizedOnDemandFileFinding {
  path: string;
  bytes: number;
  est_tokens: number;
  exceeds_single_read_window: boolean;
  unregistered: boolean;
  routing: ContextRoutingMode | null;
}

export interface UnownedConstraintNodeFinding {
  path: string;
  role: ContextRole;
}

export interface CatchAllOwnsFinding {
  path: string;
  patterns: string[];
}

export interface ArchiveWithOwnsFinding {
  path: string;
  patterns: string[];
}

export interface StaleOwnsFinding {
  path: string;
  pattern: string;
  missing_prefix: string;
}

export interface OversizedMatchSetFileBreakdown {
  path: string;
  bytes: number;
  est_tokens: number;
}

export interface SharedHotspotAncestorFinding {
  path: string;
  bytes: number;
  est_tokens: number;
  hotspot_count: number;
}

export interface OversizedMatchSetFinding {
  representative_pattern: string;
  pattern_count: number;
  matched_paths: string[];
  matched_files: OversizedMatchSetFileBreakdown[];
  total_bytes: number;
  total_est_tokens: number;
}

export interface DoctorOnDemandSummary {
  file_count: number;
  archived_count: number;
  topic_only_count: number;
  total_bytes: number;
  total_est_tokens: number;
  largest_file: { path: string; bytes: number; est_tokens: number } | null;
  oversized_files: OversizedOnDemandFileFinding[];
  unowned_constraint_nodes: UnownedConstraintNodeFinding[];
  unowned_operational_count: number;
  catch_all_owns: CatchAllOwnsFinding[];
  archive_with_owns: ArchiveWithOwnsFinding[];
  stale_owns: StaleOwnsFinding[];
  oversized_match_sets: OversizedMatchSetFinding[];
  shared_hotspot_ancestors: SharedHotspotAncestorFinding[];
}

export interface OnDemandHealthOptions {
  on_demand_file_soft_budget_bytes?: number;
  context_match_soft_budget_bytes?: number;
}

export interface ContextForAdvisoryMatchLike {
  entry: ContextHealthEntryLike;
  reasons: string[];
}

export function estimateTokens(bytes: number): number {
  return bytes <= 0 ? 0 : Math.ceil(bytes / 4);
}

export function normalizeOwnPatternValue(rawPattern: string): string {
  const cleaned = normalizeContextPath(rawPattern)
    .replace(/^(?:\.\/)+/u, "")
    .replace(/\/+$/u, "");
  return cleaned || ".";
}

export function isCatchAllOwnPattern(rawPattern: string): boolean {
  const normalized = normalizeOwnPatternValue(rawPattern);
  if (normalized === ".") return true;
  const segments = normalized.split("/");
  return segments.every((segment) => segment === "*" || segment === "**");
}

export function staticOwnDirectoryPrefix(rawPattern: string): string | null {
  const normalized = normalizeOwnPatternValue(rawPattern);
  if (normalized === ".") return null;
  const segments = normalized.split("/");
  const staticSegments: string[] = [];
  for (const segment of segments) {
    if (segment.includes("*") || segment.includes("?")) break;
    staticSegments.push(segment);
  }
  return staticSegments.length > 0 ? staticSegments.join("/") : null;
}

export function inspectContextNodeAdvisories(input: {
  path: string;
  source: "core" | "area" | "context" | "unregistered" | null;
  role: ContextRole | null;
  routing?: ContextRoutingMode | null;
  selected_in_default: boolean;
  owns: string[];
  bytes: number;
  default_file_soft_budget_bytes?: number;
  on_demand_file_soft_budget_bytes?: number;
}): ContextHealthAdvisory[] {
  const advisories: ContextHealthAdvisory[] = [];
  const estTokens = estimateTokens(input.bytes);
  const onDemandBudget =
    input.on_demand_file_soft_budget_bytes ??
    DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES;

  if (input.role === "archive" && !input.selected_in_default) {
    if (input.owns.length > 0) {
      advisories.push({
        code: "archive_with_owns",
        message: `Archived Context still declares owns patterns (${input.owns.join(", ")}); remove owns so archived notes stay isolated from active routing.`,
        patterns: [...input.owns],
      });
    }
    return advisories;
  }

  if (input.selected_in_default) {
    const exceedsWindow = input.bytes >= SINGLE_READ_WINDOW_WARNING_BYTES;
    if (exceedsWindow) {
      advisories.push({
        code: "oversized_default_file",
        message: `Default Context is ${input.bytes} bytes (~${estTokens} est. tokens) and exceeds a typical single-read window (${SINGLE_READ_WINDOW_WARNING_BYTES} bytes); offload module- or scenario-specific facts to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
        bytes: input.bytes,
        est_tokens: estTokens,
        soft_budget_bytes: SINGLE_READ_WINDOW_WARNING_BYTES,
        exceeds_single_read_window: true,
      });
    } else if (
      input.default_file_soft_budget_bytes !== undefined &&
      input.bytes > input.default_file_soft_budget_bytes
    ) {
      advisories.push({
        code: "oversized_default_file",
        message: `Default Context is ${input.bytes} bytes (~${estTokens} est. tokens > ${input.default_file_soft_budget_bytes} byte soft budget); offload module- or scenario-specific facts to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
        bytes: input.bytes,
        est_tokens: estTokens,
        soft_budget_bytes: input.default_file_soft_budget_bytes,
        exceeds_single_read_window: false,
      });
    }
  } else if (input.bytes > onDemandBudget) {
    const exceedsWindow = input.bytes >= SINGLE_READ_WINDOW_WARNING_BYTES;
    const splitAction = formatOnDemandSplitGuidance(input.routing);
    advisories.push({
      code: "oversized_on_demand_file",
      message: exceedsWindow
        ? `On-demand Context is ${input.bytes} bytes (~${estTokens} est. tokens > ${onDemandBudget} byte soft budget) and exceeds a typical single-read window (${SINGLE_READ_WINDOW_WARNING_BYTES} bytes); prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}.`
        : `On-demand Context is ${input.bytes} bytes (~${estTokens} est. tokens > ${onDemandBudget} byte soft budget); if restructuring, prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
      bytes: input.bytes,
      est_tokens: estTokens,
      soft_budget_bytes: onDemandBudget,
      exceeds_single_read_window: exceedsWindow,
    });
  }

  if (
    !input.selected_in_default &&
    input.source !== "area" &&
    input.source !== "unregistered" &&
    input.source !== null &&
    input.routing !== "topic-only" &&
    input.owns.length === 0 &&
    input.role !== null &&
    OWNERSHIP_ADVISORY_ROLES.has(input.role)
  ) {
    advisories.push({
      code: "unowned_on_demand_node",
      message: `On-demand ${input.role} Context has no owns patterns; routine path-based context for lookups will skip it unless owns are declared, routing = "topic-only" is explicitly set for a repo-wide topic doc, or its constraints live in the owning module Context.`,
    });
  }

  if (!input.selected_in_default) {
    const catchAll = input.owns.filter((pattern) =>
      isCatchAllOwnPattern(pattern),
    );
    if (catchAll.length > 0) {
      advisories.push({
        code: "catch_all_owns",
        message: `Catch-all owns pattern (${catchAll.join(", ")}) matches every repository path; narrow owns to owned code paths or promote to default Context if always needed.`,
        patterns: catchAll,
      });
    }
  }

  return advisories;
}

export function buildContextForAdvisories(input: {
  entries: readonly ContextHealthEntryLike[];
  targets: readonly string[];
  matches: readonly ContextForAdvisoryMatchLike[];
  total_bytes: number;
  match_target: (pattern: string, target: string) => boolean;
  on_demand_file_soft_budget_bytes?: number;
  context_match_soft_budget_bytes?: number;
}): ContextForAdvisory[] {
  const advisories: ContextForAdvisory[] = [];
  const fileBudget =
    input.on_demand_file_soft_budget_bytes ??
    DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES;
  const matchBudget =
    input.context_match_soft_budget_bytes ??
    DEFAULT_CONTEXT_MATCH_SOFT_BUDGET_BYTES;

  for (const match of input.matches) {
    if (match.entry.role === "archive" || match.entry.bytes <= fileBudget)
      continue;
    const exceedsWindow = match.entry.bytes >= SINGLE_READ_WINDOW_WARNING_BYTES;
    const splitAction = formatOnDemandSplitGuidance(match.entry.routing);
    advisories.push({
      code: "oversized_match",
      path: match.entry.path,
      bytes: match.entry.bytes,
      est_tokens: match.entry.est_tokens,
      exceeds_single_read_window: exceedsWindow,
      message: exceedsWindow
        ? `${match.entry.path} is ${match.entry.bytes} bytes (~${match.entry.est_tokens} est. tokens), exceeding a typical single-read window (${SINGLE_READ_WINDOW_WARNING_BYTES} bytes); read across chunks instead of skimming past constraints, and prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}.`
        : `${match.entry.path} is ${match.entry.bytes} bytes (~${match.entry.est_tokens} est. tokens > ${fileBudget} byte soft budget); read in full rather than skimming, and if restructuring prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
    });
  }

  if (input.matches.length >= 2 && input.total_bytes > matchBudget) {
    const totalTokens = estimateTokens(input.total_bytes);
    const largest = [...input.matches].sort(
      (left, right) =>
        right.entry.bytes - left.entry.bytes ||
        compareUtf8Paths(left.entry.path, right.entry.path),
    )[0];
    const largestHint = largest
      ? `split or narrow owns on the largest matched file (${largest.entry.path}) rather than compressing smaller shared files`
      : "split or narrow owns on the largest matched file rather than compressing smaller shared files";
    advisories.push({
      code: "oversized_match_set",
      bytes: input.total_bytes,
      est_tokens: totalTokens,
      message: `Matched Context totals ${input.total_bytes} bytes (~${totalTokens} est. tokens across ${input.matches.length} files > ${matchBudget} byte soft budget); read oversized owners completely rather than truncating, and if restructuring ${largestHint}—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
    });
  }

  const activeEntries = input.entries.filter(
    (entry) => entry.role !== "archive",
  );
  const allOwns = collectAllNormalizedOwns(activeEntries);
  const hasSpecificRouting =
    allOwns.length > 0 ||
    activeEntries.some(
      (entry) => entry.area_root !== null && entry.area_root !== ".",
    );

  if (hasSpecificRouting && input.targets.length > 0) {
    const unownedTargets: string[] = [];
    const broadGroups = new Map<string, string[]>();

    for (const target of input.targets) {
      if (target === "." || target.startsWith("project_context/")) continue;

      const matchedOwns: string[] = [];
      const matchedAreaRoots: string[] = [];

      for (const entry of activeEntries) {
        for (const pattern of entry.owns) {
          if (input.match_target(pattern, target)) matchedOwns.push(pattern);
        }
        if (entry.area_root && matchAreaRoot(entry.area_root, target)) {
          matchedAreaRoots.push(entry.area_root);
        }
      }

      const nonRootAreas = matchedAreaRoots.filter((root) => root !== ".");
      if (matchedOwns.length === 0 && nonRootAreas.length === 0) {
        unownedTargets.push(target);
        continue;
      }

      const matchedScopes: Array<{
        label: string;
        broad: boolean;
      }> = [];

      for (const pattern of matchedOwns) {
        matchedScopes.push({
          label: `owns:${pattern}`,
          broad: isBroadFallbackOwnPattern(pattern, target, allOwns),
        });
      }
      for (const root of nonRootAreas) {
        matchedScopes.push({
          label: `area_root:${root}`,
          broad: isBroadFallbackAreaRoot(root, target, allOwns),
        });
      }

      if (
        matchedScopes.length > 0 &&
        matchedScopes.every((scope) => scope.broad)
      ) {
        const scopeKey = [...new Set(matchedScopes.map((scope) => scope.label))]
          .sort(compareUtf8Paths)
          .join(", ");
        const group = broadGroups.get(scopeKey) ?? [];
        group.push(target);
        broadGroups.set(scopeKey, group);
      }
    }

    if (unownedTargets.length > 0) {
      const sorted = [...new Set(unownedTargets)].sort(compareUtf8Paths);
      advisories.push({
        code: "unowned_target",
        targets: sorted,
        message: `${formatTargetPreview(sorted)} matched no owns patterns (or only root area "."); check whether an existing module/architecture Context should also own this path.`,
      });
    }

    for (const [scopeKey, rawTargets] of [...broadGroups.entries()].sort(
      ([left], [right]) => compareUtf8Paths(left, right),
    )) {
      const sorted = [...new Set(rawTargets)].sort(compareUtf8Paths);
      advisories.push({
        code: "broad_fallback_target",
        targets: sorted,
        message: `${formatTargetPreview(sorted)} fell back only to broad ownership (${scopeKey}) while narrower sibling owns exist; verify whether a module or architecture Context should also own this path.`,
      });
    }
  }

  return advisories;
}

export function summarizeOnDemandCatalogHealth(
  entries: readonly ContextHealthEntryLike[],
  resolveProbe: (probeTarget: string) => Array<{ path: string; bytes: number }>,
  options: OnDemandHealthOptions = {},
): DoctorOnDemandSummary {
  const fileBudget =
    options.on_demand_file_soft_budget_bytes ??
    DEFAULT_ON_DEMAND_FILE_SOFT_BUDGET_BYTES;
  const matchBudget =
    options.context_match_soft_budget_bytes ??
    DEFAULT_CONTEXT_MATCH_SOFT_BUDGET_BYTES;

  const registeredOnDemand = entries.filter(
    (entry) =>
      !entry.default &&
      entry.source !== "unregistered" &&
      entry.role !== "archive",
  );
  const archivedOnDemand = entries.filter(
    (entry) =>
      !entry.default &&
      entry.source !== "unregistered" &&
      entry.role === "archive",
  );
  const totalBytes = registeredOnDemand.reduce(
    (sum, entry) => sum + entry.bytes,
    0,
  );
  let largestFile: { path: string; bytes: number; est_tokens: number } | null =
    null;
  for (const entry of registeredOnDemand) {
    if (
      !largestFile ||
      entry.bytes > largestFile.bytes ||
      (entry.bytes === largestFile.bytes &&
        compareUtf8Paths(entry.path, largestFile.path) < 0)
    ) {
      largestFile = {
        path: entry.path,
        bytes: entry.bytes,
        est_tokens: entry.est_tokens,
      };
    }
  }

  const oversizedFiles: OversizedOnDemandFileFinding[] = entries
    .filter(
      (entry) =>
        !entry.default && entry.role !== "archive" && entry.bytes > fileBudget,
    )
    .map((entry) => ({
      path: entry.path,
      bytes: entry.bytes,
      est_tokens: entry.est_tokens,
      exceeds_single_read_window:
        entry.bytes >= SINGLE_READ_WINDOW_WARNING_BYTES,
      unregistered: entry.source === "unregistered",
      routing: entry.routing ?? null,
    }))
    .sort(
      (left, right) =>
        right.bytes - left.bytes || compareUtf8Paths(left.path, right.path),
    );

  const unownedConstraintNodes: UnownedConstraintNodeFinding[] = [];
  let unownedOperationalCount = 0;
  let topicOnlyCount = 0;
  const catchAllOwns: CatchAllOwnsFinding[] = [];
  const archiveWithOwns: ArchiveWithOwnsFinding[] = [];

  for (const entry of archivedOnDemand) {
    if (entry.owns.length > 0) {
      archiveWithOwns.push({
        path: entry.path,
        patterns: [...new Set(entry.owns)].sort(compareUtf8Paths),
      });
    }
  }

  for (const entry of registeredOnDemand) {
    if (entry.routing === "topic-only") {
      topicOnlyCount += 1;
    } else if (
      entry.source !== "area" &&
      entry.owns.length === 0 &&
      entry.role
    ) {
      if (OWNERSHIP_ADVISORY_ROLES.has(entry.role)) {
        unownedConstraintNodes.push({ path: entry.path, role: entry.role });
      } else if (OPERATIONAL_ON_DEMAND_ROLES.has(entry.role)) {
        unownedOperationalCount += 1;
      }
    }
    const catchAll = entry.owns.filter((pattern) =>
      isCatchAllOwnPattern(pattern),
    );
    if (catchAll.length > 0) {
      catchAllOwns.push({
        path: entry.path,
        patterns: [...new Set(catchAll)].sort(compareUtf8Paths),
      });
    }
  }

  unownedConstraintNodes.sort((left, right) =>
    compareUtf8Paths(left.path, right.path),
  );
  catchAllOwns.sort((left, right) => compareUtf8Paths(left.path, right.path));
  archiveWithOwns.sort((left, right) =>
    compareUtf8Paths(left.path, right.path),
  );

  const activeEntries = entries.filter((entry) => entry.role !== "archive");
  const probes = collectHealthProbeTargets(activeEntries);
  const byMatchedSet = new Map<
    string,
    {
      patterns: Set<string>;
      matchedPaths: string[];
      matchedFiles: OversizedMatchSetFileBreakdown[];
      totalBytes: number;
    }
  >();

  for (const probe of probes) {
    const matches = resolveProbe(probe.target);
    if (matches.length < 2) continue;
    const matchedTotal = matches.reduce((sum, item) => sum + item.bytes, 0);
    if (matchedTotal <= matchBudget) continue;
    const matchedPaths = matches
      .map((item) => item.path)
      .sort(compareUtf8Paths);
    const key = matchedPaths.join("\0");
    const existing = byMatchedSet.get(key);
    if (existing) {
      existing.patterns.add(probe.label);
    } else {
      const matchedFiles: OversizedMatchSetFileBreakdown[] = matches
        .map((item) => ({
          path: item.path,
          bytes: item.bytes,
          est_tokens: estimateTokens(item.bytes),
        }))
        .sort(
          (left, right) =>
            right.bytes - left.bytes || compareUtf8Paths(left.path, right.path),
        );
      byMatchedSet.set(key, {
        patterns: new Set([probe.label]),
        matchedPaths,
        matchedFiles,
        totalBytes: matchedTotal,
      });
    }
  }

  const oversizedMatchSets: OversizedMatchSetFinding[] = [
    ...byMatchedSet.values(),
  ]
    .map((group) => {
      const sortedPatterns = [...group.patterns].sort(compareUtf8Paths);
      return {
        representative_pattern: sortedPatterns[0],
        pattern_count: sortedPatterns.length,
        matched_paths: group.matchedPaths,
        matched_files: group.matchedFiles,
        total_bytes: group.totalBytes,
        total_est_tokens: estimateTokens(group.totalBytes),
      };
    })
    .sort(
      (left, right) =>
        right.total_bytes - left.total_bytes ||
        compareUtf8Paths(
          left.representative_pattern,
          right.representative_pattern,
        ),
    );

  const hotspotCounts = new Map<
    string,
    { bytes: number; est_tokens: number; count: number }
  >();
  for (const set of oversizedMatchSets) {
    for (const file of set.matched_files) {
      const current = hotspotCounts.get(file.path);
      if (current) {
        current.count += 1;
      } else {
        hotspotCounts.set(file.path, {
          bytes: file.bytes,
          est_tokens: file.est_tokens,
          count: 1,
        });
      }
    }
  }
  const sharedHotspotAncestors: SharedHotspotAncestorFinding[] = [
    ...hotspotCounts.entries(),
  ]
    .filter(([, meta]) => meta.count >= 2)
    .map(([filePath, meta]) => ({
      path: filePath,
      bytes: meta.bytes,
      est_tokens: meta.est_tokens,
      hotspot_count: meta.count,
    }))
    .sort(
      (left, right) =>
        right.hotspot_count - left.hotspot_count ||
        right.bytes - left.bytes ||
        compareUtf8Paths(left.path, right.path),
    );

  return {
    file_count: registeredOnDemand.length,
    archived_count: archivedOnDemand.length,
    topic_only_count: topicOnlyCount,
    total_bytes: totalBytes,
    total_est_tokens: estimateTokens(totalBytes),
    largest_file: largestFile,
    oversized_files: oversizedFiles,
    unowned_constraint_nodes: unownedConstraintNodes,
    unowned_operational_count: unownedOperationalCount,
    catch_all_owns: catchAllOwns,
    archive_with_owns: archiveWithOwns,
    stale_owns: [],
    oversized_match_sets: oversizedMatchSets,
    shared_hotspot_ancestors: sharedHotspotAncestors,
  };
}

export async function findStaleOwnsPatterns(
  projectRoot: string,
  entries: readonly ContextHealthEntryLike[],
): Promise<StaleOwnsFinding[]> {
  const rootResolved = path.resolve(projectRoot);
  let rootReal: string;
  try {
    rootReal = await realpath(rootResolved);
  } catch {
    return [];
  }
  const existenceCache = new Map<string, boolean>();
  const prefixExists = async (prefix: string): Promise<boolean> => {
    if (existenceCache.has(prefix)) return existenceCache.get(prefix)!;
    const candidate = path.resolve(rootResolved, ...prefix.split("/"));
    if (!isPathWithin(rootResolved, candidate)) {
      existenceCache.set(prefix, false);
      return false;
    }
    try {
      await lstat(candidate);
      const targetReal = await realpath(candidate);
      const valid = isPathWithin(rootReal, targetReal);
      existenceCache.set(prefix, valid);
      return valid;
    } catch {
      existenceCache.set(prefix, false);
      return false;
    }
  };

  const findings: StaleOwnsFinding[] = [];
  for (const entry of entries) {
    if (entry.source === "unregistered" || entry.role === "archive") continue;
    for (const rawPattern of entry.owns) {
      if (!isSafeProbePattern(rawPattern) || isCatchAllOwnPattern(rawPattern))
        continue;
      const prefix = staticOwnDirectoryPrefix(rawPattern);
      if (!prefix) continue;
      if (!(await prefixExists(prefix))) {
        findings.push({
          path: entry.path,
          pattern: rawPattern,
          missing_prefix: prefix,
        });
      }
    }
  }
  return findings.sort(
    (left, right) =>
      compareUtf8Paths(left.path, right.path) ||
      compareUtf8Paths(left.pattern, right.pattern),
  );
}

function collectHealthProbeTargets(
  entries: readonly ContextHealthEntryLike[],
): Array<{ label: string; target: string }> {
  const allOwns = collectAllNormalizedOwns(entries);
  const childPrefixOwners = new Set<string>();
  for (const own of allOwns) {
    const parts = own.split("/");
    for (let length = 1; length < parts.length; length += 1) {
      childPrefixOwners.add(parts.slice(0, length).join("/"));
    }
  }

  const probes: Array<{ label: string; target: string }> = [];
  const seen = new Set<string>();
  const addProbe = (label: string, target: string): void => {
    const key = `${label}\0${target}`;
    if (seen.has(key)) return;
    seen.add(key);
    probes.push({ label, target });
  };

  for (const entry of entries) {
    for (const rawPattern of entry.owns) {
      if (!isSafeProbePattern(rawPattern)) continue;
      const normalized = normalizeOwnPatternValue(rawPattern);
      const target = probeTargetForPattern(normalized, childPrefixOwners);
      addProbe(rawPattern, target);
    }
    if (entry.area_root && isSafeProbePattern(entry.area_root)) {
      const normalizedRoot = normalizeOwnPatternValue(entry.area_root);
      const target =
        normalizedRoot === "."
          ? "__ty_context_probe__"
          : `${normalizedRoot}/__ty_context_probe__`;
      addProbe(`area_root:${entry.area_root}`, target);
    }
  }

  return probes.sort(
    (left, right) =>
      compareUtf8Paths(left.label, right.label) ||
      compareUtf8Paths(left.target, right.target),
  );
}

function isSafeProbePattern(rawPattern: string): boolean {
  const trimmed = rawPattern.trim().replaceAll("\\", "/");
  if (
    !trimmed ||
    trimmed.includes("\0") ||
    trimmed.startsWith("/") ||
    /^[A-Za-z]:/u.test(trimmed)
  ) {
    return false;
  }
  return !trimmed.split("/").some((segment) => segment === "..");
}

function probeTargetForPattern(
  normalizedPattern: string,
  childPrefixOwners: ReadonlySet<string>,
): string {
  if (normalizedPattern === ".") return "__ty_context_probe__";
  if (normalizedPattern.includes("*") || normalizedPattern.includes("?")) {
    return normalizedPattern
      .split("/")
      .map((segment) => {
        if (segment === "**") return "__ty_context_probe__";
        return segment
          .replaceAll("*", "__ty_context_probe__")
          .replaceAll("?", "x");
      })
      .join("/");
  }
  const lastSegment = normalizedPattern.split("/").at(-1) ?? "";
  if (childPrefixOwners.has(normalizedPattern) || !lastSegment.includes(".")) {
    return `${normalizedPattern}/__ty_context_probe__`;
  }
  return normalizedPattern;
}

function collectAllNormalizedOwns(
  entries: readonly ContextHealthEntryLike[],
): string[] {
  const patterns: string[] = [];
  for (const entry of entries) {
    for (const pattern of entry.owns) {
      patterns.push(normalizeOwnPatternValue(pattern));
    }
  }
  return patterns;
}

function hasNarrowerChildOwn(
  dirPrefix: string,
  allNormalizedOwns: readonly string[],
): boolean {
  const childPrefix = `${dirPrefix}/`;
  return allNormalizedOwns.some((candidate) => {
    if (isCatchAllOwnPattern(candidate)) return false;
    if (!candidate.startsWith(childPrefix)) return false;
    const remainder = candidate.slice(childPrefix.length);
    return remainder !== "**" && remainder !== "*";
  });
}

function isNestedBeneathPrefix(dirPrefix: string, target: string): boolean {
  const prefix = `${dirPrefix}/`;
  if (!target.startsWith(prefix)) return false;
  const remainder = target.slice(prefix.length);
  return remainder.includes("/");
}

function isBroadFallbackOwnPattern(
  rawPattern: string,
  target: string,
  allNormalizedOwns: readonly string[],
): boolean {
  if (isCatchAllOwnPattern(rawPattern)) return true;
  const normalized = normalizeOwnPatternValue(rawPattern);
  const isSubtreeWildcard =
    normalized.endsWith("/**") ||
    (!normalized.includes("*") &&
      !normalized.includes("?") &&
      !(normalized.split("/").at(-1) ?? "").includes("."));
  if (!isSubtreeWildcard) return false;
  const dirPrefix = staticOwnDirectoryPrefix(normalized);
  if (!dirPrefix) return true;
  return (
    hasNarrowerChildOwn(dirPrefix, allNormalizedOwns) &&
    isNestedBeneathPrefix(dirPrefix, target)
  );
}

function isBroadFallbackAreaRoot(
  rawAreaRoot: string,
  target: string,
  allNormalizedOwns: readonly string[],
): boolean {
  const normalized = normalizeOwnPatternValue(rawAreaRoot);
  if (normalized === ".") return true;
  return (
    hasNarrowerChildOwn(normalized, allNormalizedOwns) &&
    isNestedBeneathPrefix(normalized, target)
  );
}

function matchAreaRoot(areaRoot: string, target: string): boolean {
  if (areaRoot === ".") return true;
  return (
    target === areaRoot ||
    target.startsWith(`${areaRoot}/`) ||
    areaRoot.startsWith(`${target}/`)
  );
}

function formatTargetPreview(targets: readonly string[]): string {
  if (targets.length <= 3) return targets.join(", ");
  return `${targets.slice(0, 3).join(", ")} (+${targets.length - 3} more)`;
}
