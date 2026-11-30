import { CLI_EXIT_CODES, CliCommandError } from "../lib/cli-exit.js";
import {
  installPackagedSkills,
  listPackagedSkills,
  updatePackagedSkills,
} from "../lib/skills.js";

export async function skill(args: string[]): Promise<void> {
  const [subcommand = "help", ...rest] = args;
  if (subcommand === "help" || subcommand === "--help" || subcommand === "-h") {
    console.log(skillHelp());
    return;
  }
  if (subcommand === "list") {
    await runSkillList(rest);
    return;
  }
  if (subcommand === "install") {
    await runSkillInstall(rest);
    return;
  }
  if (subcommand === "update") {
    await runSkillUpdate(rest);
    return;
  }
  throw new CliCommandError(
    CLI_EXIT_CODES.arguments,
    `unknown skill subcommand: ${subcommand}`,
  );
}

async function runSkillList(args: string[]): Promise<void> {
  let target: string | undefined;
  let json = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") {
      console.log(skillHelp());
      return;
    }
    if (arg === "--json") json = true;
    else if (arg === "--target") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) {
        throw new CliCommandError(
          CLI_EXIT_CODES.arguments,
          "skill list --target requires a directory path",
        );
      }
      target = value;
      index += 1;
    } else {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        `unknown skill list argument: ${arg}`,
      );
    }
  }
  const result = await listPackagedSkills(process.cwd(), { target });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`Packaged optional skills (target: ${result.target_root}):`);
  for (const item of result.skills) {
    const localTag =
      item.local_files.length > 0
        ? `, ${item.local_files.length} local`
        : "";
    const status = item.installed ? `installed${localTag}` : "available";
    console.log(
      `  ${item.name} [${status}; ${item.files.length} files, ~${item.est_tokens}t] — ${item.description}`,
    );
  }
}

async function runSkillInstall(args: string[]): Promise<void> {
  const names: string[] = [];
  let all = false;
  let overwrite = false;
  let dryRun = false;
  let json = false;
  let target: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") {
      console.log(skillHelp());
      return;
    }
    if (arg === "--all") all = true;
    else if (arg === "--overwrite") overwrite = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--json") json = true;
    else if (arg === "--target") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) {
        throw new CliCommandError(
          CLI_EXIT_CODES.arguments,
          "skill install --target requires a directory path",
        );
      }
      target = value;
      index += 1;
    } else if (arg.startsWith("-")) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        `unknown skill install argument: ${arg}`,
      );
    } else {
      names.push(arg);
    }
  }
  const result = await installPackagedSkills(process.cwd(), {
    names,
    all,
    target,
    overwrite,
    dry_run: dryRun,
  });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const heading = result.dry_run
    ? `Planned skill install (dry-run, target: ${result.target_root}):`
    : `Installed project-owned skills (target: ${result.target_root}):`;
  console.log(heading);
  for (const item of result.results) {
    const localNote =
      item.preserved_local.length > 0
        ? `, preserved ${item.preserved_local.length} local/ file(s)`
        : "";
    console.log(
      `  ${item.action}: ${item.name} -> ${item.target_path} (${item.files.length} files${localNote})`,
    );
  }
  if (!result.dry_run) {
    console.log(
      "Installed skills are project-owned; init, sync, and upgrade will not overwrite them. Place project customizations under <skill>/local/ so future 'skill update' preserves them.",
    );
  }
}

async function runSkillUpdate(args: string[]): Promise<void> {
  const names: string[] = [];
  let all = false;
  let dryRun = false;
  let json = false;
  let target: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") {
      console.log(skillHelp());
      return;
    }
    if (arg === "--all") all = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--json") json = true;
    else if (arg === "--target") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) {
        throw new CliCommandError(
          CLI_EXIT_CODES.arguments,
          "skill update --target requires a directory path",
        );
      }
      target = value;
      index += 1;
    } else if (arg.startsWith("-")) {
      throw new CliCommandError(
        CLI_EXIT_CODES.arguments,
        `unknown skill update argument: ${arg}`,
      );
    } else {
      names.push(arg);
    }
  }
  const result = await updatePackagedSkills(process.cwd(), {
    names,
    all,
    target,
    dry_run: dryRun,
  });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.results.length === 0) {
    console.log(
      `No installed packaged skills found under ${result.target_root}. Use 'ty-context skill install <name...|--all>' to opt in.`,
    );
    return;
  }
  const heading = result.dry_run
    ? `Planned skill update (dry-run, target: ${result.target_root}):`
    : `Updated packaged skills (target: ${result.target_root}):`;
  console.log(heading);
  for (const item of result.results) {
    const localNote =
      item.preserved_local.length > 0
        ? `, preserved ${item.preserved_local.length} local/ file(s)`
        : "";
    console.log(
      `  ${item.action}: ${item.name} -> ${item.target_path} (${item.files.length} files${localNote})`,
    );
  }
  if (result.skipped_not_installed.length > 0) {
    console.log(
      `Skipped uninstalled skills: ${result.skipped_not_installed.join(", ")}`,
    );
  }
}

function skillHelp(): string {
  return `ty-context skill commands:
  skill list [--target <dir>] [--json]
  skill install (<name>... | --all) [--target <dir>] [--overwrite] [--dry-run] [--json]
  skill update [<name>... | --all] [--target <dir>] [--dry-run] [--json]

Installs or refreshes packaged optional workflow skills in <harness-root>/skills (or --target).
Refuses to overwrite existing project skills during install unless --overwrite is passed.
'skill update' refreshes already-installed packaged skills only (never installs unselected skills).
Both 'skill update' and 'skill install --overwrite' strictly preserve <skill>/local/** untouched.
Installed skills remain project-owned; init, sync, and upgrade never modify them.`;
}
