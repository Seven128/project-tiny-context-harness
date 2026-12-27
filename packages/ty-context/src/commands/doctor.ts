import { runDoctor } from "../lib/doctor.js";
import { CONTEXT_DOCTOR_DEFAULTS } from "../lib/context-doctor/context-doctor-types.js";

interface DoctorCommandOptions {
  strict: boolean;
  json: boolean;
  help: boolean;
  context_file_soft_budget_bytes?: number;
  context_total_soft_budget_bytes: number;
  context_total_warning_budget_bytes?: number;
  on_demand_file_soft_budget_bytes: number;
  context_match_soft_budget_bytes: number;
}

export async function doctor(args: string[] = []): Promise<void> {
  const options = parseDoctorArgs(args);
  if (options.help) {
    console.log(doctorHelp());
    return;
  }
  const report = await runDoctor(process.cwd(), options);
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const line of report.info) {
      console.log(line);
    }
    for (const advisory of report.advisories) {
      console.log(`advisory: ${advisory}`);
    }
    for (const warning of report.warnings) {
      console.warn(`warning: ${warning}`);
    }
    for (const error of report.errors) {
      console.error(`error: ${error}`);
    }
  }
  if (
    report.errors.length > 0 ||
    (options.strict && report.warnings.length > 0)
  ) {
    process.exitCode = 1;
  }
}

function parseDoctorArgs(args: string[]): DoctorCommandOptions {
  const options: DoctorCommandOptions = {
    strict: false,
    json: false,
    help: false,
    context_total_soft_budget_bytes:
      CONTEXT_DOCTOR_DEFAULTS.context_total_soft_budget_bytes,
    on_demand_file_soft_budget_bytes:
      CONTEXT_DOCTOR_DEFAULTS.on_demand_file_soft_budget_bytes,
    context_match_soft_budget_bytes:
      CONTEXT_DOCTOR_DEFAULTS.context_match_soft_budget_bytes,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--strict") options.strict = true;
    else if (argument === "--json") options.json = true;
    else if (argument === "--help" || argument === "-h") options.help = true;
    else if (argument === "--context-file-soft-budget")
      index = readPositiveInteger(args, index, argument, (value) => {
        options.context_file_soft_budget_bytes = value;
      });
    else if (argument === "--context-total-soft-budget")
      index = readPositiveInteger(args, index, argument, (value) => {
        options.context_total_soft_budget_bytes = value;
      });
    else if (argument === "--context-total-warning-budget")
      index = readPositiveInteger(args, index, argument, (value) => {
        options.context_total_warning_budget_bytes = value;
      });
    else if (argument === "--on-demand-file-soft-budget")
      index = readPositiveInteger(args, index, argument, (value) => {
        options.on_demand_file_soft_budget_bytes = value;
      });
    else if (argument === "--context-match-soft-budget")
      index = readPositiveInteger(args, index, argument, (value) => {
        options.context_match_soft_budget_bytes = value;
      });
    else throw new Error(`unknown doctor argument: ${argument}`);
  }
  return options;
}

function readPositiveInteger(
  args: string[],
  index: number,
  flag: string,
  apply: (value: number) => void,
): number {
  const raw = args[index + 1];
  if (!raw) throw new Error(`doctor ${flag} requires a positive integer`);
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || String(parsed) !== raw)
    throw new Error(`doctor ${flag} requires a positive integer`);
  apply(parsed);
  return index + 1;
}

function doctorHelp(): string {
  return "ty-context doctor [--strict] [--json] [--context-total-soft-budget <bytes>] [--context-total-warning-budget <bytes>] [--context-file-soft-budget <bytes>] [--on-demand-file-soft-budget <bytes>] [--context-match-soft-budget <bytes>]\nChecks installation, structural Context, default and on-demand Context footprint/owns routing health, and observable root startup overrides. Soft footprint budgets emit nonblocking advisories (never failing --strict); warnings cover structural, routing, truncation (>= 45 KB single-read window, AGENTS.md > 24 KB), heavy startup total (> 24 KB), and host-override hazards (failing only when --strict is selected). This does not verify factual or product correctness.";
}
