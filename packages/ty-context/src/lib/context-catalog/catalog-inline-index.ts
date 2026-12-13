import type { ContextIndexEntry, ContextIndexResult } from "./catalog-index.js";
import {
  isCatchAllOwnPattern,
  OPERATIONAL_ON_DEMAND_ROLES,
  staticOwnDirectoryPrefix,
} from "./catalog-health.js";
import { compareUtf8Paths } from "./catalog-paths.js";
import {
  INLINE_INDEX_BLOCK_END,
  INLINE_INDEX_BLOCK_START,
} from "../managed-file.js";

export type InlineIndexTier = "full" | "core" | "compact" | "outline";

export const INLINE_INDEX_MAX_AGENTS_BYTES = 20_000;
export const INLINE_INDEX_MAX_BLOCK_BYTES = 12_000;
export const INLINE_INDEX_HEADROOM_WARNING_BYTES = 1_024;
export const INLINE_INDEX_COMPACT_DESCRIPTION_MAX_CHARS = 72;

export interface RenderedInlineIndexBlock {
  tier: InlineIndexTier;
  block: string;
  block_lf: string;
  deferred_operational_count: number;
}

export function renderInlineContextMapMarkdown(
  index: ContextIndexResult,
  tier: InlineIndexTier = "full",
): string | null {
  const rendered = renderInlineContextMapWithStats(index, tier);
  return rendered ? rendered.body : null;
}

export function renderInlineContextMapWithStats(
  index: ContextIndexResult,
  tier: InlineIndexTier = "full",
): { body: string; deferred_operational_count: number } | null {
  const onDemand = index.entries.filter(
    (entry) =>
      !entry.default &&
      entry.source !== "unregistered" &&
      entry.role !== "archive",
  );
  if (onDemand.length === 0) return null;

  if (tier === "outline") {
    return renderOutlineContextMapWithStats(index, onDemand);
  }

  const deferOperational = tier === "core" || tier === "compact";
  const included: ContextIndexEntry[] = [];
  const deferredOperational: ContextIndexEntry[] = [];
  for (const entry of onDemand) {
    if (deferOperational && isDeferrableOperationalRunbook(entry)) {
      deferredOperational.push(entry);
    } else {
      included.push(entry);
    }
  }

  const defaults = index.entries.filter((entry) => entry.default);
  const heading =
    tier === "full"
      ? "## Context Map (`project_context/context.toml`)"
      : `## Context Map (\`project_context/context.toml\`, ${tier} tier)`;
  const lines: string[] = [
    heading,
    "",
    "All paths are under `project_context/`. Read defaults first, then open only the on-demand owners matching your edited paths or topic (`ty-context context for --git-diff` checks batch changes).",
    "",
  ];

  if (defaults.length > 0) {
    const formattedDefaults = defaults.map(formatDefaultItem).join(", ");
    lines.push(`- Defaults: ${formattedDefaults}`);
  }

  const maxDescriptionChars =
    tier === "compact" ? INLINE_INDEX_COMPACT_DESCRIPTION_MAX_CHARS : undefined;
  for (const entry of included) {
    lines.push(`- ${formatOnDemandItem(entry, maxDescriptionChars)}`);
  }

  if (deferredOperational.length > 0) {
    lines.push(formatDeferredOperationalLine(deferredOperational));
  }

  return {
    body: lines.join("\n"),
    deferred_operational_count: deferredOperational.length,
  };
}

function renderOutlineContextMapWithStats(
  index: ContextIndexResult,
  onDemand: readonly ContextIndexEntry[],
): { body: string; deferred_operational_count: number } {
  const defaults = index.entries.filter((entry) => entry.default);
  const areas = onDemand.filter(
    (entry) => entry.area_root !== null && entry.owns.length === 0,
  );
  const owned = onDemand.filter((entry) => entry.owns.length > 0);
  const deferredOperational = onDemand.filter(isDeferrableOperationalRunbook);
  const crossCutting = onDemand.filter(
    (entry) =>
      entry.owns.length === 0 &&
      entry.area_root === null &&
      !isDeferrableOperationalRunbook(entry),
  );

  const lines: string[] = [
    "## Context Map (`project_context/context.toml`, outline tier)",
    "",
    "File-level map exceeds the 12 KB / 20 KB inline cap. All paths are under `project_context/`. Read defaults first, then run `ty-context context for <path>` (or `--git-diff`) or inspect `project_context/context.toml` for exact module owners.",
    "",
  ];

  if (defaults.length > 0) {
    lines.push(`- Defaults: ${defaults.map(formatDefaultItem).join(", ")}`);
  }
  if (areas.length > 0) {
    lines.push(`- Areas: ${areas.map(formatDefaultItem).join(", ")}`);
  }
  if (owned.length > 0) {
    const buckets = summarizeOwnedCodeBuckets(owned);
    lines.push(
      `- Owned code areas (\`owns\`): ${buckets.map((bucket) => `\`${bucket.label}\` (${bucket.count} ${bucket.count === 1 ? "doc" : "docs"})`).join(", ")}`,
    );
  }
  if (crossCutting.length > 0) {
    const maxListed = 20;
    const listed = crossCutting
      .slice(0, maxListed)
      .map((entry) => `\`${shortContextPath(entry.path)}\``);
    const overflow =
      crossCutting.length > maxListed
        ? `, +${crossCutting.length - maxListed} more in \`context.toml\``
        : "";
    lines.push(
      `- Cross-cutting / topic docs (${crossCutting.length}): ${listed.join(", ")}${overflow}`,
    );
  }
  if (deferredOperational.length > 0) {
    lines.push(formatDeferredOperationalLine(deferredOperational));
  }

  return {
    body: lines.join("\n"),
    deferred_operational_count: deferredOperational.length,
  };
}

function formatDeferredOperationalLine(
  deferredOperational: readonly ContextIndexEntry[],
): string {
  const count = deferredOperational.length;
  const folders = summarizeDeferredRunbookFolders(deferredOperational);
  const locationNote =
    folders.length > 0
      ? ` under ${folders.map((f) => `\`${f}\``).join(", ")}`
      : "";
  return `- Operational runbooks (${count} verification/deployment ${count === 1 ? "doc" : "docs"} without owns${locationNote}): inspect \`project_context/context.toml\` or run \`ty-context context for --query <topic>\``;
}

function summarizeDeferredRunbookFolders(
  entries: readonly ContextIndexEntry[],
): string[] {
  const shortPaths = entries.map((entry) => shortContextPath(entry.path));
  const nestedDirPrefixes = new Set<string>();
  for (const shortPath of shortPaths) {
    const parts = shortPath.split("/");
    for (let depth = 1; depth < parts.length; depth += 1) {
      nestedDirPrefixes.add(parts.slice(0, depth).join("/"));
    }
  }

  const dirs = new Set<string>();
  const rootFiles = new Set<string>();
  for (const shortPath of shortPaths) {
    const stem = shortPath.replace(/\.md$/iu, "");
    if (nestedDirPrefixes.has(stem)) {
      dirs.add(stem);
      continue;
    }
    const slash = shortPath.lastIndexOf("/");
    if (slash > 0) {
      dirs.add(shortPath.slice(0, slash));
    } else {
      rootFiles.add(shortPath);
    }
  }

  const collapsedDirs = [...dirs]
    .filter((candidate) => {
      const parts = candidate.split("/");
      for (let depth = 1; depth < parts.length; depth += 1) {
        if (dirs.has(parts.slice(0, depth).join("/"))) return false;
      }
      return true;
    })
    .sort(compareUtf8Paths)
    .map((dir) => `${dir}/**`);

  return [...collapsedDirs, ...[...rootFiles].sort(compareUtf8Paths)];
}

function summarizeOwnedCodeBuckets(
  entries: readonly ContextIndexEntry[],
): Array<{ label: string; count: number }> {
  const twoSegDocs = new Map<string, Set<string>>();
  const subBucketsByTop = new Map<string, Set<string>>();

  for (const entry of entries) {
    for (const rawPattern of entry.owns) {
      let bucketKey = ".";
      if (!isCatchAllOwnPattern(rawPattern)) {
        const prefix = staticOwnDirectoryPrefix(rawPattern);
        if (prefix) {
          const segments = prefix.split("/");
          bucketKey =
            segments.length >= 2
              ? `${segments[0]}/${segments[1]}`
              : segments[0];
        }
      }
      let docs = twoSegDocs.get(bucketKey);
      if (!docs) {
        docs = new Set<string>();
        twoSegDocs.set(bucketKey, docs);
      }
      docs.add(entry.path);
      const top = bucketKey.split("/")[0];
      if (bucketKey.includes("/")) {
        let subs = subBucketsByTop.get(top);
        if (!subs) {
          subs = new Set<string>();
          subBucketsByTop.set(top, subs);
        }
        subs.add(bucketKey);
      }
    }
  }

  const merged = new Map<string, Set<string>>();
  for (const [bucketKey, docs] of twoSegDocs) {
    const top = bucketKey.split("/")[0];
    const shouldCollapseToTop =
      bucketKey.includes("/") && (subBucketsByTop.get(top)?.size ?? 0) >= 3;
    const finalKey = shouldCollapseToTop ? top : bucketKey;
    let target = merged.get(finalKey);
    if (!target) {
      target = new Set<string>();
      merged.set(finalKey, target);
    }
    for (const docPath of docs) target.add(docPath);
  }

  return [...merged.entries()]
    .map(([key, docs]) => ({
      label: key === "." ? "." : `${key}/**`,
      count: docs.size,
    }))
    .sort(
      (left, right) =>
        right.count - left.count || compareUtf8Paths(left.label, right.label),
    );
}

export function buildInlineIndexBlock(
  index: ContextIndexResult,
  eol: "\r\n" | "\n",
  tier: InlineIndexTier = "full",
): string | null {
  const rendered = buildInlineIndexBlockWithStats(index, eol, tier);
  return rendered ? rendered.block : null;
}

export function buildInlineIndexBlockWithStats(
  index: ContextIndexResult,
  eol: "\r\n" | "\n",
  tier: InlineIndexTier = "full",
): RenderedInlineIndexBlock | null {
  const rendered = renderInlineContextMapWithStats(index, tier);
  if (rendered === null) return null;
  const blockLf = [
    INLINE_INDEX_BLOCK_START,
    rendered.body,
    INLINE_INDEX_BLOCK_END,
  ].join("\n");
  return {
    tier,
    block: eol === "\n" ? blockLf : blockLf.replace(/\n/gu, eol),
    block_lf: blockLf,
    deferred_operational_count: rendered.deferred_operational_count,
  };
}

export function isDeferrableOperationalRunbook(
  entry: ContextIndexEntry,
): boolean {
  return (
    entry.owns.length === 0 &&
    entry.area_root === null &&
    entry.routing !== "topic-only" &&
    entry.role !== null &&
    OPERATIONAL_ON_DEMAND_ROLES.has(entry.role)
  );
}

function formatDefaultItem(entry: ContextIndexEntry): string {
  const shortPath = shortContextPath(entry.path);
  if (entry.area_root) {
    return `\`${shortPath}\` (\`${sanitizeInlineText(entry.area_root)}\`)`;
  }
  return `\`${shortPath}\``;
}

function formatOnDemandItem(
  entry: ContextIndexEntry,
  maxDescriptionChars?: number,
): string {
  const shortPath = shortContextPath(entry.path);
  let scopePart = "";
  if (entry.owns.length > 0) {
    const folded = foldOwnsPatterns(entry.owns.map(sanitizeInlineText));
    scopePart = ` [owns: ${folded.join(", ")}]`;
  } else if (entry.area_root) {
    scopePart = ` [area: ${sanitizeInlineText(entry.area_root)}]`;
  } else if (entry.routing === "topic-only") {
    scopePart = entry.role
      ? ` [topic; ${sanitizeInlineText(entry.role)}]`
      : " [topic]";
  } else if (entry.role) {
    scopePart = ` [${sanitizeInlineText(entry.role)}]`;
  }

  const rawDescription = entry.summary ?? entry.read_when;
  let descriptionPart = "";
  if (rawDescription) {
    const cleaned = sanitizeInlineText(rawDescription);
    if (cleaned) {
      descriptionPart = ` — ${truncateDescription(cleaned, maxDescriptionChars)}`;
    }
  } else if (entry.triggers.length > 0) {
    const triggers = entry.triggers
      .slice(0, 4)
      .map(sanitizeInlineText)
      .filter(Boolean);
    if (triggers.length > 0) {
      descriptionPart = ` — ${truncateDescription(`triggers: ${triggers.join(", ")}`, maxDescriptionChars)}`;
    }
  }

  return `\`${shortPath}\`${scopePart}${descriptionPart}`;
}

function truncateDescription(
  value: string,
  maxChars: number | undefined,
): string {
  if (maxChars === undefined) return value;
  const points = Array.from(value);
  if (points.length <= maxChars) return value;
  const slice = points.slice(0, maxChars - 1).join("");
  const lastSpace = slice.lastIndexOf(" ");
  const trimmed =
    lastSpace >= Math.floor(maxChars * 0.6)
      ? slice.slice(0, lastSpace).replace(/[,;:\s]+$/u, "")
      : slice.replace(/[,;:\s]+$/u, "");
  return `${trimmed || slice}…`;
}

export function foldOwnsPatterns(patterns: readonly string[]): string[] {
  if (patterns.length <= 1) return [...patterns];
  const foldable: string[] = [];
  const passthrough: string[] = [];
  for (const pattern of patterns) {
    if (
      !pattern ||
      pattern.includes("{") ||
      pattern.includes("}") ||
      pattern.includes(",") ||
      /\s/u.test(pattern)
    ) {
      passthrough.push(pattern);
    } else {
      foldable.push(pattern);
    }
  }
  if (foldable.length <= 1) return [...patterns];

  const byFirstSegment = new Map<string, string[][]>();
  const groupOrder: string[] = [];
  for (const pattern of foldable) {
    const segments = pattern.split("/");
    const head = segments.length > 1 ? segments[0] : `\0${pattern}`;
    if (!byFirstSegment.has(head)) {
      byFirstSegment.set(head, []);
      groupOrder.push(head);
    }
    byFirstSegment.get(head)!.push(segments);
  }

  const folded: string[] = [];
  for (const head of groupOrder) {
    const group = byFirstSegment.get(head)!;
    folded.push(...foldSegmentGroup(group));
  }
  return [...folded, ...passthrough];
}

function foldSegmentGroup(group: string[][]): string[] {
  if (group.length <= 1) return group.map((segments) => segments.join("/"));
  const raw = group.map((segments) => segments.join("/"));
  const rawBytes = Buffer.byteLength(raw.join(", "), "utf8");

  const prefixLen = commonLeadingSegments(group);
  const direct = foldFlatSingleBrace(group, prefixLen);

  let splitCandidate: string[] | null = null;
  if (prefixLen > 0) {
    const buckets = new Map<string, string[][]>();
    const order: string[] = [];
    for (const segments of group) {
      const key =
        prefixLen < segments.length ? segments[prefixLen] : "\0__exact__";
      if (!buckets.has(key)) {
        buckets.set(key, []);
        order.push(key);
      }
      buckets.get(key)!.push(segments);
    }
    if (order.length >= 2) {
      const subResults: string[] = [];
      for (const key of order) {
        subResults.push(...foldSegmentGroup(buckets.get(key)!));
      }
      splitCandidate = subResults;
    }
  }

  let best = raw;
  let bestBytes = rawBytes;
  if (direct !== null) {
    const directBytes = Buffer.byteLength(direct, "utf8");
    if (directBytes < bestBytes) {
      best = [direct];
      bestBytes = directBytes;
    }
  }
  if (splitCandidate !== null) {
    const splitBytes = Buffer.byteLength(splitCandidate.join(", "), "utf8");
    if (splitBytes < bestBytes) {
      best = splitCandidate;
      bestBytes = splitBytes;
    }
  }
  return best;
}

function commonLeadingSegments(group: string[][]): number {
  const minLen = Math.min(...group.map((segments) => segments.length));
  let prefixLen = 0;
  while (prefixLen < minLen) {
    const candidate = group[0][prefixLen];
    if (group.every((segments) => segments[prefixLen] === candidate)) {
      prefixLen += 1;
    } else {
      break;
    }
  }
  return prefixLen;
}

function foldFlatSingleBrace(
  group: string[][],
  prefixLen: number,
): string | null {
  if (prefixLen === 0) return null;
  const remainders = group.map((segments) => segments.slice(prefixLen));
  if (remainders.some((segments) => segments.length === 0)) return null;

  let suffix = "";
  const allEndWithGlobstar = remainders.every(
    (segments) => segments.length >= 2 && segments.at(-1) === "**",
  );
  const bodySegments = allEndWithGlobstar
    ? remainders.map((segments) => segments.slice(0, -1))
    : remainders;
  if (allEndWithGlobstar) suffix = "/**";

  const prefix = group[0].slice(0, prefixLen).join("/");
  const alternatives = bodySegments.map((segments) => segments.join("/"));
  return `${prefix}/{${alternatives.join(",")}}${suffix}`;
}

function shortContextPath(contextPath: string): string {
  return contextPath.startsWith("project_context/")
    ? contextPath.slice("project_context/".length)
    : contextPath;
}

function sanitizeInlineText(value: string): string {
  return value
    .replaceAll("<!--", "&lt;!--")
    .replaceAll("-->", "--&gt;")
    .replace(/\s+/gu, " ")
    .trim();
}
