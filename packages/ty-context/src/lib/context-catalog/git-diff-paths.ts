import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import path from "node:path";
import { compareUtf8Paths } from "./catalog-paths.js";

function canonicalRealPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  try {
    return realpathSync.native(resolved);
  } catch {
    return resolved;
  }
}

export type GitDiffMode = "working-tree" | "staged" | "base";

export interface GitDiffPathsOptions {
  mode: GitDiffMode;
  base?: string;
}

export interface GitDiffPathsResult {
  mode: GitDiffMode;
  base: string | null;
  changed_paths: string[];
}

export function collectGitDiffPaths(
  projectRoot: string,
  options: GitDiffPathsOptions,
): GitDiffPathsResult {
  const resolvedRoot = canonicalRealPath(projectRoot);
  if (options.mode === "base") {
    const base = options.base?.trim() ?? "";
    if (!base || base.startsWith("-")) {
      throw new Error(`Invalid git base ref: ${options.base ?? ""}`);
    }
  }

  const topLevel = runGit(resolvedRoot, [
    "rev-parse",
    "--show-toplevel",
  ]).trim();
  const resolvedTopLevel = canonicalRealPath(topLevel);
  const rawPaths = new Set<string>();

  const addNulOutput = (output: string): void => {
    for (const entry of output.split("\0")) {
      if (entry) rawPaths.add(entry);
    }
  };

  if (options.mode === "staged") {
    addNulOutput(
      runGit(resolvedRoot, ["diff", "--cached", "--name-only", "-z"]),
    );
  } else if (options.mode === "base") {
    const base = options.base!.trim();
    // Verify the requested ref resolves before diffing.
    runGit(resolvedRoot, [
      "rev-parse",
      "--verify",
      "--quiet",
      `${base}^{commit}`,
    ]);
    const diffTarget = resolveBaseDiffTarget(resolvedRoot, base);
    addNulOutput(
      runGit(resolvedRoot, ["diff", "--name-only", "-z", diffTarget]),
    );
    addNulOutput(
      runGit(resolvedRoot, [
        "ls-files",
        "--others",
        "--exclude-standard",
        "-z",
      ]),
    );
  } else {
    const hasHead = tryGit(resolvedRoot, [
      "rev-parse",
      "--verify",
      "--quiet",
      "HEAD",
    ]);
    if (hasHead.ok) {
      addNulOutput(runGit(resolvedRoot, ["diff", "--name-only", "-z", "HEAD"]));
    } else {
      addNulOutput(
        runGit(resolvedRoot, ["diff", "--cached", "--name-only", "-z"]),
      );
      addNulOutput(runGit(resolvedRoot, ["diff", "--name-only", "-z"]));
    }
    addNulOutput(
      runGit(resolvedRoot, [
        "ls-files",
        "--others",
        "--exclude-standard",
        "-z",
      ]),
    );
  }

  const relativePaths = new Set<string>();
  for (const gitRelative of rawPaths) {
    const absolute = path.resolve(resolvedTopLevel, gitRelative);
    const relative = path.relative(resolvedRoot, absolute);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
      continue;
    }
    relativePaths.add(relative.replaceAll("\\", "/").normalize("NFC"));
  }

  return {
    mode: options.mode,
    base: options.mode === "base" ? options.base!.trim() : null,
    changed_paths: [...relativePaths].sort(compareUtf8Paths),
  };
}

function resolveBaseDiffTarget(cwd: string, base: string): string {
  const hasHead = tryGit(cwd, ["rev-parse", "--verify", "--quiet", "HEAD"]);
  if (!hasHead.ok) return base;
  const mergeBase = tryGit(cwd, ["merge-base", base, "HEAD"]);
  if (mergeBase.ok && mergeBase.stdout.trim()) {
    return mergeBase.stdout.trim();
  }
  return base;
}

function runGit(cwd: string, args: string[]): string {
  const result = tryGit(cwd, args);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.stdout;
}

function tryGit(
  cwd: string,
  args: string[],
): { ok: true; stdout: string } | { ok: false; error: string } {
  const result = spawnSync("git", ["-c", "core.quotepath=false", ...args], {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) {
    return {
      ok: false,
      error: `git ${args[0]} failed: ${result.error.message}`,
    };
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    return {
      ok: false,
      error: detail
        ? `git ${args[0]} failed: ${detail}`
        : `git ${args[0]} exited with status ${result.status ?? 1}`,
    };
  }
  return { ok: true, stdout: result.stdout ?? "" };
}
