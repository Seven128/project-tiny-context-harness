import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadContextCatalog } from "../../packages/ty-context/dist/lib/context-catalog/catalog-load.js";
import {
  buildContextIndex,
  matchOwnPattern,
  resolveContextForTargets,
} from "../../packages/ty-context/dist/lib/context-catalog/catalog-index.js";
import { inspectContext } from "../../packages/ty-context/dist/lib/context-inspect/context-inspect.js";
import { registerContext } from "../../packages/ty-context/dist/lib/context-register/context-register.js";
import { runValidator } from "../../packages/ty-context/dist/lib/validators.js";

const repository = fileURLToPath(new URL("../..", import.meta.url));
const cli = path.join(repository, "packages", "ty-context", "dist", "cli.js");

async function createProgressiveProject(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "tiny-progressive-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "project_context", "areas", "payments"), {
    recursive: true,
  });
  await mkdir(path.join(root, "src", "payments", "recovery"), {
    recursive: true,
  });
  await mkdir(path.join(root, "src", "auth"), { recursive: true });
  await writeFile(
    path.join(root, "project_context", "global.md"),
    "# Global\n\nDurable project goals.\n",
  );
  await writeFile(
    path.join(root, "project_context", "areas", "payments.md"),
    "# Payments Area\n\nOwns billing and settlement.\n",
  );
  await writeFile(
    path.join(root, "project_context", "areas", "payments", "recovery.md"),
    "# Payment Recovery\n\nIdempotency and webhook retry rules.\n",
  );
  await writeFile(
    path.join(root, "project_context", "areas", "payments", "unregistered.md"),
    "# Unregistered Note\n",
  );
  await writeFile(
    path.join(root, "project_context", "context.toml"),
    `[[areas]]
id = "payments"
root = "src/payments"
context = "project_context/areas/payments.md"
kind = "service"
default = false
summary = "Payment lifecycle and provider boundaries"

[[context]]
path = "project_context/areas/payments/recovery.md"
role = "domain"
read_policy = "on-demand"
summary = "Idempotency keys and webhook retry rules"
owns = ["src/payments/recovery/**", "src/payments/webhook-*.ts"]
triggers = ["payment recovery", "webhook retry"]
`,
  );
  return root;
}

test("matchOwnPattern supports exact files, prefixes, globs and ancestor directory queries", () => {
  assert.equal(matchOwnPattern("src/payments/**", "src/payments/recovery/job.ts"), true);
  assert.equal(matchOwnPattern("src/payments/**", "src/payments"), true);
  assert.equal(matchOwnPattern("src/payments/**", "src"), true);
  assert.equal(matchOwnPattern("src/payments/webhook-*.ts", "src/payments/webhook-stripe.ts"), true);
  assert.equal(matchOwnPattern("src/payments/webhook-*.ts", "src/payments/ledger.ts"), false);
  assert.equal(matchOwnPattern("src/payments/recovery", "src/payments/recovery/a.ts"), true);
  assert.equal(matchOwnPattern("src/payments/recovery", "src/payments/other/a.ts"), false);
});

test("context list --index outputs compact L1 map and reports defaults, on-demand and unregistered files", async (t) => {
  const root = await createProgressiveProject(t);
  const catalog = await loadContextCatalog(root);
  const index = buildContextIndex(catalog);

  assert.equal(index.complete, true);
  assert.equal(index.default_count, 1);
  assert.equal(index.total_count, 4);
  const recovery = index.entries.find(
    (entry) => entry.path === "project_context/areas/payments/recovery.md",
  );
  assert.equal(recovery?.summary, "Idempotency keys and webhook retry rules");
  assert.deepEqual(recovery?.owns, [
    "src/payments/recovery/**",
    "src/payments/webhook-*.ts",
  ]);
  assert.ok((recovery?.est_tokens ?? 0) > 0);

  const jsonCli = spawnSync(
    process.execPath,
    [cli, "context", "list", "--index", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(jsonCli.status, 0, jsonCli.stderr);
  assert.equal(JSON.parse(jsonCli.stdout).total_count, 4);

  const textCli = spawnSync(
    process.execPath,
    [cli, "context", "list", "--index"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(textCli.status, 0, textCli.stderr);
  assert.match(textCli.stdout, /Default Context \(1 files,/);
  assert.match(textCli.stdout, /On-demand Context \(2 files\):/);
  assert.match(textCli.stdout, /Unregistered Context \(1 files\):/);
  assert.match(textCli.stdout, /Idempotency keys and webhook retry rules/);
});

test("context for resolves specific owns before broader area roots and supports --query and --with-defaults", async (t) => {
  const root = await createProgressiveProject(t);
  const catalog = await loadContextCatalog(root);

  const byPath = resolveContextForTargets(catalog, {
    targets: ["src/payments/recovery/retry.ts"],
  });
  assert.equal(byPath.complete, true);
  assert.deepEqual(
    byPath.matches.map((match) => match.entry.path),
    [
      "project_context/areas/payments/recovery.md",
      "project_context/areas/payments.md",
    ],
  );
  assert.ok(byPath.matches[0].reasons.includes("owns:src/payments/recovery/**"));
  assert.ok(byPath.matches[1].reasons.includes("area_root:src/payments"));

  const withDefaults = resolveContextForTargets(catalog, {
    targets: ["src/payments/webhook-adyen.ts"],
    with_defaults: true,
  });
  assert.ok(
    withDefaults.matches.some(
      (match) => match.entry.path === "project_context/global.md" && match.in_default,
    ),
  );

  const byQuery = spawnSync(
    process.execPath,
    [cli, "context", "for", "--query", "idempotency", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(byQuery.status, 0, byQuery.stderr);
  const parsedQuery = JSON.parse(byQuery.stdout);
  assert.deepEqual(
    parsedQuery.matches.map((match) => match.entry.path),
    ["project_context/areas/payments/recovery.md"],
  );

  const badTarget = spawnSync(
    process.execPath,
    [cli, "context", "for", "../outside.ts"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(badTarget.status, 2);
});

test("owns path safety validation rejects parent traversal and absolute patterns", async (t) => {
  const root = await createProgressiveProject(t);
  await writeFile(
    path.join(root, "project_context", "context.toml"),
    `[[context]]
path = "project_context/areas/payments/recovery.md"
role = "domain"
read_policy = "on-demand"
owns = ["../escape/**", "/etc/passwd"]
`,
  );
  const report = await runValidator(root, "validate-context");
  const errors = report.errors.join("\n");
  assert.match(errors, /owns pattern must not contain '\.\.'/);
  assert.match(errors, /owns pattern must be relative/);

  const cliIndex = spawnSync(
    process.execPath,
    [cli, "context", "list", "--index", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(cliIndex.status, 3);
  assert.equal(JSON.parse(cliIndex.stdout).complete, false);
});

test("context register and context inspect preserve summary and owns losslessly", async (t) => {
  const root = await createProgressiveProject(t);
  const target = "project_context/areas/payments/unregistered.md";
  const applied = await registerContext({
    project_root: root,
    context_path: target,
    role: "contract",
    read_policy: "on-demand",
    summary: "Settlement reconciliation contract",
    owns: ["src/payments/reconcile/**"],
    apply: true,
  });
  assert.equal(applied.applied, true);
  assert.match(applied.manifest.diff, /\+summary = "Settlement reconciliation contract"/);
  assert.match(applied.manifest.diff, /\+owns = \["src\/payments\/reconcile\/\*\*"\]/);

  const inspected = await inspectContext({
    project_root: root,
    context_path: target,
  });
  assert.equal(inspected.summary, "Settlement reconciliation contract");
  assert.deepEqual(inspected.owns, ["src/payments/reconcile/**"]);
  assert.equal(inspected.routing, null);

  // Registering with routing = "topic-only" works cleanly and suppresses unowned advisory.
  const topicTarget = "project_context/areas/payments/overview.md";
  await writeFile(path.join(root, topicTarget), "# Overview\nCross-cutting summary.\n");
  const topicApplied = await registerContext({
    project_root: root,
    context_path: topicTarget,
    role: "architecture",
    read_policy: "on-demand",
    routing: "topic-only",
    summary: "Cross-cutting payment architecture overview",
    apply: true,
  });
  assert.equal(topicApplied.applied, true);
  assert.match(topicApplied.manifest.diff, /\+routing = "topic-only"/);
  const topicInspected = await inspectContext({
    project_root: root,
    context_path: topicTarget,
  });
  assert.equal(topicInspected.routing, "topic-only");
  assert.equal(
    topicInspected.advisories.some((a) => a.code === "unowned_on_demand_node"),
    false,
  );
  await assert.rejects(
    registerContext({
      project_root: root,
      context_path: "project_context/areas/payments/conflict.md",
      role: "architecture",
      routing: "topic-only",
      owns: ["src/payments/**"],
    }),
    /cannot combine --routing topic-only with --owns/,
  );

  // Archived Context is skipped by path/query lookup, while direct path targeting still resolves it.
  const archiveTarget = "project_context/areas/payments/legacy.md";
  await writeFile(path.join(root, archiveTarget), "# Legacy\nOld paused rules.\n");
  await registerContext({
    project_root: root,
    context_path: archiveTarget,
    role: "archive",
    read_policy: "on-demand",
    owns: ["src/legacy/**"],
    summary: "Legacy paused payment engine",
    apply: true,
  });
  const catalogWithArchive = await loadContextCatalog(root);
  const byLegacyPath = resolveContextForTargets(catalogWithArchive, {
    targets: ["src/legacy/old.ts"],
  });
  assert.equal(
    byLegacyPath.matches.some((m) => m.entry.path === archiveTarget),
    false,
  );
  const byLegacyQuery = resolveContextForTargets(catalogWithArchive, {
    queries: ["paused payment"],
  });
  assert.equal(
    byLegacyQuery.matches.some((m) => m.entry.path === archiveTarget),
    false,
  );
  const byDirectPath = resolveContextForTargets(catalogWithArchive, {
    targets: [archiveTarget],
  });
  assert.deepEqual(
    byDirectPath.matches.map((m) => m.entry.path),
    [archiveTarget],
  );
});

test("source repository dogfoods L1 index and path lookup cleanly", () => {
  const res = spawnSync(
    process.execPath,
    [cli, "context", "for", "packages/ty-context/src/lib/doctor.ts", "--json"],
    { cwd: repository, encoding: "utf8", windowsHide: true },
  );
  assert.equal(res.status, 0, res.stderr);
  const payload = JSON.parse(res.stdout);
  assert.equal(payload.complete, true);
  assert.equal(
    payload.matches[0]?.entry.path,
    "project_context/areas/harness-package/contracts/workflow-contract.md",
  );
});

function runGit(cwd, args) {
  const res = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
  });
  assert.equal(res.status, 0, `git ${args.join(" ")} failed:\n${res.stdout}\n${res.stderr}`);
  return res.stdout;
}

test("context for --git-diff, --staged, and --base resolve owning Context deterministically", async (t) => {
  const root = await createProgressiveProject(t);
  await writeFile(path.join(root, "src", "payments", "recovery", "retry.ts"), "export const retries = 3;\n");
  await writeFile(path.join(root, "src", "auth", "login.ts"), "export const ok = true;\n");

  // Non-git directory fails closed rather than returning empty.
  const notGit = spawnSync(
    process.execPath,
    [cli, "context", "for", "--git-diff"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(notGit.status, 5);

  runGit(root, ["init", "-b", "main"]);
  runGit(root, ["add", "."]);
  runGit(root, ["commit", "-m", "initial"]);

  // Clean working tree returns 0 with empty changed_paths.
  const cleanJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "--git-diff", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(cleanJson.status, 0, cleanJson.stderr);
  const cleanPayload = JSON.parse(cleanJson.stdout);
  assert.equal(cleanPayload.complete, true);
  assert.deepEqual(cleanPayload.git_diff, {
    mode: "working-tree",
    base: null,
    changed_paths: [],
  });
  assert.deepEqual(cleanPayload.matches, []);

  // Modify a tracked file and add an untracked file; --git-diff catches both.
  await writeFile(path.join(root, "src", "payments", "recovery", "retry.ts"), "export const retries = 5;\n");
  await writeFile(path.join(root, "src", "payments", "webhook-stripe.ts"), "export const stripe = true;\n");

  const workingJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "--git-diff", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(workingJson.status, 0, workingJson.stderr);
  const workingPayload = JSON.parse(workingJson.stdout);
  assert.deepEqual(workingPayload.git_diff.changed_paths, [
    "src/payments/recovery/retry.ts",
    "src/payments/webhook-stripe.ts",
  ]);
  assert.deepEqual(
    workingPayload.matches.map((match) => match.entry.path),
    [
      "project_context/areas/payments/recovery.md",
      "project_context/areas/payments.md",
    ],
  );

  // Text mode prints scanned count and review reminder.
  const workingText = spawnSync(
    process.execPath,
    [cli, "context", "for", "--git-diff"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(workingText.status, 0, workingText.stderr);
  assert.match(workingText.stdout, /Scanned 2 changed path\(s\) from git diff\./);
  assert.match(workingText.stdout, /Review these Context owners/);

  // --staged only sees staged files, ignoring unstaged working-tree edits.
  runGit(root, ["add", "src/payments/webhook-stripe.ts"]);
  const stagedJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "--staged", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(stagedJson.status, 0, stagedJson.stderr);
  const stagedPayload = JSON.parse(stagedJson.stdout);
  assert.equal(stagedPayload.git_diff.mode, "staged");
  assert.deepEqual(stagedPayload.git_diff.changed_paths, [
    "src/payments/webhook-stripe.ts",
  ]);
  assert.equal(
    stagedPayload.matches[0]?.entry.path,
    "project_context/areas/payments/recovery.md",
  );

  // --base <ref> resolves committed branch changes against base ref.
  runGit(root, ["checkout", "-b", "feature/payments"]);
  runGit(root, ["add", "."]);
  runGit(root, ["commit", "-m", "update payments"]);
  const baseJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "--base", "main", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(baseJson.status, 0, baseJson.stderr);
  const basePayload = JSON.parse(baseJson.stdout);
  assert.deepEqual(basePayload.git_diff, {
    mode: "base",
    base: "main",
    changed_paths: [
      "src/payments/recovery/retry.ts",
      "src/payments/webhook-stripe.ts",
    ],
  });
  assert.equal(
    basePayload.matches[0]?.entry.path,
    "project_context/areas/payments/recovery.md",
  );

  // Invalid combinations and option-like refs fail cleanly.
  const comboErr = spawnSync(
    process.execPath,
    [cli, "context", "for", "--staged", "--base", "main"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(comboErr.status, 2);

  const badRef = spawnSync(
    process.execPath,
    [cli, "context", "for", "--base", "--bad"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(badRef.status, 2);
});

test("context for surfaces oversized match reading advisories and broad-fallback/unowned target blind spots", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "tiny-context-for-advisory-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "project_context", "miniapp"), { recursive: true });
  await writeFile(path.join(root, "project_context", "global.md"), "# Global\n");
  await writeFile(
    path.join(root, "project_context", "miniapp", "root.md"),
    `# Miniapp Root\n${"r".repeat(12_000)}\n`,
  );
  await writeFile(
    path.join(root, "project_context", "miniapp", "sky.md"),
    `# Sky Module\n${"k".repeat(48_000)}\n`,
  );
  await writeFile(
    path.join(root, "project_context", "context.toml"),
    `[[areas]]
id = "main"
root = "."
context = "project_context/miniapp/root.md"
kind = "app"
default = false

[[context]]
path = "project_context/miniapp/sky.md"
role = "subdomain"
read_policy = "on-demand"
summary = "Sky rendering and memory boundaries"
owns = ["apps/miniapp/src/sky/**"]
`,
  );

  // Add a broad parent wildcard owner so we can test broad-fallback vs direct root file.
  await writeFile(
    path.join(root, "project_context", "miniapp", "shell.md"),
    `# Miniapp Shell\n${"h".repeat(10_000)}\n`,
  );
  await writeFile(
    path.join(root, "project_context", "context.toml"),
    `[[areas]]
id = "main"
root = "."
context = "project_context/miniapp/root.md"
kind = "app"
default = false

[[context]]
path = "project_context/miniapp/shell.md"
role = "subdomain"
read_policy = "on-demand"
summary = "Miniapp package shell"
owns = ["apps/miniapp/**"]

[[context]]
path = "project_context/miniapp/sky.md"
role = "subdomain"
read_policy = "on-demand"
summary = "Sky rendering and memory boundaries"
owns = ["apps/miniapp/src/sky/**"]
`,
  );

  // 1. Oversized match (>= 45KB) + aggregate match set (> 32KB)
  const skyText = spawnSync(
    process.execPath,
    [cli, "context", "for", "apps/miniapp/src/sky/render.ts"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(skyText.status, 0, skyText.stderr);
  assert.match(skyText.stdout, /\[large; >45KB read window\]/);
  assert.match(skyText.stdout, /advisory:.*exceeding a typical single-read window/);
  assert.match(skyText.stdout, /advisory:.*Matched Context totals/);
  assert.doesNotMatch(skyText.stdout, /fell back only to broad ownership/);

  // 2. Nested uncovered sibling directory falls back only to broad owns:apps/miniapp/**
  const broadJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "apps/miniapp/src/content/events.ts", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(broadJson.status, 0, broadJson.stderr);
  const broadPayload = JSON.parse(broadJson.stdout);
  assert.ok(broadPayload.total_bytes > 0);
  assert.ok(broadPayload.total_est_tokens > 0);
  assert.ok(
    broadPayload.advisories.some(
      (advisory) =>
        advisory.code === "broad_fallback_target" &&
        advisory.targets?.includes("apps/miniapp/src/content/events.ts"),
    ),
  );

  // 3. Direct file directly inside apps/miniapp/ does NOT trigger broad_fallback_target
  const rootFileJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "apps/miniapp/app.json", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(rootFileJson.status, 0, rootFileJson.stderr);
  assert.equal(
    JSON.parse(rootFileJson.stdout).advisories.some(
      (advisory) => advisory.code === "broad_fallback_target",
    ),
    false,
  );

  // 4. Path matching only root area "." triggers unowned_target
  const unownedJson = spawnSync(
    process.execPath,
    [cli, "context", "for", "scripts/orphan.ts", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(unownedJson.status, 0, unownedJson.stderr);
  assert.ok(
    JSON.parse(unownedJson.stdout).advisories.some(
      (advisory) =>
        advisory.code === "unowned_target" &&
        advisory.targets?.includes("scripts/orphan.ts"),
    ),
  );
});
