import { createHash } from "node:crypto";
import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { CLI_EXIT_CODES, CliCommandError } from "./cli-exit.js";
import { estimateTokens } from "./context-catalog/catalog-index.js";
import { compareUtf8Paths, normalizeContextPath } from "./context-catalog/catalog-paths.js";
import { captureMutationFileState } from "./context-mutation/mutation-file-state.js";
import { listFiles, pathExists, readText } from "./fs.js";
import { harnessRoot } from "./harness-root.js";
import { withMaintenanceLock } from "./maintenance-lock.js";
import { removeMaintenanceFile, writeMaintenanceText } from "./maintenance-write.js";
import { packageAssetPath, packageRoot } from "./paths.js";
import {
  assertProtectedRepositoryDirectory,
  ensureSafeRepositoryDirectory,
  resolveInsideRepository,
} from "./repository-path-safety.js";
import { parseYaml } from "./yaml.js";

export const SKILL_LOCAL_DIR = "local";
export const SKILL_PROVENANCE_FILE = ".ty-context-skill.json";
export const SKILL_MANAGED_BY = "project-tiny-context-harness";
export const SKILL_PROVENANCE_SCHEMA = 1;

export type SkillInstallState =
  | "available"
  | "managed"
  | "managed-modified"
  | "unmanaged";

export interface SkillDriftSummary {
  modified: string[];
  missing: string[];
  extra: string[];
}

export interface SkillProvenanceManifest {
  schema: 1;
  managed_by: string;
  skill: string;
  package_version: string;
  files: Record<string, string>;
}

export interface SkillChangeSummary {
  added: string[];
  updated: string[];
  unchanged: string[];
  removed: string[];
}

export function isReservedSkillLocalPath(relativePath: string): boolean {
  const firstSegment = relativePath.replace(/\\/gu, "/").split("/")[0] ?? "";
  return firstSegment.toLowerCase() === SKILL_LOCAL_DIR;
}

export function isSkillProvenancePath(relativePath: string): boolean {
  return relativePath.replace(/\\/gu, "/").toLowerCase() === SKILL_PROVENANCE_FILE;
}

export interface PackagedSkillInfo {
  name: string;
  description: string;
  files: string[];
  bytes: number;
  est_tokens: number;
  state: SkillInstallState;
  installed: boolean;
  installed_version?: string;
  target_path: string;
  local_files: string[];
  drift?: SkillDriftSummary;
}

export interface SkillListResult {
  target_root: string;
  skills: PackagedSkillInfo[];
}

export interface SkillInstallOptions {
  names?: string[];
  all?: boolean;
  target?: string;
  overwrite?: boolean;
  dry_run?: boolean;
}

export interface SkillUpdateOptions {
  names?: string[];
  all?: boolean;
  target?: string;
  overwrite?: boolean;
  dry_run?: boolean;
}

export interface SkillInstallItemResult {
  name: string;
  target_path: string;
  previous_state: SkillInstallState;
  files: string[];
  changes: SkillChangeSummary;
  preserved_local: string[];
  action: "installed" | "overwritten" | "updated" | "planned";
}

export interface SkillInstallResult {
  target_root: string;
  dry_run: boolean;
  overwrite: boolean;
  results: SkillInstallItemResult[];
}

export interface SkippedModifiedSkill {
  name: string;
  target_path: string;
  drift: SkillDriftSummary;
}

export interface SkillUpdateResult {
  target_root: string;
  dry_run: boolean;
  overwrite: boolean;
  results: SkillInstallItemResult[];
  skipped_not_installed: string[];
  skipped_unmanaged: string[];
  skipped_modified: SkippedModifiedSkill[];
}

interface SkillSourceRecord {
  name: string;
  description: string;
  source_dir: string;
  files: Array<{ relative: string; content: string; bytes: number; sha256: string }>;
  bytes: number;
}

interface InspectedSkillTarget {
  state: SkillInstallState;
  installed_version?: string;
  local_files: string[];
  drift?: SkillDriftSummary;
}

export async function resolveSkillTargetRoot(
  projectRoot: string,
  explicitTarget?: string,
): Promise<string> {
  if (explicitTarget === undefined) {
    const root = await harnessRoot(projectRoot);
    return `${root}/skills`;
  }
  const trimmed = explicitTarget.trim();
  if (!trimmed || trimmed.includes("\0")) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      `Invalid skill target directory: ${explicitTarget}`,
    );
  }
  const normalized = normalizeContextPath(trimmed).replace(/\/+$/u, "");
  if (
    !normalized ||
    normalized === "." ||
    normalized.startsWith("/") ||
    /^[A-Za-z]:/u.test(normalized) ||
    normalized.split("/").some((segment) => segment === "..")
  ) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      `Skill target directory must be a safe repository-relative subdirectory: ${explicitTarget}`,
    );
  }
  resolveInsideRepository(projectRoot, normalized, "skill_target_root");
  return normalized;
}

export async function listPackagedSkills(
  projectRootInput: string,
  options: { target?: string } = {},
): Promise<SkillListResult> {
  const projectRoot = path.resolve(projectRootInput);
  const targetRoot = await resolveSkillTargetRoot(projectRoot, options.target);
  const sources = await loadPackagedSkills();
  const skills: PackagedSkillInfo[] = [];
  for (const source of sources) {
    const targetPath = `${targetRoot}/${source.name}`;
    const absoluteTarget = resolveInsideRepository(
      projectRoot,
      targetPath,
      "skill_target",
    );
    const inspected = await inspectInstalledSkill(absoluteTarget, source.name);
    const entry: PackagedSkillInfo = {
      name: source.name,
      description: source.description,
      files: source.files.map((item) => item.relative),
      bytes: source.bytes,
      est_tokens: estimateTokens(source.bytes),
      state: inspected.state,
      installed: inspected.state === "managed" || inspected.state === "managed-modified",
      target_path: targetPath,
      local_files: inspected.local_files,
    };
    if (inspected.installed_version !== undefined) {
      entry.installed_version = inspected.installed_version;
    }
    if (inspected.drift !== undefined) {
      entry.drift = inspected.drift;
    }
    skills.push(entry);
  }
  return { target_root: targetRoot, skills };
}

export async function installPackagedSkills(
  projectRootInput: string,
  options: SkillInstallOptions = {},
): Promise<SkillInstallResult> {
  const projectRoot = path.resolve(projectRootInput);
  const targetRoot = await resolveSkillTargetRoot(projectRoot, options.target);
  const sources = await loadPackagedSkills();
  const byName = new Map(sources.map((entry) => [entry.name, entry]));
  const overwrite = options.overwrite === true;
  const dryRun = options.dry_run === true;

  let selected: SkillSourceRecord[];
  if (options.all) {
    if (options.names && options.names.length > 0) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        "skill install accepts either explicit skill names or --all, not both",
      );
    }
    selected = sources;
  } else {
    const requested = [
      ...new Set((options.names ?? []).map((name) => name.trim()).filter(Boolean)),
    ];
    if (requested.length === 0) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        "skill install requires one or more skill names or --all",
      );
    }
    selected = resolveRequestedSkills(requested, byName, sources);
  }

  // Preflight all target destinations before writing anything (fail-closed).
  const targetExists = new Map<string, boolean>();
  const previousStates = new Map<string, SkillInstallState>();
  const preservedLocal = new Map<string, string[]>();
  const plannedChanges = new Map<string, SkillChangeSummary>();
  await assertSafeTargetAncestors(projectRoot, targetRoot);
  for (const skill of selected) {
    const targetPath = `${targetRoot}/${skill.name}`;
    const absoluteTarget = resolveInsideRepository(
      projectRoot,
      targetPath,
      "skill_install_target",
    );
    const stat = await lstatOrNull(absoluteTarget);
    if (stat) {
      assertExistingSkillDirectory(stat, targetPath);
      const inspected = await inspectInstalledSkill(absoluteTarget, skill.name);
      if (!overwrite) {
        if (inspected.state === "unmanaged") {
          throw new CliCommandError(
            CLI_EXIT_CODES.io,
            `skill_already_exists_unmanaged:${targetPath}; directory is not managed by ty-context — review project files or pass --overwrite to take over (local/ will be preserved)`,
          );
        }
        throw new CliCommandError(
          CLI_EXIT_CODES.io,
          `skill_already_exists:${targetPath} (state=${inspected.state}); review changes or pass --overwrite (or use 'ty-context skill update') to refresh upstream files while preserving local/`,
        );
      }
      await assertProtectedRepositoryDirectory(
        projectRoot,
        absoluteTarget,
        "skill_install_existing",
      );
      targetExists.set(skill.name, true);
      previousStates.set(skill.name, inspected.state);
      preservedLocal.set(skill.name, inspected.local_files);
      plannedChanges.set(
        skill.name,
        await computeSkillChangeSummary(absoluteTarget, skill),
      );
    } else {
      targetExists.set(skill.name, false);
      previousStates.set(skill.name, "available");
      preservedLocal.set(skill.name, []);
      plannedChanges.set(skill.name, {
        added: skill.files.map((entry) => entry.relative),
        updated: [],
        unchanged: [],
        removed: [],
      });
    }
  }

  if (dryRun) {
    return {
      target_root: targetRoot,
      dry_run: true,
      overwrite,
      results: selected.map((skill) => ({
        name: skill.name,
        target_path: `${targetRoot}/${skill.name}`,
        previous_state: previousStates.get(skill.name) ?? "available",
        files: skill.files.map((entry) => entry.relative),
        changes: plannedChanges.get(skill.name) ?? emptyChangeSummary(),
        preserved_local: preservedLocal.get(skill.name) ?? [],
        action: "planned",
      })),
    };
  }

  const results = await applyPackagedSkillWrites({
    projectRoot,
    targetRoot,
    selected,
    targetExists,
    previousStates,
    existingAction: "overwritten",
  });
  return {
    target_root: targetRoot,
    dry_run: false,
    overwrite,
    results,
  };
}

export async function updatePackagedSkills(
  projectRootInput: string,
  options: SkillUpdateOptions = {},
): Promise<SkillUpdateResult> {
  const projectRoot = path.resolve(projectRootInput);
  const targetRoot = await resolveSkillTargetRoot(projectRoot, options.target);
  const sources = await loadPackagedSkills();
  const byName = new Map(sources.map((entry) => [entry.name, entry]));
  const overwrite = options.overwrite === true;
  const dryRun = options.dry_run === true;

  if (options.all && options.names && options.names.length > 0) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      "skill update accepts either explicit skill names or --all, not both",
    );
  }

  const requested = [
    ...new Set((options.names ?? []).map((name) => name.trim()).filter(Boolean)),
  ];
  const explicitSelection = requested.length > 0;
  const candidates = explicitSelection
    ? resolveRequestedSkills(requested, byName, sources)
    : sources;

  await assertSafeTargetAncestors(projectRoot, targetRoot);

  const selected: SkillSourceRecord[] = [];
  const skippedNotInstalled: string[] = [];
  const skippedUnmanaged: string[] = [];
  const skippedModified: SkippedModifiedSkill[] = [];
  const targetExists = new Map<string, boolean>();
  const previousStates = new Map<string, SkillInstallState>();
  const preservedLocal = new Map<string, string[]>();
  const plannedChanges = new Map<string, SkillChangeSummary>();

  for (const skill of candidates) {
    const targetPath = `${targetRoot}/${skill.name}`;
    const absoluteTarget = resolveInsideRepository(
      projectRoot,
      targetPath,
      "skill_update_target",
    );
    const stat = await lstatOrNull(absoluteTarget);
    if (!stat) {
      if (explicitSelection) {
        throw new CliCommandError(
          CLI_EXIT_CODES.io,
          `skill_not_installed:${targetPath}; run 'ty-context skill install ${skill.name}' to install it first`,
        );
      }
      skippedNotInstalled.push(skill.name);
      continue;
    }
    assertExistingSkillDirectory(stat, targetPath);
    const inspected = await inspectInstalledSkill(absoluteTarget, skill.name);
    if (inspected.state === "unmanaged") {
      if (explicitSelection) {
        throw new CliCommandError(
          CLI_EXIT_CODES.io,
          `skill_unmanaged:${targetPath}; directory is not managed by ty-context — review project files or run 'ty-context skill install ${skill.name} --overwrite' to take over (local/ will be preserved)`,
        );
      }
      skippedUnmanaged.push(skill.name);
      continue;
    }
    if (inspected.state === "managed-modified" && !overwrite) {
      const drift = inspected.drift ?? { modified: [], missing: [], extra: [] };
      if (explicitSelection) {
        throw new CliCommandError(
          CLI_EXIT_CODES.io,
          `skill_modified:${targetPath} (${formatDriftInline(drift)}); move project customizations into local/ or pass --overwrite to refresh upstream files (local/ will be preserved)`,
        );
      }
      skippedModified.push({
        name: skill.name,
        target_path: targetPath,
        drift,
      });
      continue;
    }
    await assertProtectedRepositoryDirectory(
      projectRoot,
      absoluteTarget,
      "skill_update_existing",
    );
    selected.push(skill);
    targetExists.set(skill.name, true);
    previousStates.set(skill.name, inspected.state);
    preservedLocal.set(skill.name, inspected.local_files);
    plannedChanges.set(
      skill.name,
      await computeSkillChangeSummary(absoluteTarget, skill),
    );
  }

  if (dryRun || selected.length === 0) {
    return {
      target_root: targetRoot,
      dry_run: dryRun,
      overwrite,
      results: selected.map((skill) => ({
        name: skill.name,
        target_path: `${targetRoot}/${skill.name}`,
        previous_state: previousStates.get(skill.name) ?? "managed",
        files: skill.files.map((entry) => entry.relative),
        changes: plannedChanges.get(skill.name) ?? emptyChangeSummary(),
        preserved_local: preservedLocal.get(skill.name) ?? [],
        action: "planned",
      })),
      skipped_not_installed: skippedNotInstalled,
      skipped_unmanaged: skippedUnmanaged,
      skipped_modified: skippedModified,
    };
  }

  const results = await applyPackagedSkillWrites({
    projectRoot,
    targetRoot,
    selected,
    targetExists,
    previousStates,
    existingAction: "updated",
  });
  return {
    target_root: targetRoot,
    dry_run: false,
    overwrite,
    results,
    skipped_not_installed: skippedNotInstalled,
    skipped_unmanaged: skippedUnmanaged,
    skipped_modified: skippedModified,
  };
}

async function applyPackagedSkillWrites(options: {
  projectRoot: string;
  targetRoot: string;
  selected: SkillSourceRecord[];
  targetExists: Map<string, boolean>;
  previousStates: Map<string, SkillInstallState>;
  existingAction: "overwritten" | "updated";
}): Promise<SkillInstallItemResult[]> {
  const {
    projectRoot,
    targetRoot,
    selected,
    targetExists,
    previousStates,
    existingAction,
  } = options;
  const packageVersion = await readPackageVersion();
  return withMaintenanceLock(projectRoot, "sync", async () => {
    await ensureSafeRepositoryDirectory(
      projectRoot,
      targetRoot,
      "skill_install_root",
    );
    const results: SkillInstallItemResult[] = [];
    for (const skill of selected) {
      const targetPath = `${targetRoot}/${skill.name}`;
      const existed = targetExists.get(skill.name) === true;
      await ensureSafeRepositoryDirectory(
        projectRoot,
        targetPath,
        "skill_install_target",
      );
      const absoluteTarget = resolveInsideRepository(
        projectRoot,
        targetPath,
        "skill_install_prune",
      );
      const changes = existed
        ? await computeSkillChangeSummary(absoluteTarget, skill)
        : {
            added: skill.files.map((entry) => entry.relative),
            updated: [],
            unchanged: [],
            removed: [],
          };
      const expectedRelatives = new Set(skill.files.map((entry) => entry.relative));
      for (const file of skill.files) {
        const repoRelative = `${targetPath}/${file.relative}`;
        await writeMaintenanceText(projectRoot, repoRelative, file.content);
      }
      if (existed) {
        for (const relInside of await listPrunableSkillFiles(absoluteTarget)) {
          if (!expectedRelatives.has(relInside)) {
            const repoRelative = `${targetPath}/${relInside}`;
            await removeMaintenanceFile(
              projectRoot,
              repoRelative,
              await captureMutationFileState(projectRoot, repoRelative),
            );
          }
        }
      }
      const provenance = renderSkillProvenance(skill, packageVersion);
      await writeMaintenanceText(
        projectRoot,
        `${targetPath}/${SKILL_PROVENANCE_FILE}`,
        provenance,
      );
      const preserved = await listLocalSkillFiles(absoluteTarget);
      results.push({
        name: skill.name,
        target_path: targetPath,
        previous_state: previousStates.get(skill.name) ?? (existed ? "managed" : "available"),
        files: skill.files.map((entry) => entry.relative),
        changes,
        preserved_local: preserved,
        action: existed ? existingAction : "installed",
      });
    }
    return results;
  });
}

async function inspectInstalledSkill(
  absoluteTarget: string,
  expectedSkillName: string,
): Promise<InspectedSkillTarget> {
  const stat = await lstatOrNull(absoluteTarget);
  if (!stat) {
    return { state: "available", local_files: [] };
  }
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    return { state: "unmanaged", local_files: [] };
  }
  const localFiles = await listLocalSkillFiles(absoluteTarget);
  const provenance = await readSkillProvenance(absoluteTarget, expectedSkillName);
  if (!provenance) {
    return { state: "unmanaged", local_files: localFiles };
  }
  const actualEntries = await listManagedSkillEntries(absoluteTarget);
  const actualByRel = new Map(actualEntries.map((entry) => [entry.relative, entry]));
  const expectedRelatives = Object.keys(provenance.files).sort(compareUtf8Paths);
  const expectedSet = new Set(expectedRelatives);

  const modified: string[] = [];
  const missing: string[] = [];
  const extra: string[] = [];

  for (const entry of actualEntries) {
    if (!expectedSet.has(entry.relative)) {
      extra.push(entry.relative);
    }
  }
  for (const rel of expectedRelatives) {
    const actual = actualByRel.get(rel);
    if (!actual) {
      missing.push(rel);
      continue;
    }
    if (actual.isSymlink) {
      modified.push(rel);
      continue;
    }
    const content = await readFile(actual.absolute, "utf8");
    if (hashNormalizedText(content) !== provenance.files[rel]) {
      modified.push(rel);
    }
  }
  modified.sort(compareUtf8Paths);
  missing.sort(compareUtf8Paths);
  extra.sort(compareUtf8Paths);

  if (modified.length > 0 || missing.length > 0 || extra.length > 0) {
    return {
      state: "managed-modified",
      installed_version: provenance.package_version,
      local_files: localFiles,
      drift: { modified, missing, extra },
    };
  }
  return {
    state: "managed",
    installed_version: provenance.package_version,
    local_files: localFiles,
  };
}

async function readSkillProvenance(
  skillDir: string,
  expectedSkillName: string,
): Promise<SkillProvenanceManifest | null> {
  const provenancePath = path.join(skillDir, SKILL_PROVENANCE_FILE);
  const stat = await lstatOrNull(provenancePath);
  if (!stat || stat.isSymbolicLink() || !stat.isFile()) {
    return null;
  }
  try {
    const raw = JSON.parse(await readFile(provenancePath, "utf8")) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;
    if (record.schema !== SKILL_PROVENANCE_SCHEMA) return null;
    if (record.managed_by !== SKILL_MANAGED_BY) return null;
    if (record.skill !== expectedSkillName) return null;
    if (typeof record.package_version !== "string" || !record.package_version.trim()) {
      return null;
    }
    if (!record.files || typeof record.files !== "object" || Array.isArray(record.files)) {
      return null;
    }
    const files: Record<string, string> = {};
    for (const [key, value] of Object.entries(record.files as Record<string, unknown>)) {
      if (
        typeof value !== "string" ||
        !/^[a-f0-9]{64}$/u.test(value) ||
        !key ||
        isReservedSkillLocalPath(key) ||
        isSkillProvenancePath(key)
      ) {
        return null;
      }
      files[key] = value;
    }
    if (!Object.prototype.hasOwnProperty.call(files, "SKILL.md")) return null;
    return {
      schema: 1,
      managed_by: SKILL_MANAGED_BY,
      skill: expectedSkillName,
      package_version: record.package_version.trim(),
      files,
    };
  } catch {
    return null;
  }
}

function renderSkillProvenance(
  skill: SkillSourceRecord,
  packageVersion: string,
): string {
  const files: Record<string, string> = {};
  for (const file of [...skill.files].sort((left, right) =>
    compareUtf8Paths(left.relative, right.relative),
  )) {
    files[file.relative] = file.sha256;
  }
  const manifest: SkillProvenanceManifest = {
    schema: SKILL_PROVENANCE_SCHEMA,
    managed_by: SKILL_MANAGED_BY,
    skill: skill.name,
    package_version: packageVersion,
    files,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

async function computeSkillChangeSummary(
  absoluteTarget: string,
  skill: SkillSourceRecord,
): Promise<SkillChangeSummary> {
  const added: string[] = [];
  const updated: string[] = [];
  const unchanged: string[] = [];
  const expectedRelatives = new Set(skill.files.map((entry) => entry.relative));

  for (const file of skill.files) {
    const existingPath = path.join(absoluteTarget, ...file.relative.split("/"));
    const stat = await lstatOrNull(existingPath);
    if (!stat) {
      added.push(file.relative);
      continue;
    }
    if (stat.isSymbolicLink() || !stat.isFile()) {
      updated.push(file.relative);
      continue;
    }
    const existingContent = await readFile(existingPath, "utf8");
    if (existingContent === file.content) {
      unchanged.push(file.relative);
    } else {
      updated.push(file.relative);
    }
  }
  const removed = (await listPrunableSkillFiles(absoluteTarget)).filter(
    (rel) => !expectedRelatives.has(rel),
  );
  return {
    added: added.sort(compareUtf8Paths),
    updated: updated.sort(compareUtf8Paths),
    unchanged: unchanged.sort(compareUtf8Paths),
    removed: removed.sort(compareUtf8Paths),
  };
}

function emptyChangeSummary(): SkillChangeSummary {
  return { added: [], updated: [], unchanged: [], removed: [] };
}

function formatDriftInline(drift: SkillDriftSummary): string {
  const parts: string[] = [];
  if (drift.modified.length > 0) parts.push(`modified: ${drift.modified.join(", ")}`);
  if (drift.missing.length > 0) parts.push(`missing: ${drift.missing.join(", ")}`);
  if (drift.extra.length > 0) parts.push(`extra: ${drift.extra.join(", ")}`);
  return parts.join("; ");
}

function hashNormalizedText(content: string): string {
  return createHash("sha256")
    .update(content.replace(/\r\n/gu, "\n"), "utf8")
    .digest("hex");
}

async function readPackageVersion(): Promise<string> {
  const manifestPath = path.join(packageRoot(), "package.json");
  const parsed = JSON.parse(await readFile(manifestPath, "utf8")) as { version?: unknown };
  return typeof parsed.version === "string" && parsed.version.trim()
    ? parsed.version.trim()
    : "0.0.0";
}

function resolveRequestedSkills(
  requested: string[],
  byName: Map<string, SkillSourceRecord>,
  sources: SkillSourceRecord[],
): SkillSourceRecord[] {
  const selected: SkillSourceRecord[] = [];
  for (const name of requested) {
    const found = byName.get(name);
    if (!found) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        `Unknown packaged skill: ${name}. Available skills: ${sources.map((entry) => entry.name).join(", ")}`,
      );
    }
    selected.push(found);
  }
  return selected;
}

function assertExistingSkillDirectory(
  stat: Awaited<ReturnType<typeof lstat>>,
  targetPath: string,
): void {
  if (stat.isSymbolicLink()) {
    throw new CliCommandError(
      CLI_EXIT_CODES.io,
      `skill_target_symlink_forbidden:${targetPath}`,
    );
  }
  if (!stat.isDirectory()) {
    throw new CliCommandError(
      CLI_EXIT_CODES.io,
      `skill_target_not_directory:${targetPath}`,
    );
  }
}

async function listManagedSkillEntries(
  skillDir: string,
): Promise<Array<{ relative: string; absolute: string; isSymlink: boolean }>> {
  const out: Array<{ relative: string; absolute: string; isSymlink: boolean }> = [];
  async function walk(currentDir: string, depth: number): Promise<void> {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        depth === 0 &&
        (entry.name.toLowerCase() === SKILL_LOCAL_DIR ||
          entry.name.toLowerCase() === SKILL_PROVENANCE_FILE)
      ) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isSymbolicLink()) {
        out.push({
          relative: path.relative(skillDir, fullPath).split(path.sep).join("/"),
          absolute: fullPath,
          isSymlink: true,
        });
      } else if (entry.isDirectory()) {
        await walk(fullPath, depth + 1);
      } else {
        out.push({
          relative: path.relative(skillDir, fullPath).split(path.sep).join("/"),
          absolute: fullPath,
          isSymlink: false,
        });
      }
    }
  }
  await walk(skillDir, 0);
  return out.sort((left, right) => compareUtf8Paths(left.relative, right.relative));
}

async function listPrunableSkillFiles(skillDir: string): Promise<string[]> {
  return (await listManagedSkillEntries(skillDir)).map((entry) => entry.relative);
}

async function listLocalSkillFiles(skillDir: string): Promise<string[]> {
  const topEntries = await readdir(skillDir, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw error;
    },
  );
  const localRoots = topEntries.filter(
    (entry) => entry.name.toLowerCase() === SKILL_LOCAL_DIR,
  );
  if (localRoots.length === 0) return [];
  const out: string[] = [];
  async function walkLocal(currentDir: string): Promise<void> {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isSymbolicLink()) {
        out.push(path.relative(skillDir, fullPath).split(path.sep).join("/"));
      } else if (entry.isDirectory()) {
        await walkLocal(fullPath);
      } else {
        out.push(path.relative(skillDir, fullPath).split(path.sep).join("/"));
      }
    }
  }
  for (const root of localRoots) {
    const fullPath = path.join(skillDir, root.name);
    if (root.isSymbolicLink() || !root.isDirectory()) {
      out.push(root.name);
    } else {
      await walkLocal(fullPath);
    }
  }
  return out.sort(compareUtf8Paths);
}

async function assertSafeTargetAncestors(
  projectRoot: string,
  targetRoot: string,
): Promise<void> {
  const segments = targetRoot.split("/");
  let current = projectRoot;
  for (const segment of segments) {
    current = path.join(current, segment);
    const stat = await lstatOrNull(current);
    if (!stat) break;
    if (stat.isSymbolicLink()) {
      throw new CliCommandError(
        CLI_EXIT_CODES.io,
        `skill_target_symlink_forbidden:${targetRoot}`,
      );
    }
    if (!stat.isDirectory()) {
      throw new CliCommandError(
        CLI_EXIT_CODES.io,
        `skill_target_not_directory:${targetRoot}`,
      );
    }
  }
}

async function lstatOrNull(
  target: string,
): Promise<Awaited<ReturnType<typeof lstat>> | null> {
  return lstat(target).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

async function loadPackagedSkills(): Promise<SkillSourceRecord[]> {
  const skillsRoot = packageAssetPath("skills");
  const entries = await readdir(skillsRoot, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw error;
    },
  );
  const dirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(compareUtf8Paths);

  const records: SkillSourceRecord[] = [];
  for (const dirName of dirs) {
    const sourceDir = path.join(skillsRoot, dirName);
    const skillMdPath = path.join(sourceDir, "SKILL.md");
    if (!(await pathExists(skillMdPath))) continue;
    const skillContent = await readText(skillMdPath);
    const { name, description } = parseSkillFrontmatter(skillContent, dirName);
    const allFiles = (await listFiles(sourceDir))
      .filter((file) => path.basename(file) !== ".gitkeep")
      .map((absolute) => ({
        absolute,
        relative: path.relative(sourceDir, absolute).split(path.sep).join("/"),
      }))
      .sort((left, right) => compareUtf8Paths(left.relative, right.relative));
    const files: Array<{
      relative: string;
      content: string;
      bytes: number;
      sha256: string;
    }> = [];
    let totalBytes = 0;
    for (const file of allFiles) {
      if (isReservedSkillLocalPath(file.relative)) {
        throw new CliCommandError(
          CLI_EXIT_CODES.internal,
          `packaged_skill_reserved_local_path:${dirName}/${file.relative}`,
        );
      }
      if (isSkillProvenancePath(file.relative)) {
        throw new CliCommandError(
          CLI_EXIT_CODES.internal,
          `packaged_skill_reserved_provenance_path:${dirName}/${file.relative}`,
        );
      }
      const buffer = await readFile(file.absolute);
      const content = buffer.toString("utf8");
      files.push({
        relative: file.relative,
        content,
        bytes: buffer.byteLength,
        sha256: hashNormalizedText(content),
      });
      totalBytes += buffer.byteLength;
    }
    records.push({
      name,
      description,
      source_dir: sourceDir,
      files,
      bytes: totalBytes,
    });
  }
  return records.sort((left, right) => compareUtf8Paths(left.name, right.name));
}

function parseSkillFrontmatter(
  content: string,
  fallbackName: string,
): { name: string; description: string } {
  const match = /^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!match) return { name: fallbackName, description: "" };
  try {
    const parsed = parseYaml(match[1]) as Record<string, unknown> | null;
    const name =
      typeof parsed?.name === "string" && parsed.name.trim()
        ? parsed.name.trim()
        : fallbackName;
    const description =
      typeof parsed?.description === "string" ? parsed.description.trim() : "";
    return { name, description };
  } catch {
    return { name: fallbackName, description: "" };
  }
}
