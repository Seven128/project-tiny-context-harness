import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runInit } from "../../packages/ty-context/dist/lib/init.js";
import {
  installPackagedSkills,
  isReservedSkillLocalPath,
  listPackagedSkills,
  updatePackagedSkills,
} from "../../packages/ty-context/dist/lib/skills.js";

const repository = fileURLToPath(new URL("../..", import.meta.url));
const cli = path.join(repository, "packages", "ty-context", "dist", "cli.js");
const EXPECTED_SKILLS = [
  "design-resource",
  "development-execution",
  "durable-goal",
  "handoff",
  "solution-research",
];

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "tiny-skill-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await runInit(root, { adopt: false, force: false });
  return root;
}

test("all 5 packaged skills have valid frontmatter, local/ adapter protocol, no upstream local/ files, and zero broken internal links", async () => {
  const result = await listPackagedSkills(repository);
  assert.deepEqual(
    result.skills.map((skill) => skill.name),
    EXPECTED_SKILLS,
  );
  for (const skill of result.skills) {
    assert.ok(skill.description.length > 20, `${skill.name} description`);
    assert.ok(skill.files.includes("SKILL.md"), `${skill.name} SKILL.md`);
    assert.ok(
      skill.files.every((file) => !isReservedSkillLocalPath(file)),
      `${skill.name} must not ship files under local/`,
    );
    const skillRoot = path.join(
      repository,
      "packages/ty-context/assets/skills",
      skill.name,
    );
    const entryContent = await readFile(path.join(skillRoot, "SKILL.md"), "utf8");
    assert.match(entryContent, /Project-local adapter \(`local\/`\)/, `${skill.name} local/ protocol`);
    for (const rel of skill.files.filter((file) => file.endsWith(".md"))) {
      const fullPath = path.join(skillRoot, rel);
      const content = await readFile(fullPath, "utf8");
      const linkPattern = /\[[^\]]+\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g;
      for (const match of content.matchAll(linkPattern)) {
        const destination = match[1];
        if (/^[a-z][a-z\d+.-]*:/i.test(destination)) continue;
        const resolved = path.resolve(path.dirname(fullPath), destination);
        await readFile(resolved, "utf8");
      }
    }
  }
});

test("skill install supports dry-run, fail-closed collision, and overwrite preserving local/**", async (t) => {
  const root = await fixture(t);

  const beforeList = await listPackagedSkills(root, { target: ".agents/skills" });
  assert.ok(beforeList.skills.every((skill) => !skill.installed && skill.local_files.length === 0));

  const dryRun = await installPackagedSkills(root, {
    names: ["solution-research", "handoff"],
    target: ".agents/skills",
    dry_run: true,
  });
  assert.equal(dryRun.dry_run, true);
  assert.deepEqual(
    dryRun.results.map((entry) => [entry.name, entry.action]),
    [
      ["solution-research", "planned"],
      ["handoff", "planned"],
    ],
  );
  const afterDryRun = await listPackagedSkills(root, { target: ".agents/skills" });
  assert.ok(afterDryRun.skills.every((skill) => !skill.installed));

  const installed = await installPackagedSkills(root, {
    names: ["solution-research"],
    target: ".agents/skills",
  });
  assert.equal(installed.results[0].action, "installed");

  const skillDir = path.join(root, ".agents/skills/solution-research");
  const skillFile = path.join(skillDir, "SKILL.md");
  const extraFile = path.join(skillDir, "stale.md");
  const localAdapter = path.join(skillDir, "local/adapter.md");
  const localNested = path.join(skillDir, "local/nested/budgets.md");
  await writeFile(skillFile, "# Custom local edit\n");
  await writeFile(extraFile, "stale\n");
  await mkdir(path.dirname(localNested), { recursive: true });
  await writeFile(localAdapter, "# Project-specific research adapter\n");
  await writeFile(localNested, "budget = 500\n");

  const withLocalList = await listPackagedSkills(root, { target: ".agents/skills" });
  const srInfo = withLocalList.skills.find((entry) => entry.name === "solution-research");
  assert.deepEqual(srInfo?.local_files, ["local/adapter.md", "local/nested/budgets.md"]);

  await assert.rejects(
    installPackagedSkills(root, {
      names: ["solution-research"],
      target: ".agents/skills",
    }),
    /skill_already_exists/,
  );
  assert.equal(await readFile(skillFile, "utf8"), "# Custom local edit\n");

  const overwritten = await installPackagedSkills(root, {
    names: ["solution-research"],
    target: ".agents/skills",
    overwrite: true,
  });
  assert.equal(overwritten.results[0].action, "overwritten");
  assert.deepEqual(overwritten.results[0].preserved_local, [
    "local/adapter.md",
    "local/nested/budgets.md",
  ]);
  assert.match(await readFile(skillFile, "utf8"), /# Solution research/);
  await assert.rejects(readFile(extraFile), { code: "ENOENT" });
  assert.equal(await readFile(localAdapter, "utf8"), "# Project-specific research adapter\n");
  assert.equal(await readFile(localNested, "utf8"), "budget = 500\n");
});

test("skill update refreshes installed skills only, preserves local/** and unrelated project skills", async (t) => {
  const root = await fixture(t);

  const emptyUpdate = await updatePackagedSkills(root, { target: ".agents/skills" });
  assert.deepEqual(emptyUpdate.results, []);
  assert.deepEqual(emptyUpdate.skipped_not_installed, EXPECTED_SKILLS);

  await installPackagedSkills(root, {
    names: ["design-resource", "handoff"],
    target: ".agents/skills",
  });

  const designDir = path.join(root, ".agents/skills/design-resource");
  const customSkillFile = path.join(root, ".agents/skills/my-project-skill/SKILL.md");
  await mkdir(path.join(designDir, "local/sub"), { recursive: true });
  await mkdir(path.dirname(customSkillFile), { recursive: true });
  await writeFile(path.join(designDir, "SKILL.md"), "# Outdated upstream\n");
  await writeFile(path.join(designDir, "references/obsolete.md"), "old\n");
  await writeFile(path.join(designDir, "local/adapter.md"), "# Starward adapter\n");
  await writeFile(path.join(designDir, "local/sub/tokens.md"), "tokens\n");
  await writeFile(customSkillFile, "# Unrelated custom skill\n");

  const dryUpdate = await updatePackagedSkills(root, {
    target: ".agents/skills",
    dry_run: true,
  });
  assert.equal(dryUpdate.dry_run, true);
  assert.deepEqual(
    dryUpdate.results.map((entry) => [entry.name, entry.action, entry.preserved_local]),
    [
      ["design-resource", "planned", ["local/adapter.md", "local/sub/tokens.md"]],
      ["handoff", "planned", []],
    ],
  );
  assert.equal(await readFile(path.join(designDir, "SKILL.md"), "utf8"), "# Outdated upstream\n");

  const updated = await updatePackagedSkills(root, { target: ".agents/skills" });
  assert.deepEqual(
    updated.results.map((entry) => [entry.name, entry.action]),
    [
      ["design-resource", "updated"],
      ["handoff", "updated"],
    ],
  );
  assert.deepEqual(updated.skipped_not_installed, [
    "development-execution",
    "durable-goal",
    "solution-research",
  ]);
  assert.match(await readFile(path.join(designDir, "SKILL.md"), "utf8"), /# UI\/UX design and design resources/);
  await assert.rejects(readFile(path.join(designDir, "references/obsolete.md")), { code: "ENOENT" });
  assert.equal(await readFile(path.join(designDir, "local/adapter.md"), "utf8"), "# Starward adapter\n");
  assert.equal(await readFile(path.join(designDir, "local/sub/tokens.md"), "utf8"), "tokens\n");
  assert.equal(await readFile(customSkillFile, "utf8"), "# Unrelated custom skill\n");

  await assert.rejects(
    updatePackagedSkills(root, {
      names: ["durable-goal"],
      target: ".agents/skills",
    }),
    /skill_not_installed/,
  );

  const cliUpdate = spawnSync(
    process.execPath,
    [cli, "skill", "update", "design-resource", "--target", ".agents/skills", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(cliUpdate.status, 0, cliUpdate.stderr);
  const parsed = JSON.parse(cliUpdate.stdout);
  assert.equal(parsed.results.length, 1);
  assert.deepEqual(parsed.results[0].preserved_local, ["local/adapter.md", "local/sub/tokens.md"]);
});

test("skill CLI rejects unknown names, escaping targets, and symlink targets", async (t) => {
  const root = await fixture(t);

  const listCli = spawnSync(
    process.execPath,
    [cli, "skill", "list", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(listCli.status, 0, listCli.stderr);
  assert.equal(JSON.parse(listCli.stdout).skills.length, 5);

  const badName = spawnSync(
    process.execPath,
    [cli, "skill", "install", "nonexistent-skill"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(badName.status, 2);

  const badUpdateName = spawnSync(
    process.execPath,
    [cli, "skill", "update", "nonexistent-skill"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(badUpdateName.status, 2);

  const escapingTarget = spawnSync(
    process.execPath,
    [cli, "skill", "install", "--all", "--target", "../outside"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(escapingTarget.status, 2);

  const outside = await mkdtemp(path.join(os.tmpdir(), "tiny-skill-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await mkdir(path.join(root, ".agents"), { recursive: true });
  await symlink(
    outside,
    path.join(root, ".agents/skills"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(
    installPackagedSkills(root, {
      names: ["handoff"],
      target: ".agents/skills",
    }),
    /skill_target_symlink_forbidden/,
  );
});
