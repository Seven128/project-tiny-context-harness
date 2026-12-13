import type { ContextIndexEntry, ContextIndexResult } from "./catalog-index.js";
import {
  INLINE_INDEX_BLOCK_END,
  INLINE_INDEX_BLOCK_START,
} from "../managed-file.js";

export const INLINE_INDEX_MAX_AGENTS_BYTES = 20_000;
export const INLINE_INDEX_MAX_BLOCK_BYTES = 12_000;

export function renderInlineContextMapMarkdown(
  index: ContextIndexResult,
): string | null {
  const onDemand = index.entries.filter(
    (entry) =>
      !entry.default &&
      entry.source !== "unregistered" &&
      entry.role !== "archive",
  );
  if (onDemand.length === 0) return null;

  const defaults = index.entries.filter((entry) => entry.default);
  const lines: string[] = [
    "## Context Map (`project_context/context.toml`)",
    "",
    "All paths are under `project_context/`. Read defaults first, then open only the on-demand owners matching your edited paths or topic (`ty-context context for --git-diff` checks batch changes).",
    "",
  ];

  if (defaults.length > 0) {
    const formattedDefaults = defaults.map(formatDefaultItem).join(", ");
    lines.push(`- Defaults: ${formattedDefaults}`);
  }

  for (const entry of onDemand) {
    lines.push(`- ${formatOnDemandItem(entry)}`);
  }

  return lines.join("\n");
}

export function buildInlineIndexBlock(
  index: ContextIndexResult,
  eol: "\r\n" | "\n",
): string | null {
  const body = renderInlineContextMapMarkdown(index);
  if (body === null) return null;
  return [INLINE_INDEX_BLOCK_START, body, INLINE_INDEX_BLOCK_END]
    .join("\n")
    .replace(/\n/gu, eol);
}

function formatDefaultItem(entry: ContextIndexEntry): string {
  const shortPath = shortContextPath(entry.path);
  if (entry.area_root) {
    return `\`${shortPath}\` (\`${sanitizeInlineText(entry.area_root)}\`)`;
  }
  return `\`${shortPath}\``;
}

function formatOnDemandItem(entry: ContextIndexEntry): string {
  const shortPath = shortContextPath(entry.path);
  let scopePart = "";
  if (entry.owns.length > 0) {
    scopePart = ` [owns: ${entry.owns.map(sanitizeInlineText).join(", ")}]`;
  } else if (entry.area_root) {
    scopePart = ` [area: ${sanitizeInlineText(entry.area_root)}]`;
  } else if (entry.role) {
    scopePart = ` [${sanitizeInlineText(entry.role)}]`;
  }

  const rawDescription = entry.summary ?? entry.read_when;
  let descriptionPart = "";
  if (rawDescription) {
    const cleaned = sanitizeInlineText(rawDescription);
    if (cleaned) descriptionPart = ` — ${cleaned}`;
  } else if (entry.triggers.length > 0) {
    const triggers = entry.triggers
      .slice(0, 4)
      .map(sanitizeInlineText)
      .filter(Boolean);
    if (triggers.length > 0) {
      descriptionPart = ` — triggers: ${triggers.join(", ")}`;
    }
  }

  return `\`${shortPath}\`${scopePart}${descriptionPart}`;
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
