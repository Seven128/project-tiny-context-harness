import { lstat, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fromMarkdown } from "mdast-util-from-markdown";
import type { Nodes, Root } from "mdast";
import {
  compareUtf8Paths,
  isPathWithin,
  normalizeContextPath,
} from "../context-catalog/catalog-paths.js";
import type { ContextCatalog } from "../context-catalog/catalog-types.js";
import { extractContextMarkdown } from "./context-markdown-extract.js";

export interface BrokenInternalContextLinkFinding {
  source_path: string;
  line: number;
  column: number;
  destination: string;
  target_path: string;
  fragment: string | null;
  reason: "missing_target" | "missing_anchor" | "invalid_destination";
}

export interface DoctorInternalLinksSummary {
  checked_files: number;
  checked_links: number;
  broken_links: BrokenInternalContextLinkFinding[];
}

const CORE_ACTIVE_PATHS = new Set([
  "project_context/global.md",
  "project_context/architecture.md",
]);

const LINE_RANGE_ANCHOR = /^l\d+(?:-l?\d+)?$/iu;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/gu;
const HTML_ANCHOR_ATTR_RE =
  /\b(?:id|name)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/giu;
const EXPLICIT_HEADING_ID_RE = /\s*\{#([A-Za-z0-9_.:-]+)\}\s*$/u;

export async function inspectInternalContextLinks(
  catalog: ContextCatalog,
): Promise<DoctorInternalLinksSummary> {
  const registeredByPath = new Map(
    catalog.registered_contexts.map((entry) => [entry.path, entry]),
  );
  const filesByPath = new Map(
    catalog.context_files.map((file) => [file.path, file]),
  );
  const contentCache = new Map<string, string | null>();
  const anchorCache = new Map<string, Set<string>>();

  const readContextFile = async (
    contextPath: string,
  ): Promise<string | null> => {
    if (contentCache.has(contextPath)) return contentCache.get(contextPath)!;
    const file = filesByPath.get(contextPath);
    if (!file) {
      contentCache.set(contextPath, null);
      return null;
    }
    try {
      const content = await readFile(file.absolute_path, "utf8");
      contentCache.set(contextPath, content);
      return content;
    } catch {
      contentCache.set(contextPath, null);
      return null;
    }
  };

  const anchorsForFile = async (
    contextPath: string,
  ): Promise<Set<string> | null> => {
    if (anchorCache.has(contextPath)) return anchorCache.get(contextPath)!;
    const content = await readContextFile(contextPath);
    if (content === null) return null;
    const anchors = extractMarkdownAnchors(content);
    anchorCache.set(contextPath, anchors);
    return anchors;
  };

  let repoRealPath: string | null = null;
  const getRepoRealPath = async (): Promise<string> => {
    if (repoRealPath === null) {
      repoRealPath = await realpath(catalog.project_root);
    }
    return repoRealPath;
  };

  const activeSourceFiles = catalog.context_files
    .filter((file) => {
      const registered = registeredByPath.get(file.path);
      if (registered) return registered.role !== "archive";
      return CORE_ACTIVE_PATHS.has(file.path);
    })
    .sort((left, right) => compareUtf8Paths(left.path, right.path));

  let checkedLinks = 0;
  const brokenLinks: BrokenInternalContextLinkFinding[] = [];

  for (const sourceFile of activeSourceFiles) {
    const content = await readContextFile(sourceFile.path);
    if (content === null) continue;
    const extracted = extractContextMarkdown(content, sourceFile.path);

    for (const ref of extracted.references) {
      if (ref.kind !== "inline" && ref.kind !== "definition") continue;
      const parsed = parseInternalDestination(ref.destination);
      if (parsed.disposition === "ignored") continue;

      if (parsed.disposition === "invalid") {
        brokenLinks.push({
          source_path: sourceFile.path,
          line: ref.line,
          column: ref.column,
          destination: ref.destination,
          target_path: sourceFile.path,
          fragment: parsed.fragment,
          reason: "invalid_destination",
        });
        continue;
      }

      if (parsed.disposition === "same-file-anchor") {
        checkedLinks += 1;
        const anchors = await anchorsForFile(sourceFile.path);
        if (anchors && !matchesAnchor(anchors, parsed.fragment)) {
          brokenLinks.push({
            source_path: sourceFile.path,
            line: ref.line,
            column: ref.column,
            destination: ref.destination,
            target_path: sourceFile.path,
            fragment: parsed.fragment,
            reason: "missing_anchor",
          });
        }
        continue;
      }

      const normalizedLocal = parsed.local.replaceAll("\\", "/");
      const lexicalAbsolute = normalizedLocal.startsWith("/")
        ? path.resolve(catalog.project_root, normalizedLocal.slice(1))
        : normalizedLocal.startsWith("project_context/")
          ? path.resolve(catalog.project_root, normalizedLocal)
          : path.resolve(
              path.dirname(sourceFile.absolute_path),
              normalizedLocal,
            );

      if (!isPathWithin(catalog.project_root, lexicalAbsolute)) continue;
      const targetPath = normalizeContextPath(
        path.relative(catalog.project_root, lexicalAbsolute),
      );
      if (!targetPath.startsWith("project_context/")) continue;

      checkedLinks += 1;
      const catalogTarget = filesByPath.get(targetPath);
      if (!catalogTarget) {
        // Target could be a non-markdown file or directory under project_context/ (e.g. context.toml).
        let existsOnDisk = false;
        try {
          await lstat(lexicalAbsolute);
          const targetReal = await realpath(lexicalAbsolute);
          existsOnDisk = isPathWithin(await getRepoRealPath(), targetReal);
        } catch {
          existsOnDisk = false;
        }
        if (!existsOnDisk) {
          brokenLinks.push({
            source_path: sourceFile.path,
            line: ref.line,
            column: ref.column,
            destination: ref.destination,
            target_path: targetPath,
            fragment: parsed.fragment,
            reason: "missing_target",
          });
        }
        continue;
      }

      if (parsed.fragment) {
        const anchors = await anchorsForFile(catalogTarget.path);
        if (anchors && !matchesAnchor(anchors, parsed.fragment)) {
          brokenLinks.push({
            source_path: sourceFile.path,
            line: ref.line,
            column: ref.column,
            destination: ref.destination,
            target_path: catalogTarget.path,
            fragment: parsed.fragment,
            reason: "missing_anchor",
          });
        }
      }
    }
  }

  brokenLinks.sort(
    (left, right) =>
      compareUtf8Paths(left.source_path, right.source_path) ||
      left.line - right.line ||
      left.column - right.column ||
      compareUtf8Paths(left.destination, right.destination),
  );

  return {
    checked_files: activeSourceFiles.length,
    checked_links: checkedLinks,
    broken_links: brokenLinks,
  };
}

export function extractMarkdownAnchors(content: string): Set<string> {
  const tree = fromMarkdown(content);
  const anchors = new Set<string>();
  const slugCounts = new Map<string, number>();

  const registerAnchor = (raw: string): void => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    anchors.add(trimmed);
    anchors.add(trimmed.toLowerCase());
  };

  walkAst(tree, (node) => {
    if (node.type === "heading") {
      const rawText = extractHeadingText(node);
      const explicitMatch = EXPLICIT_HEADING_ID_RE.exec(rawText);
      const headingText = explicitMatch
        ? rawText.slice(0, explicitMatch.index)
        : rawText;
      if (explicitMatch) {
        registerAnchor(explicitMatch[1]);
      }
      const baseSlug = gfmSlugify(headingText);
      if (baseSlug) {
        const seen = slugCounts.get(baseSlug) ?? 0;
        slugCounts.set(baseSlug, seen + 1);
        const uniqueSlug = seen === 0 ? baseSlug : `${baseSlug}-${seen}`;
        registerAnchor(uniqueSlug);
        const collapsed = uniqueSlug.replace(/-{2,}/gu, "-");
        if (collapsed !== uniqueSlug) registerAnchor(collapsed);
      }
    } else if (node.type === "html") {
      const stripped = node.value.replace(HTML_COMMENT_RE, "");
      for (const match of stripped.matchAll(HTML_ANCHOR_ATTR_RE)) {
        const value = match[1] ?? match[2] ?? match[3];
        if (value) registerAnchor(value);
      }
    }
  });

  return anchors;
}

export function gfmSlugify(headingText: string): string {
  return headingText
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, "")
    .replace(/ /gu, "-");
}

function matchesAnchor(
  anchors: ReadonlySet<string>,
  rawFragment: string,
): boolean {
  const trimmed = rawFragment.trim();
  if (!trimmed) return true;
  if (LINE_RANGE_ANCHOR.test(trimmed)) return true;
  if (anchors.has(trimmed) || anchors.has(trimmed.toLowerCase())) return true;
  try {
    const decoded = decodeURIComponent(trimmed).normalize("NFC");
    if (anchors.has(decoded) || anchors.has(decoded.toLowerCase())) return true;
  } catch {
    // Ignore malformed percent-encoding and fall through to mismatch.
  }
  return false;
}

type ParsedInternalDestination =
  | { disposition: "ignored" }
  | { disposition: "invalid"; fragment: string | null }
  | { disposition: "same-file-anchor"; fragment: string }
  | { disposition: "local"; local: string; fragment: string | null };

function parseInternalDestination(rawValue: string): ParsedInternalDestination {
  const trimmed = rawValue.trim();
  if (!trimmed) return { disposition: "ignored" };
  if (trimmed.startsWith("#")) {
    const fragment = trimmed.slice(1).trim();
    return fragment
      ? { disposition: "same-file-anchor", fragment }
      : { disposition: "ignored" };
  }
  if (
    trimmed.startsWith("//") ||
    /^[A-Za-z][A-Za-z0-9+.-]*:/u.test(trimmed) ||
    trimmed.startsWith("?")
  ) {
    return { disposition: "ignored" };
  }
  const fragmentIndex = trimmed.indexOf("#");
  const queryIndex = trimmed.indexOf("?");
  const boundary = [fragmentIndex, queryIndex]
    .filter((entry) => entry >= 0)
    .reduce((lowest, entry) => Math.min(lowest, entry), trimmed.length);
  const encodedPath = trimmed.slice(0, boundary);
  const fragment =
    fragmentIndex >= 0 ? trimmed.slice(fragmentIndex + 1).trim() || null : null;
  if (!encodedPath) return { disposition: "ignored" };
  try {
    return {
      disposition: "local",
      local: decodeURIComponent(encodedPath),
      fragment,
    };
  } catch {
    return { disposition: "invalid", fragment };
  }
}

function extractHeadingText(node: Nodes): string {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  if (node.type === "image") return node.alt ?? "";
  if ("children" in node) {
    return node.children.map((child) => extractHeadingText(child)).join("");
  }
  return "";
}

function walkAst(node: Root | Nodes, visit: (node: Nodes) => void): void {
  if (node.type !== "root") visit(node);
  if (!("children" in node)) return;
  for (const child of node.children) walkAst(child, visit);
}
