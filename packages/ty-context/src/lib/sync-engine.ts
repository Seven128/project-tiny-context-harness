import { readFile } from "node:fs/promises";
import { readConfig } from "./config.js";
import { CONTEXT_MANIFEST_PATH } from "./context-manifest.js";
import { loadContextCatalog } from "./context-catalog/catalog-load.js";
import { buildContextIndex } from "./context-catalog/catalog-index.js";
import {
  buildInlineIndexBlockWithStats,
  INLINE_INDEX_HEADROOM_WARNING_BYTES,
  INLINE_INDEX_MAX_AGENTS_BYTES,
  INLINE_INDEX_MAX_BLOCK_BYTES,
  type InlineIndexTier,
} from "./context-catalog/catalog-inline-index.js";
import type { ContextCatalog } from "./context-catalog/catalog-types.js";
import {
  AGENTS_BLOCK_MARKERS,
  INLINE_INDEX_BLOCK_MARKERS,
  MANAGED_BLOCK_START,
  MANAGED_BLOCK_END,
  type ManagedBlockMarkers,
} from "./managed-file.js";
import { packageAssetPath } from "./paths.js";
import { assertSupportedSchema } from "./schema-guard.js";
import { captureMutationFileState } from "./context-mutation/mutation-file-state.js";
import { assertNoUnfinishedContextMutation } from "./context-mutation/mutation-command-support.js";
import { withMaintenanceLock } from "./maintenance-lock.js";
import { writeMaintenanceText } from "./maintenance-write.js";
import type { InlineIndexMode } from "./types.js";

export interface SyncReport {
  changed: string[];
  skipped: string[];
  blocked: string[];
  notices?: string[];
}

export interface PrepareStartupOptions {
  inlineIndexMode?: InlineIndexMode;
  manifestOverride?: string;
}

export interface AgentsInlineIndexInspection {
  mode: InlineIndexMode;
  state:
    | "active"
    | "missing"
    | "stale"
    | "auto_disabled_cap"
    | "disabled"
    | "no_on_demand"
    | "invalid_markers";
  tier?: InlineIndexTier;
  deferred_operational_count?: number;
  block_bytes: number;
  agents_bytes: number;
  block_headroom_bytes?: number;
  agents_headroom_bytes?: number;
  detail?: string;
  warnings: string[];
}

export function emptySyncReport(): SyncReport {
  return { changed: [], skipped: [], blocked: [] };
}

export async function runSync(repository: string): Promise<SyncReport> {
  await assertSupportedSchema(repository, "sync");
  return withMaintenanceLock(repository, "sync", () =>
    syncStartupInstructions(repository),
  );
}

// Upgrade calls this while holding the same maintenance lock, after its own publication checks.
export async function syncStartupInstructions(
  repository: string,
): Promise<SyncReport> {
  await assertSupportedSchema(repository, "sync");
  await assertNoUnfinishedContextMutation(repository);
  const config = await readConfig(repository);
  const report = emptySyncReport();
  const unsupported = config.managed_files.filter(
    (file) => file.path !== "AGENTS.md" || file.strategy !== "merge-block",
  );
  if (unsupported.length) {
    report.blocked.push(
      "Unsupported managed entries require explicit upgrade/review: " +
        unsupported.map((x) => x.path).join(", "),
    );
    return report;
  }
  if (!config.managed_files.some((x) => x.path === "AGENTS.md")) {
    report.notices = [
      "Startup instructions are not managed by this configuration.",
    ];
    return report;
  }
  const {
    before,
    content: next,
    blocked,
    notices,
  } = await prepareStartupInstructions(repository, {
    inlineIndexMode: config.inline_index ?? "auto",
  });
  report.blocked.push(...blocked);
  if (notices.length > 0) {
    report.notices = [...(report.notices ?? []), ...notices];
  }
  if (next !== undefined) {
    const changed = await writeMaintenanceText(
      repository,
      "AGENTS.md",
      next,
      before,
    );
    (changed ? report.changed : report.skipped).push("AGENTS.md");
  }
  return report;
}

export async function prepareStartupInstructions(
  repository: string,
  options: PrepareStartupOptions = {},
) {
  const report = emptySyncReport();
  const notices: string[] = [];
  const before = await captureMutationFileState(repository, "AGENTS.md");
  const existing = before.bytes_base64
    ? Buffer.from(before.bytes_base64, "base64").toString("utf8")
    : "";
  const core = await readFile(
    packageAssetPath("agents", "AGENTS_CORE.md"),
    "utf8",
  );
  const managedFound = findManagedBlock(existing, AGENTS_BLOCK_MARKERS);
  const indexFound = findManagedBlock(existing, INLINE_INDEX_BLOCK_MARKERS);

  if (managedFound.status === "invalid") {
    report.blocked.push(`AGENTS.md: ${managedFound.reason}`);
  }
  if (indexFound.status === "invalid") {
    report.blocked.push(`AGENTS.md: inline index ${indexFound.reason}`);
  }
  if (
    managedFound.status === "found" &&
    indexFound.status === "found" &&
    blocksOverlap(managedFound, indexFound)
  ) {
    report.blocked.push(
      "AGENTS.md: managed block and inline index block markers overlap",
    );
  }
  if (report.blocked.length > 0) {
    return { before, content: undefined, blocked: report.blocked, notices };
  }

  const eol = detectPreferredLineEnding(existing, [managedFound, indexFound]);
  const normalizedCore = core.replace(/\r\n/gu, "\n").trim();
  const block = [MANAGED_BLOCK_START, normalizedCore, MANAGED_BLOCK_END]
    .join("\n")
    .replace(/\n/gu, eol);
  const afterManaged = mergeManagedBlock({
    existing,
    block,
    eol,
    found: managedFound,
    pathLabel: "AGENTS.md",
    insert: "append",
    report,
  });
  if (afterManaged === undefined) {
    return { before, content: undefined, blocked: report.blocked, notices };
  }

  let mode = options.inlineIndexMode;
  if (mode === undefined) {
    try {
      mode = (await readConfig(repository)).inline_index ?? "auto";
    } catch {
      mode = "auto";
    }
  }

  const inlineResult = await applyInlineIndexToAgents({
    repository,
    agentsContent: afterManaged,
    eol,
    mode,
    manifestOverride: options.manifestOverride,
  });
  notices.push(...inlineResult.notices);
  return {
    before,
    content: inlineResult.content,
    blocked: report.blocked,
    notices,
  };
}

export function inspectAgentsInlineIndex(input: {
  agentsContent: string;
  catalog: ContextCatalog;
  mode: InlineIndexMode;
}): AgentsInlineIndexInspection {
  const { agentsContent, catalog, mode } = input;
  const agentsBytes = Buffer.byteLength(agentsContent, "utf8");
  const managedFound = findManagedBlock(agentsContent, AGENTS_BLOCK_MARKERS);
  const indexFound = findManagedBlock(
    agentsContent,
    INLINE_INDEX_BLOCK_MARKERS,
  );

  if (indexFound.status === "invalid") {
    return {
      mode,
      state: "invalid_markers",
      block_bytes: 0,
      agents_bytes: agentsBytes,
      warnings: [
        `AGENTS.md has malformed inline Context map markers (${indexFound.reason}).`,
      ],
    };
  }
  if (
    managedFound.status === "found" &&
    indexFound.status === "found" &&
    blocksOverlap(managedFound, indexFound)
  ) {
    return {
      mode,
      state: "invalid_markers",
      block_bytes: 0,
      agents_bytes: agentsBytes,
      warnings: [
        "AGENTS.md managed block and inline Context map markers overlap.",
      ],
    };
  }

  const currentBlockBytes =
    indexFound.status === "found"
      ? Buffer.byteLength(
          agentsContent.slice(
            indexFound.startIndex,
            indexFound.endIndex + indexFound.markers.end.length,
          ),
          "utf8",
        )
      : 0;

  if (mode === "off") {
    return {
      mode,
      state: "disabled",
      block_bytes: currentBlockBytes,
      agents_bytes: agentsBytes,
      warnings:
        indexFound.status === "found"
          ? [
              "AGENTS.md still contains an inline Context map while inline_index is off; run ty-context sync to remove it.",
            ]
          : [],
    };
  }

  const eol = detectPreferredLineEnding(agentsContent, [
    managedFound,
    indexFound,
  ]);
  const index = buildContextIndex(catalog);
  const selected = selectInlineIndexTier({
    index,
    agentsContent,
    eol,
  });
  if (selected.status === "no_on_demand") {
    return {
      mode,
      state: "no_on_demand",
      block_bytes: currentBlockBytes,
      agents_bytes: agentsBytes,
      warnings:
        indexFound.status === "found"
          ? [
              "AGENTS.md still contains an inline Context map with no on-demand Context entries; run ty-context sync to clean it up.",
            ]
          : [],
    };
  }

  if (selected.status === "cap_exceeded") {
    const detail = `outline map ${selected.block_bytes} B, total AGENTS.md would be ${selected.agents_bytes} B (caps: ${INLINE_INDEX_MAX_BLOCK_BYTES} B map / ${INLINE_INDEX_MAX_AGENTS_BYTES} B AGENTS.md)`;
    return {
      mode,
      state: "auto_disabled_cap",
      block_bytes: currentBlockBytes,
      agents_bytes: agentsBytes,
      detail,
      warnings:
        indexFound.status === "found"
          ? [
              `AGENTS.md still contains an inline Context map that exceeds safety caps even after outline tier (${detail}); run ty-context sync to fall back to pure 3-layer lookup.`,
            ]
          : [],
    };
  }

  if (indexFound.status === "missing") {
    return {
      mode,
      state: "missing",
      tier: selected.tier,
      deferred_operational_count: selected.deferred_operational_count,
      block_bytes: 0,
      agents_bytes: agentsBytes,
      warnings: [
        "AGENTS.md is missing the synced inline Context map for project_context/context.toml; run ty-context sync.",
      ],
    };
  }

  const existingNormalized = agentsContent
    .slice(
      indexFound.startIndex,
      indexFound.endIndex + indexFound.markers.end.length,
    )
    .replace(/\r\n/gu, "\n");
  if (existingNormalized !== selected.block_lf) {
    return {
      mode,
      state: "stale",
      tier: selected.tier,
      deferred_operational_count: selected.deferred_operational_count,
      block_bytes: currentBlockBytes,
      agents_bytes: agentsBytes,
      warnings: [
        "AGENTS.md inline Context map is out of sync with project_context/context.toml; run ty-context sync.",
      ],
    };
  }

  const blockHeadroom = INLINE_INDEX_MAX_BLOCK_BYTES - currentBlockBytes;
  const agentsHeadroom = INLINE_INDEX_MAX_AGENTS_BYTES - agentsBytes;
  const headroomWarnings: string[] = [];
  if (
    blockHeadroom < INLINE_INDEX_HEADROOM_WARNING_BYTES ||
    agentsHeadroom < INLINE_INDEX_HEADROOM_WARNING_BYTES
  ) {
    const smallestCandidate =
      selected.tier !== "outline"
        ? buildInlineIndexBlockWithStats(index, eol, "outline")
        : null;
    const hasSmallerTier =
      smallestCandidate !== null &&
      Buffer.byteLength(smallestCandidate.block, "utf8") < currentBlockBytes;
    const nextAction = hasSmallerTier
      ? "further growth will step down to a more compact tier (core/compact/outline) before falling back to pure 3-layer lookup"
      : "trim verbose summaries/user prose or prepare for automatic pure 3-layer fallback";
    headroomWarnings.push(
      `AGENTS.md inline Context map (tier=${selected.tier}) is nearing its safety cap (map ${currentBlockBytes}/${INLINE_INDEX_MAX_BLOCK_BYTES} B, ${blockHeadroom} B left; AGENTS.md ${agentsBytes}/${INLINE_INDEX_MAX_AGENTS_BYTES} B, ${agentsHeadroom} B left); ${nextAction}.`,
    );
  }

  return {
    mode,
    state: "active",
    tier: selected.tier,
    deferred_operational_count: selected.deferred_operational_count,
    block_bytes: currentBlockBytes,
    agents_bytes: agentsBytes,
    block_headroom_bytes: blockHeadroom,
    agents_headroom_bytes: agentsHeadroom,
    warnings: headroomWarnings,
  };
}

async function applyInlineIndexToAgents(input: {
  repository: string;
  agentsContent: string;
  eol: "\r\n" | "\n";
  mode: InlineIndexMode;
  manifestOverride?: string;
}): Promise<{ content: string; notices: string[] }> {
  const { repository, agentsContent, eol, mode, manifestOverride } = input;
  if (mode === "off") {
    return {
      content: removeInlineIndexBlock(agentsContent, eol),
      notices: [],
    };
  }

  let catalog: ContextCatalog;
  try {
    catalog = await loadContextCatalog(
      repository,
      manifestOverride !== undefined
        ? {
            file_overrides: new Map([
              [CONTEXT_MANIFEST_PATH, Buffer.from(manifestOverride, "utf8")],
            ]),
          }
        : {},
    );
  } catch {
    return {
      content: agentsContent,
      notices: [
        "Inline Context map skipped because project_context/context.toml could not be loaded; fix it and re-run sync.",
      ],
    };
  }

  const fatalManifestError = catalog.diagnostics.some(
    (entry) =>
      entry.code === "context_manifest_parse" ||
      entry.code === "context_manifest_missing",
  );
  if (!catalog.manifest || fatalManifestError) {
    return {
      content: agentsContent,
      notices: [
        "Inline Context map skipped because project_context/context.toml is missing or invalid; fix it and re-run sync.",
      ],
    };
  }

  const index = buildContextIndex(catalog);
  const selected = selectInlineIndexTier({
    index,
    agentsContent,
    eol,
  });
  if (selected.status === "no_on_demand") {
    return {
      content: removeInlineIndexBlock(agentsContent, eol),
      notices: [],
    };
  }

  if (selected.status === "cap_exceeded") {
    return {
      content: removeInlineIndexBlock(agentsContent, eol),
      notices: [
        `Inline Context map omitted (${selected.block_bytes} B outline map; total AGENTS.md would be ${selected.agents_bytes} B, exceeding ${INLINE_INDEX_MAX_BLOCK_BYTES} B map / ${INLINE_INDEX_MAX_AGENTS_BYTES} B AGENTS.md safety cap even after core/compact/outline tier degradation). Falling back to 3-layer context.toml / context for lookup.`,
      ],
    };
  }

  const notices: string[] = [];
  if (selected.tier !== "full") {
    const deferredDetail =
      selected.deferred_operational_count > 0
        ? `; ${selected.deferred_operational_count} unowned verification/deployment runbooks deferred to context.toml`
        : "";
    const tierGoal =
      selected.tier === "outline"
        ? "preserving coarse directory signposts for 3-layer lookup"
        : "keeping owns-anchored and cross-cutting owners in 2-layer lookup";
    notices.push(
      `Inline Context map stepped down to ${selected.tier} tier (${selected.block_bytes} B map, ${selected.agents_bytes} B total AGENTS.md${deferredDetail}) to stay within the ${INLINE_INDEX_MAX_BLOCK_BYTES} B map / ${INLINE_INDEX_MAX_AGENTS_BYTES} B AGENTS.md caps while ${tierGoal}.`,
    );
  }

  return { content: selected.candidate, notices };
}

type InlineIndexTierSelection =
  | { status: "no_on_demand" }
  | {
      status: "fit";
      tier: InlineIndexTier;
      block: string;
      block_lf: string;
      candidate: string;
      block_bytes: number;
      agents_bytes: number;
      deferred_operational_count: number;
    }
  | {
      status: "cap_exceeded";
      block_bytes: number;
      agents_bytes: number;
    };

function selectInlineIndexTier(input: {
  index: ReturnType<typeof buildContextIndex>;
  agentsContent: string;
  eol: "\r\n" | "\n";
}): InlineIndexTierSelection {
  const tiers: InlineIndexTier[] = ["full", "core", "compact", "outline"];
  let lastBlockBytes = 0;
  let lastAgentsBytes = 0;
  let previousBlockLf: string | null = null;

  for (const tier of tiers) {
    const rendered = buildInlineIndexBlockWithStats(
      input.index,
      input.eol,
      tier,
    );
    if (rendered === null) return { status: "no_on_demand" };
    if (tier !== "full" && rendered.block_lf === previousBlockLf) {
      continue;
    }
    previousBlockLf = rendered.block_lf;
    const candidate = upsertInlineIndexBlock(
      input.agentsContent,
      rendered.block,
      input.eol,
    );
    const blockBytes = Buffer.byteLength(rendered.block, "utf8");
    const agentsBytes = Buffer.byteLength(candidate, "utf8");
    lastBlockBytes = blockBytes;
    lastAgentsBytes = agentsBytes;
    if (
      blockBytes <= INLINE_INDEX_MAX_BLOCK_BYTES &&
      agentsBytes <= INLINE_INDEX_MAX_AGENTS_BYTES
    ) {
      return {
        status: "fit",
        tier,
        block: rendered.block,
        block_lf: rendered.block_lf,
        candidate,
        block_bytes: blockBytes,
        agents_bytes: agentsBytes,
        deferred_operational_count: rendered.deferred_operational_count,
      };
    }
  }

  return {
    status: "cap_exceeded",
    block_bytes: lastBlockBytes,
    agents_bytes: lastAgentsBytes,
  };
}

function upsertInlineIndexBlock(
  text: string,
  indexBlock: string,
  eol: "\r\n" | "\n",
): string {
  const existingIndex = findManagedBlock(text, INLINE_INDEX_BLOCK_MARKERS);
  if (existingIndex.status === "found") {
    const before = text.slice(0, existingIndex.startIndex);
    const rawAfter = text.slice(
      existingIndex.endIndex + existingIndex.markers.end.length,
    );
    const after = /^[ \t\r\n]*$/u.test(rawAfter)
      ? rawAfter.replace(/\r?\n/gu, eol)
      : rawAfter;
    return `${before}${indexBlock}${after}`;
  }

  const managed = findManagedBlock(text, AGENTS_BLOCK_MARKERS);
  if (managed.status === "found") {
    const insertAt = managed.endIndex + managed.markers.end.length;
    const before = text.slice(0, insertAt);
    const rawAfter = text.slice(insertAt);
    if (/^[ \t\r\n]*$/u.test(rawAfter)) {
      return `${before}${eol}${eol}${indexBlock}${eol}`;
    }
    return `${before}${eol}${eol}${indexBlock}${eol}${eol}${rawAfter.replace(/^(?:\r?\n)+/u, "")}`;
  }

  if (!text.trim()) {
    return `${indexBlock}${eol}`;
  }
  return `${text.trimEnd()}${eol}${eol}${indexBlock}${eol}`;
}

function removeInlineIndexBlock(text: string, eol: "\r\n" | "\n"): string {
  const existingIndex = findManagedBlock(text, INLINE_INDEX_BLOCK_MARKERS);
  if (existingIndex.status !== "found") return text;
  const before = text.slice(0, existingIndex.startIndex);
  const after = text.slice(
    existingIndex.endIndex + existingIndex.markers.end.length,
  );
  const beforeBlank = /^[ \t\r\n]*$/u.test(before);
  const afterBlank = /^[ \t\r\n]*$/u.test(after);
  if (beforeBlank && afterBlank) return "";
  if (afterBlank) {
    return `${before.replace(/[ \t\r\n]+$/u, "")}${eol}`;
  }
  if (beforeBlank) {
    return after.replace(/^(?:\r?\n)+/u, "");
  }
  return `${before.replace(/[ \t\r\n]+$/u, "")}${eol}${eol}${after.replace(/^(?:\r?\n)+/u, "")}`;
}

function detectPreferredLineEnding(
  existing: string,
  foundBlocks: ManagedBlockSearchResult[],
): "\r\n" | "\n" {
  if (!existing) return "\n";
  // Prefer line endings from user-owned prose outside managed blocks so previously
  // mixed files (e.g., CRLF user text + LF managed block) self-heal cleanly.
  const spans = foundBlocks
    .filter(
      (
        entry,
      ): entry is Extract<ManagedBlockSearchResult, { status: "found" }> =>
        entry.status === "found",
    )
    .sort((left, right) => left.startIndex - right.startIndex);
  if (spans.length > 0) {
    let cursor = 0;
    let outside = "";
    for (const span of spans) {
      if (span.startIndex > cursor) {
        outside += existing.slice(cursor, span.startIndex);
      }
      cursor = Math.max(cursor, span.endIndex + span.markers.end.length);
    }
    if (cursor < existing.length) {
      outside += existing.slice(cursor);
    }
    const outsideCounts = countLineEndings(outside);
    if (outsideCounts.crlf + outsideCounts.lf > 0) {
      return outsideCounts.crlf >= outsideCounts.lf && outsideCounts.crlf > 0
        ? "\r\n"
        : "\n";
    }
  }
  const counts = countLineEndings(existing);
  return counts.crlf >= counts.lf && counts.crlf > 0 ? "\r\n" : "\n";
}

function countLineEndings(text: string): { crlf: number; lf: number } {
  let crlf = 0;
  let lf = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      if (index > 0 && text.charCodeAt(index - 1) === 13) crlf += 1;
      else lf += 1;
    }
  }
  return { crlf, lf };
}

function blocksOverlap(
  left: Extract<ManagedBlockSearchResult, { status: "found" }>,
  right: Extract<ManagedBlockSearchResult, { status: "found" }>,
): boolean {
  const leftEnd = left.endIndex + left.markers.end.length;
  const rightEnd = right.endIndex + right.markers.end.length;
  return left.startIndex < rightEnd && right.startIndex < leftEnd;
}

function mergeManagedBlock(options: {
  existing: string;
  block: string;
  eol: "\r\n" | "\n";
  found: ManagedBlockSearchResult;
  pathLabel: string;
  insert: "append" | "prepend";
  report: SyncReport;
}): string | undefined {
  const { existing, block, eol, found, pathLabel, insert, report } = options;

  if (found.status === "invalid") {
    report.blocked.push(`${pathLabel}: ${found.reason}`);
    return undefined;
  }
  if (found.status === "found") {
    const before = existing.slice(0, found.startIndex);
    const rawAfter = existing.slice(found.endIndex + found.markers.end.length);
    const after = /^[ \t\r\n]*$/u.test(rawAfter)
      ? rawAfter.replace(/\r?\n/gu, eol)
      : rawAfter;
    return `${before}${block}${after}`;
  }
  if (!existing.trim()) {
    return `${block}${eol}`;
  }
  if (insert === "prepend") {
    return `${block}${eol}${eol}${existing}`;
  }
  return `${existing.trimEnd()}${eol}${eol}${block}${eol}`;
}

type ManagedBlockSearchResult =
  | {
      status: "found";
      markers: ManagedBlockMarkers;
      startIndex: number;
      endIndex: number;
    }
  | { status: "missing" }
  | { status: "invalid"; reason: string };

function findManagedBlock(
  existing: string,
  markersList: ManagedBlockMarkers[],
): ManagedBlockSearchResult {
  const matches: Array<{
    markers: ManagedBlockMarkers;
    startIndex: number;
    endIndex: number;
  }> = [];

  for (const markers of markersList) {
    const startIndex = existing.indexOf(markers.start);
    const endIndex = existing.indexOf(markers.end);
    const hasStart = startIndex >= 0;
    const hasEnd = endIndex >= 0;

    if (!hasStart && !hasEnd) {
      continue;
    }
    if (hasStart !== hasEnd || endIndex < startIndex) {
      return { status: "invalid", reason: "incomplete managed block markers" };
    }
    if (
      existing.indexOf(markers.start, startIndex + markers.start.length) >= 0 ||
      existing.indexOf(markers.end, endIndex + markers.end.length) >= 0
    ) {
      return { status: "invalid", reason: "duplicate managed block markers" };
    }
    matches.push({ markers, startIndex, endIndex });
  }

  if (matches.length > 1) {
    return {
      status: "invalid",
      reason: "conflicting managed block marker namespaces",
    };
  }
  return matches[0]
    ? { status: "found", ...matches[0] }
    : { status: "missing" };
}
