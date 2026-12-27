import path from "node:path";
import { readFile } from "node:fs/promises";
import { readConfig } from "./config.js";
import { rawSchemaVersion, unsupportedSchemaMessage } from "./schema-guard.js";
import { inspectDefaultContextFootprint } from "./context-default-footprint.js";
import { loadContextCatalog } from "./context-catalog/catalog-load.js";
import {
  buildContextIndex,
  estimateTokens,
  resolveContextForTargets,
} from "./context-catalog/catalog-index.js";
import {
  ANTI_LOSSY_PROSE_GUIDANCE,
  findStaleOwnsPatterns,
  formatOnDemandSplitGuidance,
  SINGLE_READ_WINDOW_WARNING_BYTES,
  summarizeOnDemandCatalogHealth,
  type DoctorOnDemandSummary,
} from "./context-catalog/catalog-health.js";
import { compareUtf8Paths } from "./context-catalog/catalog-paths.js";
import {
  inspectInternalContextLinks,
  type DoctorInternalLinksSummary,
} from "./context-markdown/context-markdown-links.js";
import type { ContextCatalog } from "./context-catalog/catalog-types.js";
import {
  inspectAgentsInlineIndex,
  type AgentsInlineIndexInspection,
} from "./sync-engine.js";
import { runValidator } from "./validators.js";
import { pathExists } from "./fs.js";
import {
  CONTEXT_DOCTOR_DEFAULTS,
  type ContextDoctorOptions,
} from "./context-doctor/context-doctor-types.js";
import { MANAGED_BLOCK_START, MANAGED_BLOCK_END } from "./managed-file.js";

export type { DoctorOnDemandSummary } from "./context-catalog/catalog-health.js";
export type { DoctorInternalLinksSummary } from "./context-markdown/context-markdown-links.js";
export type { AgentsInlineIndexInspection as DoctorInlineIndexStatus } from "./sync-engine.js";

export interface DoctorDefaultFootprintSummary {
  file_count: number;
  total_bytes: number;
  total_est_tokens: number;
}

export interface DoctorReport {
  info: string[];
  advisories: string[];
  warnings: string[];
  errors: string[];
  default_footprint?: DoctorDefaultFootprintSummary;
  on_demand_summary?: DoctorOnDemandSummary;
  internal_links?: DoctorInternalLinksSummary;
  inline_index?: AgentsInlineIndexInspection;
}

export async function runDoctor(
  repository: string,
  options: ContextDoctorOptions = {},
): Promise<DoctorReport> {
  const report: DoctorReport = {
    info: [],
    advisories: [],
    warnings: [],
    errors: [],
  };
  let schemaVersion: string | undefined;
  let loadedCatalog: ContextCatalog | undefined;
  try {
    const version = await rawSchemaVersion(repository);
    schemaVersion = version;
    if (!version)
      report.errors.push("Harness configuration is missing; use init.");
    else {
      report.info.push("Harness schema: " + version);
      const unsupported = unsupportedSchemaMessage(version, "doctor");
      if (unsupported) report.errors.push(unsupported);
      else if (version !== "5")
        report.warnings.push(
          "Explicit upgrade required before schema-5 writes; old recovery tools must be version-pinned.",
        );
    }
    const validation = await runValidator(repository, "validate-context");
    report.info.push(...validation.info);
    report.errors.push(...validation.errors);
    report.warnings.push(...(validation.warnings ?? []));
    const footprint = await inspectDefaultContextFootprint(repository);
    const fileSoftBudget = options.context_file_soft_budget_bytes;
    const totalSoftBudget =
      options.context_total_soft_budget_bytes ??
      CONTEXT_DOCTOR_DEFAULTS.context_total_soft_budget_bytes;
    const totalWarningBudget =
      options.context_total_warning_budget_bytes ??
      Math.max(
        CONTEXT_DOCTOR_DEFAULTS.context_total_warning_budget_bytes,
        totalSoftBudget,
      );
    const onDemandFileSoftBudget =
      options.on_demand_file_soft_budget_bytes ??
      CONTEXT_DOCTOR_DEFAULTS.on_demand_file_soft_budget_bytes;
    const contextMatchSoftBudget =
      options.context_match_soft_budget_bytes ??
      CONTEXT_DOCTOR_DEFAULTS.context_match_soft_budget_bytes;
    const defaultEstTokens = estimateTokens(footprint.total_bytes);
    report.default_footprint = {
      file_count: footprint.files.length,
      total_bytes: footprint.total_bytes,
      total_est_tokens: defaultEstTokens,
    };
    report.info.push(
      `Default body files: ${footprint.files.length}; bytes: ${footprint.total_bytes} (~${defaultEstTokens} est. tokens)`,
    );
    for (const file of footprint.files) {
      if (file.bytes >= SINGLE_READ_WINDOW_WARNING_BYTES) {
        report.warnings.push(
          `Review oversized default Context (exceeds typical single-read window of ${SINGLE_READ_WINDOW_WARNING_BYTES} bytes; offload module- or scenario-specific facts to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}): ${file.path} (${file.bytes} bytes, ~${estimateTokens(file.bytes)} est. tokens)`,
        );
      } else if (fileSoftBudget !== undefined && file.bytes > fileSoftBudget) {
        report.advisories.push(
          `Soft footprint advisory — default Context file ${file.path} is ${file.bytes} bytes (~${estimateTokens(file.bytes)} est. tokens > ${fileSoftBudget} byte opt-in per-file soft budget); offload module- or scenario-specific facts to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
        );
      }
    }
    const defaultBreakdown = footprint.files
      .slice()
      .sort(
        (left, right) =>
          right.bytes - left.bytes || compareUtf8Paths(left.path, right.path),
      )
      .map((file) => `${file.path} (${file.bytes} B)`)
      .join(", ");
    if (footprint.total_bytes > totalWarningBudget) {
      report.warnings.push(
        `Review heavy total default Context footprint: ${footprint.total_bytes} bytes (~${defaultEstTokens} est. tokens > ${totalWarningBudget} byte warning budget): ${defaultBreakdown}; offload module- or scenario-specific facts to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
      );
    } else if (footprint.total_bytes > totalSoftBudget) {
      report.advisories.push(
        `Soft footprint advisory — total default Context size is ${footprint.total_bytes} bytes (~${defaultEstTokens} est. tokens > ${totalSoftBudget} byte soft budget): ${defaultBreakdown}; check whether module- or scenario-specific facts can offload to on-demand owns/topic-only owners without horizontally splitting default files like global.md—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
      );
    }
    for (const group of footprint.duplicate_groups)
      report.warnings.push("Identical default files: " + group.join(", "));

    const catalog = await loadContextCatalog(repository);
    loadedCatalog = catalog;
    if (catalog.manifest) {
      const index = buildContextIndex(catalog);
      const onDemand = summarizeOnDemandCatalogHealth(
        index.entries,
        (probeTarget) =>
          resolveContextForTargets(catalog, {
            targets: [probeTarget],
            on_demand_file_soft_budget_bytes: onDemandFileSoftBudget,
            context_match_soft_budget_bytes: contextMatchSoftBudget,
          }).matches.map((match) => ({
            path: match.entry.path,
            bytes: match.entry.bytes,
          })),
        {
          on_demand_file_soft_budget_bytes: onDemandFileSoftBudget,
          context_match_soft_budget_bytes: contextMatchSoftBudget,
        },
      );
      const staleOwns = await findStaleOwnsPatterns(repository, index.entries);
      onDemand.stale_owns = staleOwns;
      report.on_demand_summary = onDemand;
      const largestNote = onDemand.largest_file
        ? `; largest: ${onDemand.largest_file.path} (${onDemand.largest_file.bytes} bytes, ~${onDemand.largest_file.est_tokens} est. tokens)`
        : "";
      const operationalNote =
        onDemand.unowned_operational_count > 0
          ? `; verification/deployment nodes without owns: ${onDemand.unowned_operational_count}`
          : "";
      const topicNote =
        onDemand.topic_only_count > 0
          ? `; topic-only nodes: ${onDemand.topic_only_count}`
          : "";
      const archiveNote =
        onDemand.archived_count > 0
          ? `; archived: ${onDemand.archived_count}`
          : "";
      report.info.push(
        `On-demand files: ${onDemand.file_count}; bytes: ${onDemand.total_bytes} (~${onDemand.total_est_tokens} est. tokens)${largestNote}${operationalNote}${topicNote}${archiveNote}`,
      );
      for (const file of onDemand.oversized_files) {
        const label = file.unregistered
          ? "unregistered Context"
          : "on-demand Context";
        const splitAction = formatOnDemandSplitGuidance(file.routing);
        if (file.exceeds_single_read_window) {
          report.warnings.push(
            `Review oversized ${label} (exceeds typical single-read window of ${SINGLE_READ_WINDOW_WARNING_BYTES} bytes; prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}): ${file.path} (${file.bytes} bytes, ~${file.est_tokens} est. tokens > ${onDemandFileSoftBudget} byte soft budget)`,
          );
        } else {
          report.advisories.push(
            `Soft footprint advisory — oversized ${label} ${file.path} (${file.bytes} bytes, ~${file.est_tokens} est. tokens > ${onDemandFileSoftBudget} byte soft budget); if restructuring, prune verified-obsolete or code-readable restatements or ${splitAction}—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
          );
        }
      }
      for (const set of onDemand.oversized_match_sets) {
        const extra =
          set.pattern_count > 1 ? ` (+${set.pattern_count - 1} patterns)` : "";
        const breakdown = set.matched_files
          .map((item) => `${item.path} (${item.bytes} B)`)
          .join(", ");
        const largestTarget = set.matched_files[0]?.path;
        const splitTargetNote = largestTarget
          ? `if restructuring, split or narrow owns on the largest matched file (${largestTarget}) rather than compressing smaller shared files`
          : "if restructuring, split or narrow owns on the largest matched file rather than compressing smaller shared files";
        report.advisories.push(
          `Soft footprint advisory — combined Context matched by ${set.representative_pattern}${extra} totals ${set.total_bytes} bytes (~${set.total_est_tokens} est. tokens across ${set.matched_paths.length} files > ${contextMatchSoftBudget} byte soft budget): ${breakdown}; ${splitTargetNote}—${ANTI_LOSSY_PROSE_GUIDANCE}.`,
        );
      }
      if (onDemand.shared_hotspot_ancestors.length > 0) {
        const ancestors = onDemand.shared_hotspot_ancestors
          .map(
            (item) =>
              `${item.path} (${item.bytes} B across ${item.hotspot_count} hotspots)`,
          )
          .join(", ");
        report.advisories.push(
          `Soft footprint advisory — shared Context file(s) repeatedly appear in large match sets: ${ancestors}; move module-specific facts to narrower child owns if appropriate, without shortening or trimming live shared rules.`,
        );
      }
      for (const node of onDemand.unowned_constraint_nodes) {
        report.warnings.push(
          `Review on-demand ${node.role} Context with no owns patterns (routine path-based context for lookups will skip it; bind owns, set routing = "topic-only" if repo-wide, or fold into the owning module Context): ${node.path}`,
        );
      }
      for (const entry of onDemand.catch_all_owns) {
        report.warnings.push(
          `Review catch-all owns pattern on on-demand Context (${entry.patterns.join(", ")}); narrow owns to owned code paths or promote to default Context if always needed: ${entry.path}`,
        );
      }
      for (const entry of onDemand.archive_with_owns) {
        report.warnings.push(
          `Review archived Context that still declares owns patterns (${entry.patterns.join(", ")}); remove owns so archived notes stay isolated from active routing: ${entry.path}`,
        );
      }
      for (const stale of onDemand.stale_owns) {
        report.warnings.push(
          `Review stale owns pattern on ${stale.path}: "${stale.pattern}" (path "${stale.missing_prefix}" does not exist in repository; update owns, or delete this Context file and remove its context.toml entry if the governed scope is retired)`,
        );
      }

      const internalLinks = await inspectInternalContextLinks(catalog);
      report.internal_links = internalLinks;
      if (internalLinks.checked_links > 0) {
        report.info.push(
          `Internal Context links: ${internalLinks.checked_links} checked across ${internalLinks.checked_files} files (${internalLinks.broken_links.length} broken)`,
        );
      }
      for (const broken of internalLinks.broken_links) {
        const location = `${broken.source_path}:${broken.line}:${broken.column}`;
        if (broken.reason === "missing_target") {
          report.warnings.push(
            `Review broken internal Context link at ${location}: "${broken.destination}" (target ${broken.target_path} does not exist)`,
          );
        } else if (broken.reason === "missing_anchor") {
          report.warnings.push(
            `Review broken internal Context anchor at ${location}: "${broken.destination}" (anchor "#${broken.fragment}" not found in ${broken.target_path})`,
          );
        } else {
          report.warnings.push(
            `Review malformed internal Context link at ${location}: "${broken.destination}"`,
          );
        }
      }
    }
  } catch (error) {
    report.errors.push(String(error));
  }
  try {
    const agents = await readFile(path.join(repository, "AGENTS.md"), "utf8");
    if (
      !agents.includes(MANAGED_BLOCK_START) ||
      !agents.includes(MANAGED_BLOCK_END)
    )
      report.warnings.push(
        "AGENTS.md has no complete Tiny Context managed block.",
      );
    if (Buffer.byteLength(agents, "utf8") > 24_000)
      report.warnings.push(
        "AGENTS.md exceeds 24,000 bytes; hosts with per-file rule caps such as Antigravity may truncate it.",
      );
    if (schemaVersion === "5" && loadedCatalog?.manifest) {
      try {
        const config = await readConfig(repository);
        if (config.managed_files.some((file) => file.path === "AGENTS.md")) {
          const inline = inspectAgentsInlineIndex({
            agentsContent: agents,
            catalog: loadedCatalog,
            mode: config.inline_index ?? "auto",
          });
          report.inline_index = inline;
          report.warnings.push(...inline.warnings);
          if (inline.state === "active") {
            const tierNote = inline.tier ? `tier=${inline.tier}; ` : "";
            const deferredNote =
              (inline.deferred_operational_count ?? 0) > 0
                ? `${inline.deferred_operational_count} unowned verification/deployment runbooks deferred to context.toml; `
                : "";
            report.info.push(
              `Inline Context map in AGENTS.md: active (${tierNote}${deferredNote}${inline.block_bytes} bytes, ~${estimateTokens(inline.block_bytes)} est. tokens; total AGENTS.md ${inline.agents_bytes} / 24,000 byte host cap)`,
            );
          } else if (inline.state === "auto_disabled_cap") {
            report.info.push(
              `Inline Context map in AGENTS.md: auto-disabled (3-layer fallback; ${inline.detail})`,
            );
          } else if (inline.state === "disabled") {
            report.info.push(
              "Inline Context map in AGENTS.md: disabled (3-layer mode via config)",
            );
          }
        }
      } catch (configError) {
        report.errors.push(String(configError));
      }
    }
  } catch {
    report.warnings.push("AGENTS.md is unreadable or missing.");
  }
  if (await pathExists(path.join(repository, "AGENTS.override.md")))
    report.warnings.push(
      "AGENTS.override.md may shadow root AGENTS.md. Review the actual host entry; files existing does not prove the instructions were loaded.",
    );
  if (await pathExists(path.join(repository, "GEMINI.md")))
    report.warnings.push(
      "GEMINI.md coexists with root AGENTS.md. Review host rule precedence and avoid conflicting startup contracts; files existing does not prove which instructions were loaded.",
    );
  report.info.push(
    "Host-specific global/nested overrides and loaded instructions are not proven by this structural inspection. No global configuration is changed.",
  );
  return report;
}
