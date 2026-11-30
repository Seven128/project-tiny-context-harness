import { loadContextCatalog } from "../lib/context-catalog/catalog-load.js";
import {
  buildContextIndex,
  renderContextIndexText,
} from "../lib/context-catalog/catalog-index.js";
import { CLI_EXIT_CODES, CliCommandError } from "../lib/cli-exit.js";

export async function contextList(args: string[]): Promise<void> {
  if (args.includes("--help") || args.includes("-h")) {
    console.log(
      "Usage: ty-context context list (--default | --index) [--json]\n" +
        "  --default  List default startup Context files and selection reasons.\n" +
        "  --index    List the compact L1 map of default, on-demand, and unregistered Context.",
    );
    return;
  }
  const hasDefault = args.includes("--default");
  const hasIndex = args.includes("--index");
  const hasJson = args.includes("--json");
  if (
    Number(hasDefault) + Number(hasIndex) !== 1 ||
    args.some((arg) => !["--default", "--index", "--json"].includes(arg))
  ) {
    throw new CliCommandError(
      CLI_EXIT_CODES.arguments,
      "Usage: ty-context context list (--default | --index) [--json]",
    );
  }
  const catalog = await loadContextCatalog(process.cwd());
  if (hasIndex) {
    const index = buildContextIndex(catalog);
    if (hasJson) console.log(JSON.stringify(index, null, 2));
    else process.stdout.write(renderContextIndexText(index));
    if (!index.complete) {
      throw new CliCommandError(
        CLI_EXIT_CODES.catalog,
        "Context index is incomplete; resolve relevant diagnostics. Failure does not mean there are no other Context owners.",
      );
    }
    return;
  }

  const complete = !catalog.diagnostics.some(
    (entry) => entry.severity === "error",
  );
  const files = [...catalog.default_footprint].map(([path, reasons]) => ({
    path,
    reasons: [...reasons],
  }));
  if (hasJson)
    console.log(
      JSON.stringify(
        { complete, files, diagnostics: catalog.diagnostics },
        null,
        2,
      ),
    );
  else {
    console.log(
      complete ? "Default body files:" : "Incomplete default body selection:",
    );
    for (const file of files)
      console.log(`${file.path} (${file.reasons.join(", ")})`);
    for (const entry of catalog.diagnostics)
      console.log(`${entry.severity}: ${entry.message}`);
  }
  if (!complete)
    throw new CliCommandError(
      CLI_EXIT_CODES.catalog,
      "Default Context selection is incomplete; resolve relevant diagnostics. Failure does not mean there are no other defaults.",
    );
}
