import { loadContextCatalog } from "../lib/context-catalog/catalog-load.js";
import {
  renderContextForText,
  resolveContextForTargets,
} from "../lib/context-catalog/catalog-index.js";
import {
  collectGitDiffPaths,
  type GitDiffPathsResult,
} from "../lib/context-catalog/git-diff-paths.js";
import { CLI_EXIT_CODES, CliCommandError } from "../lib/cli-exit.js";

interface ContextForCommandOptions {
  targets: string[];
  queries: string[];
  git_diff: boolean;
  staged: boolean;
  base: string | null;
  with_defaults: boolean;
  json: boolean;
  help: boolean;
}

export async function contextFor(args: string[]): Promise<void> {
  const options = parseContextForArgs(args);
  if (options.help) {
    console.log(contextForHelp());
    return;
  }
  if (options.staged && options.base !== null) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      "context for --staged and --base cannot be combined",
    );
  }
  const useGitDiff =
    options.git_diff || options.staged || options.base !== null;
  if (
    !useGitDiff &&
    options.targets.length === 0 &&
    options.queries.length === 0
  ) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      "Usage: ty-context context for [<path>...] [--git-diff] [--staged] [--base <ref>] [--query <term>]... [--with-defaults] [--json]",
    );
  }

  let gitDiff: GitDiffPathsResult | null = null;
  if (useGitDiff) {
    try {
      gitDiff = collectGitDiffPaths(process.cwd(), {
        mode: options.staged
          ? "staged"
          : options.base !== null
            ? "base"
            : "working-tree",
        base: options.base ?? undefined,
      });
    } catch (error) {
      throw new CliCommandError(
        CLI_EXIT_CODES.io,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  const combinedTargets = [
    ...options.targets,
    ...(gitDiff?.changed_paths ?? []),
  ];
  const catalog = await loadContextCatalog(process.cwd());
  let result;
  try {
    result = resolveContextForTargets(catalog, {
      targets: combinedTargets,
      queries: options.queries,
      with_defaults: options.with_defaults,
    });
  } catch (error) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      error instanceof Error ? error.message : String(error),
    );
  }

  if (options.json) {
    const payload = gitDiff ? { ...result, git_diff: gitDiff } : result;
    console.log(JSON.stringify(payload, null, 2));
  } else {
    if (gitDiff) {
      const scopeLabel =
        gitDiff.mode === "staged"
          ? "staged git diff"
          : gitDiff.mode === "base"
            ? `git diff (${gitDiff.base})`
            : "git diff";
      console.log(
        `Scanned ${gitDiff.changed_paths.length} changed path(s) from ${scopeLabel}.`,
      );
    }
    if (
      gitDiff &&
      gitDiff.changed_paths.length === 0 &&
      options.targets.length === 0 &&
      options.queries.length === 0 &&
      !options.with_defaults
    ) {
      console.log("No changed files in git diff.");
    } else {
      process.stdout.write(renderContextForText(result));
      if (gitDiff && result.matches.length > 0) {
        console.log(
          "Review these Context owners if your changes affect durable goals, boundaries, or verification entrypoints.",
        );
      }
    }
  }
  if (!result.complete) {
    throw new CliCommandError(
      CLI_EXIT_CODES.catalog,
      "Context lookup is incomplete; resolve relevant diagnostics. Failure does not mean there are no other owners.",
    );
  }
}

function parseContextForArgs(args: string[]): ContextForCommandOptions {
  const options: ContextForCommandOptions = {
    targets: [],
    queries: [],
    git_diff: false,
    staged: false,
    base: null,
    with_defaults: false,
    json: false,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--help" || argument === "-h") options.help = true;
    else if (argument === "--json") options.json = true;
    else if (argument === "--with-defaults") options.with_defaults = true;
    else if (argument === "--git-diff") options.git_diff = true;
    else if (argument === "--staged") options.staged = true;
    else if (argument === "--base") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) {
        throw new CliCommandError(
          CLI_EXIT_CODES.arguments,
          "context for --base requires a git ref",
        );
      }
      options.base = value;
      index += 1;
    } else if (argument === "--query" || argument === "-q") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) {
        throw new CliCommandError(
          CLI_EXIT_CODES.arguments,
          `context for ${argument} requires a value`,
        );
      }
      options.queries.push(value);
      index += 1;
    } else if (argument.startsWith("-")) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        `unknown context for argument: ${argument}`,
      );
    } else {
      options.targets.push(argument);
    }
  }
  return options;
}

function contextForHelp(): string {
  return `Usage: ty-context context for [<path>...] [--git-diff] [--staged] [--base <ref>] [--query <term>]... [--with-defaults] [--json]

Resolve owning Context files deterministically from affected repository paths
(matching [[context]].owns patterns and [[areas]].root prefixes), git diffs
(--git-diff for working-tree/untracked changes, --staged for staged changes,
--base <ref> for branch changes against a base ref), or literal --query terms
against triggers, summary, read_when, role, area, and path.`;
}
