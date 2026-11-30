import { loadContextCatalog } from "../lib/context-catalog/catalog-load.js";
import {
  renderContextForText,
  resolveContextForTargets,
} from "../lib/context-catalog/catalog-index.js";
import { CLI_EXIT_CODES, CliCommandError } from "../lib/cli-exit.js";

interface ContextForCommandOptions {
  targets: string[];
  queries: string[];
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
  if (options.targets.length === 0 && options.queries.length === 0) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      "Usage: ty-context context for [<path>...] [--query <term>]... [--with-defaults] [--json]",
    );
  }
  const catalog = await loadContextCatalog(process.cwd());
  let result;
  try {
    result = resolveContextForTargets(catalog, {
      targets: options.targets,
      queries: options.queries,
      with_defaults: options.with_defaults,
    });
  } catch (error) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      error instanceof Error ? error.message : String(error),
    );
  }
  if (options.json) console.log(JSON.stringify(result, null, 2));
  else process.stdout.write(renderContextForText(result));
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
    with_defaults: false,
    json: false,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--help" || argument === "-h") options.help = true;
    else if (argument === "--json") options.json = true;
    else if (argument === "--with-defaults") options.with_defaults = true;
    else if (argument === "--query" || argument === "-q") {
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
  return `Usage: ty-context context for [<path>...] [--query <term>]... [--with-defaults] [--json]

Resolve owning Context files deterministically from affected repository paths
(matching [[context]].owns patterns and [[areas]].root prefixes) or literal
--query terms against triggers, summary, read_when, role, area, and path.`;
}
