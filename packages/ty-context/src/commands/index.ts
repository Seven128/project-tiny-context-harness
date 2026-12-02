import { readFile } from "node:fs/promises";
import path from "node:path";
import { packageRoot } from "../lib/paths.js";
import { doctor } from "./doctor.js";
import { exportContext } from "./export-context.js";
import { init } from "./init.js";
import { packageSource } from "./package-source.js";
import { sync } from "./sync.js";
import { upgrade } from "./upgrade.js";
import { validate } from "./validate.js";
import { context } from "./context.js";
export type CommandHandler = (args: string[]) => Promise<void> | void;
const retired = [
  "enable",
  "disable",
  "route",
  "check-modularity",
  "validate-code-modularity",
  "validate-harness",
  "long-task",
  "design-resource",
  "design-authority",
  "delivery-set",
  "composite-long-task",
  "composite-campaign",
];
export const commands: Record<string, CommandHandler> = {
  help,
  "--help": help,
  "-h": help,
  version,
  "--version": version,
  "-v": version,
  init,
  sync,
  upgrade,
  doctor,
  context,
  skill: () => {
    throw new Error(
      "skill is retired in 0.14.0. Tiny Context focuses strictly on durable project memory and the short startup contract; reusable workflow skills moved to the standalone global plugin (project-workflow-skills). Existing project skills are never deleted by init, sync, or upgrade.",
    );
  },
  "export-context": exportContext,
  validate,
  "validate-context": (args) => validate(["validate-context", ...args]),
  package: packageSource,
  ...Object.fromEntries(
    retired.map((name) => [
      name,
      () => {
        throw new Error(
          name +
            " is retired in schema 5. Tiny Context now provides project memory and a short development contract. Use upgrade for existing installations; validate-context checks structure only.",
        );
      },
    ]),
  ),
};
export async function version(): Promise<void> {
  const raw = await readFile(path.join(packageRoot(), "package.json"), "utf8");
  const parsed = JSON.parse(raw) as { version?: unknown };
  console.log(typeof parsed.version === "string" ? parsed.version : "0.0.0");
}
export function help(): void {
  console.log(`ty-context commands:
  help | --help | -h                      Show this command summary
  version | --version | -v                Print the installed package version
  init [--adopt] [--harness-folder <path>]  Initialize minimal project memory
  sync                                   Refresh supported managed instructions
  upgrade [--check] [--json] [--sessions-stopped]  Explicitly migrate an existing installation
  doctor [--strict]                       Inspect installation and Context diagnostics
  context list --default [--json]         List default body files and selection reasons
  context list --index [--json]           List compact L1 map of all Context files
  context for [<path>...] [--git-diff|--staged|--base <ref>] [--query <t>]  Resolve owning Context files
  context inspect <path>                 Inspect a Context owner and references
  context create --path <path> --role <role>
  context register --path <path> --role <role> [--apply]
  context move --from <path> --to <path> [--apply]
  context transaction status|rollback|complete
  validate-context                       Check structure and explicitly declared local dependencies
  export-context                         Export temporary project information
  package sync-source|check-source        Maintain canonical/package source parity

The CLI does not validate factual truth or certify product completion.`);
}
