import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const CLI_PATH = path.join(REPO_ROOT, "packages", "ty-context", "dist", "cli.js");
const AGY_CAP_BYTES = 24_000;

function runCli(cwd, args) {
  return execFileSync(process.execPath, [CLI_PATH, ...args], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function buildModuleDoc(domain, mod, idx) {
  let text = [
    `# ${domain} / ${mod} Context`,
    "",
    "## Durable Boundaries",
    `- Goal: preserve deterministic behavior and failure isolation across \`src/${domain}/${mod}/**\`.`,
    `- Rejected alternative: do not introduce an in-process TTL cache for \`${mod}\` lookups; a prior cache resurrected deleted records during concurrent state transitions.`,
    `- Hidden runtime trap: keep streaming batch handlers flat without wrapping child records in extra proxy frames.`,
    `- Limit intent: per-worker concurrency ceiling in source is a soft pressure target rather than a hard cap.`,
    `- Verification: run \`npm test -- ${domain}/${mod}\` after changes.`,
    "",
  ].join("\n");
  const extra = `- Lifecycle invariant ${idx}: preserve tenant key normalization across async retries so replay consumers do not split deduplication buckets.\n`;
  while (Buffer.byteLength(text, "utf8") < 2800) text += extra;
  return text;
}

function buildOperationalDoc(kind, idx) {
  let text = `# Operational Runbook: ${kind}-${idx}\n\n- Scope: release and live-environment checks for ${kind} slice ${idx}.\n- Preconditions: confirm staging health and rollback snapshot before execution.\n`;
  const extra = `- Rollback checkpoint ${idx}: preserve prior immutable artifact digest before traffic shift.\n`;
  while (Buffer.byteLength(text, "utf8") < 2200) text += extra;
  return text;
}

function measureScenario(tempRoot, cfg) {
  const dir = path.join(tempRoot, `${cfg.id}-${cfg.inlineIndex === false ? "3layer" : "auto"}`);
  mkdirSync(dir, { recursive: true });
  runCli(dir, ["init"]);
  if (cfg.inlineIndex === false) {
    const cfgPath = path.join(dir, ".agent", "config.yaml");
    writeFileSync(cfgPath, `${readFileSync(cfgPath, "utf8").trimEnd()}\ninline_index: false\n`, "utf8");
  }

  const globalDoc = [
    `# ${cfg.label}`,
    "",
    "- Goal: deliver reliable multi-module workflows with deterministic fresh-session recovery.",
    "- Non-goals: no undocumented schema rewrites, no mock fallbacks in production.",
    "- Verification: run `npm test` after changes.",
    "",
  ]
    .join("\n")
    .repeat(4);
  writeFileSync(path.join(dir, "project_context", "global.md"), globalDoc, "utf8");

  const domains = [
    "orders", "payments", "billing", "catalog", "inventory", "shipping",
    "notifications", "identity", "analytics", "search", "checkout", "compliance",
  ];
  const defaultFiles = [];
  const contextEntries = [];
  const allBodies = [globalDoc];

  for (let i = 1; i < cfg.defaultDocs; i++) {
    const rel = `project_context/default-${i}.md`;
    const body = buildModuleDoc("core", `default-${i}`, i);
    writeFileSync(path.join(dir, rel), body, "utf8");
    defaultFiles.push(rel);
    allBodies.push(body);
  }

  let sampleTarget = null;
  for (let i = 0; i < cfg.codeModuleDocs; i++) {
    const domain = domains[i % domains.length];
    const subIdx = Math.floor(i / domains.length) + 1;
    const mod = `svc-${subIdx}`;
    const rel = `project_context/areas/${domain}/${mod}.md`;
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    const body = buildModuleDoc(domain, mod, i + 1);
    writeFileSync(path.join(dir, rel), body, "utf8");
    allBodies.push(body);

    const codeDir = path.join(dir, "src", domain, mod);
    mkdirSync(codeDir, { recursive: true });
    writeFileSync(path.join(codeDir, "handler.ts"), "export const ok = true;\n", "utf8");
    if (!sampleTarget) sampleTarget = `src/${domain}/${mod}/handler.ts`;

    contextEntries.push({
      path: rel,
      role: "domain",
      read_policy: "on-demand",
      summary: `Durable boundaries, rejected cache/wrapper alternatives, and retry limits for ${domain}/${mod} handlers`,
      owns: [`src/${domain}/${mod}/**`],
    });
  }

  for (let i = 0; i < cfg.topicDocs; i++) {
    const rel = `project_context/topics/cross-cutting-${i + 1}.md`;
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    const body = buildModuleDoc("platform", `topic-${i + 1}`, 900 + i);
    writeFileSync(path.join(dir, rel), body, "utf8");
    allBodies.push(body);
    contextEntries.push({
      path: rel,
      role: "foundation",
      read_policy: "on-demand",
      routing: "topic-only",
      summary: `Cross-cutting repo conventions and observability contracts (topic ${i + 1})`,
    });
  }

  for (let i = 0; i < cfg.operationalDocs; i++) {
    const kind = i % 2 === 0 ? "verification" : "deployment";
    const rel = `project_context/ops/${kind}/runbook-${i + 1}.md`;
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    const body = buildOperationalDoc(kind, i + 1);
    writeFileSync(path.join(dir, rel), body, "utf8");
    allBodies.push(body);
    contextEntries.push({
      path: rel,
      role: kind,
      read_policy: "on-demand",
      summary: `Manual ${kind} checklist and rollback criteria for release slice ${i + 1}`,
    });
  }

  const toml = [];
  if (defaultFiles.length > 0) {
    toml.push(`default_files = [${defaultFiles.map((f) => JSON.stringify(f)).join(", ")}]`, "");
  }
  for (const e of contextEntries) {
    toml.push("[[context]]");
    toml.push(`path = ${JSON.stringify(e.path)}`);
    toml.push(`role = ${JSON.stringify(e.role)}`);
    toml.push(`read_policy = ${JSON.stringify(e.read_policy)}`);
    if (e.routing) toml.push(`routing = ${JSON.stringify(e.routing)}`);
    toml.push(`summary = ${JSON.stringify(e.summary)}`);
    if (e.owns) toml.push(`owns = [${e.owns.map((o) => JSON.stringify(o)).join(", ")}]`);
    toml.push("");
  }
  writeFileSync(path.join(dir, "project_context", "context.toml"), toml.join("\n"), "utf8");

  runCli(dir, ["sync"]);
  const doctorJson = JSON.parse(runCli(dir, ["doctor", "--json"]));
  const agentsBytes = readFileSync(path.join(dir, "AGENTS.md")).length;
  const manifestBytes = readFileSync(path.join(dir, "project_context", "context.toml")).length;
  const totalCorpusBytes = allBodies.reduce((s, b) => s + Buffer.byteLength(b, "utf8"), 0);
  const flatAgentsBytes = 400 + totalCorpusBytes;
  const flatLostPct =
    flatAgentsBytes > AGY_CAP_BYTES
      ? Math.round(((flatAgentsBytes - AGY_CAP_BYTES) / flatAgentsBytes) * 100)
      : 0;

  let matchedBodyBytes = totalCorpusBytes;
  if (sampleTarget) {
    const forJson = JSON.parse(
      runCli(dir, ["context", "for", sampleTarget, "--with-defaults", "--json"]),
    );
    matchedBodyBytes = forJson.total_bytes ?? 0;
  }

  const inlineMap = doctorJson.inline_index ?? {};
  const hasOnDemand = cfg.codeModuleDocs + cfg.operationalDocs + cfg.topicDocs > 0;
  const tier =
    inlineMap.state === "active"
      ? inlineMap.tier
      : !hasOnDemand
        ? "none"
        : inlineMap.state ?? "omitted";
  const isThreeLayer = cfg.inlineIndex === false || tier === "outline" || inlineMap.state !== "active";

  return {
    id: cfg.id,
    label: cfg.label,
    mode: cfg.inlineIndex === false ? "3-layer" : "auto",
    docCount: allBodies.length,
    totalCorpusBytes,
    flatAgentsBytes,
    flatSurvives24KB: flatAgentsBytes <= AGY_CAP_BYTES,
    flatLostPct,
    agentsBytes,
    mapBytes: inlineMap.block_bytes ?? 0,
    manifestBytes,
    tier,
    deferredOps: inlineMap.deferred_operational_count ?? 0,
    tcSurvives24KB: agentsBytes <= AGY_CAP_BYTES,
    matchedBodyBytes,
    matchedBodyPct: Math.round((matchedBodyBytes / totalCorpusBytes) * 100),
    targetedTotalBytes:
      agentsBytes + (hasOnDemand && isThreeLayer ? manifestBytes : 0) + matchedBodyBytes,
    hops: !hasOnDemand ? "1 (defaults)" : isThreeLayer ? "2 (3-layer)" : "1 (2-layer)",
  };
}

function measureThisRepo() {
  const doctorJson = JSON.parse(runCli(REPO_ROOT, ["doctor", "--json"]));
  const forJson = JSON.parse(
    runCli(REPO_ROOT, ["context", "for", "packages/ty-context/src/lib/init.ts", "--with-defaults", "--json"]),
  );
  const agentsBytes = readFileSync(path.join(REPO_ROOT, "AGENTS.md")).length;
  const manifestBytes = readFileSync(path.join(REPO_ROOT, "project_context", "context.toml")).length;
  const totalCorpusBytes =
    (doctorJson.default_footprint?.total_bytes ?? 0) +
    (doctorJson.on_demand_summary?.total_bytes ?? 0);
  const docCount =
    (doctorJson.default_footprint?.file_count ?? 0) +
    (doctorJson.on_demand_summary?.file_count ?? 0);
  const flatAgentsBytes = 400 + totalCorpusBytes;
  return {
    id: "self-repo",
    label: "This repo (init.ts)",
    mode: "auto",
    docCount,
    totalCorpusBytes,
    flatAgentsBytes,
    flatSurvives24KB: flatAgentsBytes <= AGY_CAP_BYTES,
    flatLostPct:
      flatAgentsBytes > AGY_CAP_BYTES
        ? Math.round(((flatAgentsBytes - AGY_CAP_BYTES) / flatAgentsBytes) * 100)
        : 0,
    agentsBytes,
    mapBytes: doctorJson.inline_index?.block_bytes ?? 0,
    manifestBytes,
    tier: doctorJson.inline_index?.tier ?? "none",
    deferredOps: doctorJson.inline_index?.deferred_operational_count ?? 0,
    tcSurvives24KB: agentsBytes <= AGY_CAP_BYTES,
    matchedBodyBytes: forJson.total_bytes ?? 0,
    matchedBodyPct: Math.round(((forJson.total_bytes ?? 0) / totalCorpusBytes) * 100),
    targetedTotalBytes: agentsBytes + (forJson.total_bytes ?? 0),
    hops: "1 (2-layer)",
  };
}

const tempRoot = mkdtempSync(path.join(os.tmpdir(), "ty-context-layer1-"));
try {
  const scenarios = [
    { id: "s04-small", label: "Small (4 docs, defaults)", defaultDocs: 4, codeModuleDocs: 0, operationalDocs: 0, topicDocs: 0 },
    { id: "s20-sweet", label: "Sweet Spot (20 docs)", defaultDocs: 2, codeModuleDocs: 14, operationalDocs: 3, topicDocs: 1 },
    { id: "s65-growing", label: "Growing (65 docs)", defaultDocs: 2, codeModuleDocs: 45, operationalDocs: 16, topicDocs: 2 },
    { id: "s95-large", label: "Large (95 docs)", defaultDocs: 2, codeModuleDocs: 72, operationalDocs: 19, topicDocs: 2 },
    { id: "s130-xlarge", label: "Very Large (130 docs)", defaultDocs: 2, codeModuleDocs: 105, operationalDocs: 20, topicDocs: 3 },
  ];
  const rows = [measureThisRepo()];
  for (const s of scenarios) {
    rows.push(measureScenario(tempRoot, { ...s, inlineIndex: true }));
    if (s.id === "s20-sweet") {
      rows.push(measureScenario(tempRoot, { ...s, inlineIndex: false }));
    }
  }
  console.log(JSON.stringify(rows, null, 2));
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
