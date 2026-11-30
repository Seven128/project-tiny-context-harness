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
import { packageAssetPath } from "./paths.js";
import {
  assertProtectedRepositoryDirectory,
  ensureSafeRepositoryDirectory,
  resolveInsideRepository,
} from "./repository-path-safety.js";
import { parseYaml } from "./yaml.js";

export const SKILL_LOCAL_DIR = "local";

export function isReservedSkillLocalPath(relativePath: string): boolean {
  const firstSegment = relativePath.replace(/\\/gu, "/").split("/")[0] ?? "";
  return firstSegment.toLowerCase() === SKILL_LOCAL_DIR;
}

export interface PackagedSkillInfo {
  name: string;
  description: string;
  files: string[];
  bytes: number;
  est_tokens: number;
  installed: boolean;
  target_path: string;
  local_files: string[];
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
  dry_run?: boolean;
}

export interface SkillInstallItemResult {
  name: string;
  target_path: string;
  files: string[];
  preserved_local: string[];
  action: "installed" | "overwritten" | "updated" | "planned";
}

export interface SkillInstallResult {
  target_root: string;
  dry_run: boolean;
  overwrite: boolean;
  results: SkillInstallItemResult[];
}

export interface SkillUpdateResult {
  target_root: string;
  dry_run: boolean;
  results: SkillInstallItemResult[];
  skipped_not_installed: string[];
}

interface SkillSourceRecord {
  name: string;
  description: string;
  source_dir: string;
  files: Array<{ relative: string; content: string; bytes: number }>;
  bytes: number;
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
    const stat = await lstatOrNull(absoluteTarget);
    const installed = Boolean(stat);
    const localFiles =
      stat && !stat.isSymbolicLink() && stat.isDirectory()
        ? await listLocalSkillFiles(absoluteTarget)
        : [];
    skills.push({
      name: source.name,
      description: source.description,
      files: source.files.map((entry) => entry.relative),
      bytes: source.bytes,
      est_tokens: estimateTokens(source.bytes),
      installed,
      target_path: targetPath,
      local_files: localFiles,
    });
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
  const preservedLocal = new Map<string, string[]>();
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
      if (!overwrite) {
        throw new CliCommandError(
          CLI_EXIT_CODES.io,
          `skill_already_exists:${targetPath}; review project changes or pass --overwrite (or use 'ty-context skill update') to refresh upstream files while preserving local/`,
        );
      }
      await assertProtectedRepositoryDirectory(
        projectRoot,
        absoluteTarget,
        "skill_install_existing",
      );
      targetExists.set(skill.name, true);
      preservedLocal.set(skill.name, await listLocalSkillFiles(absoluteTarget));
    } else {
      targetExists.set(skill.name, false);
      preservedLocal.set(skill.name, []);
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
        files: skill.files.map((entry) => entry.relative),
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
  const targetExists = new Map<string, boolean>();
  const preservedLocal = new Map<string, string[]>();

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
    await assertProtectedRepositoryDirectory(
      projectRoot,
      absoluteTarget,
      "skill_update_existing",
    );
    selected.push(skill);
    targetExists.set(skill.name, true);
    preservedLocal.set(skill.name, await listLocalSkillFiles(absoluteTarget));
  }

  if (dryRun || selected.length === 0) {
    return {
      target_root: targetRoot,
      dry_run: dryRun,
      results: selected.map((skill) => ({
        name: skill.name,
        target_path: `${targetRoot}/${skill.name}`,
        files: skill.files.map((entry) => entry.relative),
        preserved_local: preservedLocal.get(skill.name) ?? [],
        action: "planned",
      })),
      skipped_not_installed: skippedNotInstalled,
    };
  }

  const results = await applyPackagedSkillWrites({
    projectRoot,
    targetRoot,
    selected,
    targetExists,
    existingAction: "updated",
  });
  return {
    target_root: targetRoot,
    dry_run: false,
    results,
    skipped_not_installed: skippedNotInstalled,
  };
}

async function applyPackagedSkillWrites(options: {
  projectRoot: string;
  targetRoot: string;
  selected: SkillSourceRecord[];
  targetExists: Map<string, boolean>;
  existingAction: "overwritten" | "updated";
}): Promise<SkillInstallItemResult[]> {
  const { projectRoot, targetRoot, selected, targetExists, existingAction } =
    options;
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
      const expectedRelatives = new Set(skill.files.map((entry) => entry.relative));
      for (const file of skill.files) {
        const repoRelative = `${targetPath}/${file.relative}`;
        await writeMaintenanceText(projectRoot, repoRelative, file.content);
      }
      const absoluteTarget = resolveInsideRepository(
        projectRoot,
        targetPath,
        "skill_install_prune",
      );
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
      const preserved = await listLocalSkillFiles(absoluteTarget);
      results.push({
        name: skill.name,
        target_path: targetPath,
        files: skill.files.map((entry) => entry.relative),
        preserved_local: preserved,
        action: existed ? existingAction : "installed",
      });
    }
    return results;
  });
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

async function listPrunableSkillFiles(skillDir: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(currentDir: string, depth: number): Promise<void> {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (depth === 0 && entry.name.toLowerCase() === SKILL_LOCAL_DIR) {
        // Never descend into, modify, or prune the reserved project-local adapter slot.
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, depth + 1);
      } else {
        out.push(path.relative(skillDir, fullPath).split(path.sep).join("/"));
      }
    }
  }
  await walk(skillDir, 0);
  return out.sort(compareUtf8Paths);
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
    const files: Array<{ relative: string; content: string; bytes: number }> = [];
    let totalBytes = 0;
    for (const file of allFiles) {
      if (isReservedSkillLocalPath(file.relative)) {
        throw new CliCommandError(
          CLI_EXIT_CODES.internal,
          `packaged_skill_reserved_local_path:${dirName}/${file.relative}`,
        );
      }
      const buffer = await readFile(file.absolute);
      const content = buffer.toString("utf8");
      files.push({
        relative: file.relative,
        content,
        bytes: buffer.byteLength,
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
