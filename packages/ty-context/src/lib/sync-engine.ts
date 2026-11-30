import { readFile } from "node:fs/promises";
import { readConfig } from "./config.js";
import {
  AGENTS_BLOCK_MARKERS,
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

export interface SyncReport {
  changed: string[];
  skipped: string[];
  blocked: string[];
  notices?: string[];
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
  } = await prepareStartupInstructions(repository);
  report.blocked.push(...blocked);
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
export async function prepareStartupInstructions(repository: string) {
  const report = emptySyncReport();
  const before = await captureMutationFileState(repository, "AGENTS.md");
  const existing = before.bytes_base64
    ? Buffer.from(before.bytes_base64, "base64").toString("utf8")
    : "";
  const core = await readFile(
    packageAssetPath("agents", "AGENTS_CORE.md"),
    "utf8",
  );
  const found = findManagedBlock(existing, AGENTS_BLOCK_MARKERS);
  const eol = detectPreferredLineEnding(existing, found);
  const normalizedCore = core.replace(/\r\n/gu, "\n").trim();
  const block = [MANAGED_BLOCK_START, normalizedCore, MANAGED_BLOCK_END]
    .join("\n")
    .replace(/\n/gu, eol);
  const next = mergeManagedBlock({
    existing,
    block,
    eol,
    found,
    pathLabel: "AGENTS.md",
    insert: "append",
    report,
  });
  return { before, content: next, blocked: report.blocked };
}

function detectPreferredLineEnding(
  existing: string,
  found: ManagedBlockSearchResult,
): "\r\n" | "\n" {
  if (!existing) return "\n";
  // Prefer line endings from user-owned prose outside the managed block so previously
  // mixed files (e.g., CRLF user text + LF managed block) self-heal cleanly.
  if (found.status === "found") {
    const outside =
      existing.slice(0, found.startIndex) +
      existing.slice(found.endIndex + found.markers.end.length);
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
