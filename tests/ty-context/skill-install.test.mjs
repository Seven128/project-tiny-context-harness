import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runInit } from "../../packages/ty-context/dist/lib/init.js";
import {
  SKILL_PROVENANCE_FILE,
  installPackagedSkills,
  isReservedSkillLocalPath,
  isSkillProvenancePath,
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

test("all 5 packaged skills have valid frontmatter, local/ adapter protocol, no reserved upstream files, and zero broken internal links", async () => {
  const result = await listPackagedSkills(repository);
  assert.deepEqual(
    result.skills.map((skill) => skill.name),
    EXPECTED_SKILLS,
  );
  for (const skill of result.skills) {
    assert.ok(skill.description.length > 20, `${skill.name} description`);
    assert.ok(skill.files.includes("SKILL.md"), `${skill.name} SKILL.md`);
    assert.ok(
      skill.files.every((file) => !isReservedSkillLocalPath(file) && !isSkillProvenancePath(file)),
      `${skill.name} must not ship files under local/ or ${SKILL_PROVENANCE_FILE}`,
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

test("unmanaged same-name project skill is never misreported as managed or overwritten/pruned by skill update", async (t) => {
  const root = await fixture(t);
  const pkgVersion = JSON.parse(
    await readFile(path.join(repository, "packages/ty-context/package.json"), "utf8"),
  ).version;

  // Reproduce consumer repo with a private project-authored solution-research skill (no provenance manifest).
  const privateDir = path.join(root, ".agents/skills/solution-research");
  await mkdir(path.join(privateDir, "agents"), { recursive: true });
  await mkdir(path.join(privateDir, "local"), { recursive: true });
  await writeFile(path.join(privateDir, "SKILL.md"), "# 项目私有方案调研 Skill\n");
  await writeFile(path.join(privateDir, "agents/openai.yaml"), "display_name: Private Research\n");
  await writeFile(path.join(privateDir, "local/notes.md"), "keep me\n");

  const listed = await listPackagedSkills(root, { target: ".agents/skills" });
  const sr = listed.skills.find((entry) => entry.name === "solution-research");
  assert.equal(sr?.state, "unmanaged");
  assert.equal(sr?.installed, false);
  assert.equal(sr?.installed_version, undefined);
  assert.deepEqual(sr?.local_files, ["local/notes.md"]);

  // Bulk update (both default and --overwrite) MUST skip unmanaged directories untouched.
  for (const overwrite of [false, true]) {
    const bulk = await updatePackagedSkills(root, {
      target: ".agents/skills",
      overwrite,
    });
    assert.deepEqual(bulk.results, []);
    assert.deepEqual(bulk.skipped_unmanaged, ["solution-research"]);
    assert.equal(await readFile(path.join(privateDir, "SKILL.md"), "utf8"), "# 项目私有方案调研 Skill\n");
    assert.equal(
      await readFile(path.join(privateDir, "agents/openai.yaml"), "utf8"),
      "display_name: Private Research\n",
    );
  }

  // Explicit skill update MUST fail closed even with --overwrite.
  for (const overwrite of [false, true]) {
    await assert.rejects(
      updatePackagedSkills(root, {
        names: ["solution-research"],
        target: ".agents/skills",
        overwrite,
      }),
      /skill_unmanaged/,
    );
    assert.equal(
      await readFile(path.join(privateDir, "agents/openai.yaml"), "utf8"),
      "display_name: Private Research\n",
    );
  }

  // Plain skill install fails closed with explicit unmanaged diagnostic.
  await assert.rejects(
    installPackagedSkills(root, {
      names: ["solution-research"],
      target: ".agents/skills",
    }),
    /skill_already_exists_unmanaged/,
  );

  // Explicit takeover dry-run shows exact files to add/update/remove and preserved local/.
  const dryTakeover = await installPackagedSkills(root, {
    names: ["solution-research"],
    target: ".agents/skills",
    overwrite: true,
    dry_run: true,
  });
  assert.equal(dryTakeover.results[0].previous_state, "unmanaged");
  assert.deepEqual(dryTakeover.results[0].changes.updated, ["SKILL.md"]);
  assert.deepEqual(dryTakeover.results[0].changes.added, ["references/full-cost-framework.md"]);
  assert.deepEqual(dryTakeover.results[0].changes.removed, ["agents/openai.yaml"]);
  assert.deepEqual(dryTakeover.results[0].preserved_local, ["local/notes.md"]);
  // Dry-run wrote nothing.
  assert.equal(await readFile(path.join(privateDir, "SKILL.md"), "utf8"), "# 项目私有方案调研 Skill\n");

  // Explicit skill install --overwrite takes over, writes provenance, prunes stale non-local file, preserves local/.
  const takenOver = await installPackagedSkills(root, {
    names: ["solution-research"],
    target: ".agents/skills",
    overwrite: true,
  });
  assert.equal(takenOver.results[0].action, "overwritten");
  assert.equal(takenOver.results[0].previous_state, "unmanaged");
  assert.deepEqual(takenOver.results[0].changes.removed, ["agents/openai.yaml"]);
  assert.deepEqual(takenOver.results[0].preserved_local, ["local/notes.md"]);
  assert.match(await readFile(path.join(privateDir, "SKILL.md"), "utf8"), /# Solution research/);
  await assert.rejects(readFile(path.join(privateDir, "agents/openai.yaml")), { code: "ENOENT" });
  assert.equal(await readFile(path.join(privateDir, "local/notes.md"), "utf8"), "keep me\n");

  const afterTakeover = await listPackagedSkills(root, { target: ".agents/skills" });
  const managedSr = afterTakeover.skills.find((entry) => entry.name === "solution-research");
  assert.equal(managedSr?.state, "managed");
  assert.equal(managedSr?.installed, true);
  assert.equal(managedSr?.installed_version, pkgVersion);
});

test("managed skill tracks provenance across CRLF, detects drift as managed-modified, and protects edits unless --overwrite", async (t) => {
  const root = await fixture(t);

  const installed = await installPackagedSkills(root, {
    names: ["solution-research", "handoff"],
    target: ".agents/skills",
  });
  assert.equal(installed.results[0].action, "installed");
  assert.equal(installed.results[0].previous_state, "available");

  const skillDir = path.join(root, ".agents/skills/solution-research");
  const skillFile = path.join(skillDir, "SKILL.md");
  const refFile = path.join(skillDir, "references/full-cost-framework.md");
  const extraFile = path.join(skillDir, "stale.md");
  const localAdapter = path.join(skillDir, "local/adapter.md");
  const localNested = path.join(skillDir, "local/nested/budgets.md");
  const customSkillFile = path.join(root, ".agents/skills/my-project-skill/SKILL.md");

  await mkdir(path.dirname(localNested), { recursive: true });
  await mkdir(path.dirname(customSkillFile), { recursive: true });
  await writeFile(localAdapter, "# Project-specific research adapter\n");
  await writeFile(localNested, "budget = 500\n");
  await writeFile(customSkillFile, "# Unrelated custom skill\n");

  // Windows CRLF conversion on upstream files must NOT trigger false-positive managed-modified.
  const originalSkill = await readFile(skillFile, "utf8");
  await writeFile(skillFile, originalSkill.replace(/\r?\n/g, "\r\n"));
  const crlfList = await listPackagedSkills(root, { target: ".agents/skills" });
  const crlfSr = crlfList.skills.find((entry) => entry.name === "solution-research");
  assert.equal(crlfSr?.state, "managed");
  assert.equal(crlfSr?.drift, undefined);

  // Clean managed update succeeds without --overwrite and leaves unrelated skills + local/ intact.
  const cleanUpdate = await updatePackagedSkills(root, { target: ".agents/skills" });
  assert.deepEqual(
    cleanUpdate.results.map((entry) => [entry.name, entry.action]),
    [
      ["handoff", "updated"],
      ["solution-research", "updated"],
    ],
  );
  assert.deepEqual(cleanUpdate.skipped_unmanaged, []);
  assert.deepEqual(cleanUpdate.skipped_modified, []);
  assert.equal(await readFile(customSkillFile, "utf8"), "# Unrelated custom skill\n");

  // Introduce all 3 drift classes: modified upstream, missing upstream, extra non-local file.
  await writeFile(skillFile, "# Custom local edit\n");
  await unlink(refFile);
  await writeFile(extraFile, "extra user file\n");

  const modifiedList = await listPackagedSkills(root, { target: ".agents/skills" });
  const modSr = modifiedList.skills.find((entry) => entry.name === "solution-research");
  assert.equal(modSr?.state, "managed-modified");
  assert.deepEqual(modSr?.drift, {
    modified: ["SKILL.md"],
    missing: ["references/full-cost-framework.md"],
    extra: ["stale.md"],
  });

  // Bulk update without --overwrite updates clean handoff and skips modified solution-research safely.
  const safeBulk = await updatePackagedSkills(root, { target: ".agents/skills" });
  assert.deepEqual(safeBulk.results.map((entry) => entry.name), ["handoff"]);
  assert.equal(safeBulk.skipped_modified.length, 1);
  assert.equal(safeBulk.skipped_modified[0].name, "solution-research");
  assert.equal(await readFile(skillFile, "utf8"), "# Custom local edit\n");
  assert.equal(await readFile(extraFile, "utf8"), "extra user file\n");

  // Explicit update without --overwrite fails closed.
  await assert.rejects(
    updatePackagedSkills(root, {
      names: ["solution-research"],
      target: ".agents/skills",
    }),
    /skill_modified/,
  );

  // Explicit update with --overwrite refreshes upstream, restores missing ref, prunes stale.md, preserves local/**.
  const forcedUpdate = await updatePackagedSkills(root, {
    names: ["solution-research"],
    target: ".agents/skills",
    overwrite: true,
  });
  assert.equal(forcedUpdate.results[0].action, "updated");
  assert.equal(forcedUpdate.results[0].previous_state, "managed-modified");
  assert.deepEqual(forcedUpdate.results[0].changes.added, ["references/full-cost-framework.md"]);
  assert.deepEqual(forcedUpdate.results[0].changes.updated, ["SKILL.md"]);
  assert.deepEqual(forcedUpdate.results[0].changes.removed, ["stale.md"]);
  assert.deepEqual(forcedUpdate.results[0].preserved_local, [
    "local/adapter.md",
    "local/nested/budgets.md",
  ]);
  assert.match(await readFile(skillFile, "utf8"), /# Solution research/);
  assert.match(await readFile(refFile, "utf8"), /cost/i);
  await assert.rejects(readFile(extraFile), { code: "ENOENT" });
  assert.equal(await readFile(localAdapter, "utf8"), "# Project-specific research adapter\n");
  assert.equal(await readFile(localNested, "utf8"), "budget = 500\n");

  // Provenance manifest exists and skill returns to clean managed state.
  const provenance = JSON.parse(
    await readFile(path.join(skillDir, SKILL_PROVENANCE_FILE), "utf8"),
  );
  assert.equal(provenance.skill, "solution-research");
  assert.equal(provenance.managed_by, "project-tiny-context-harness");
  const afterForced = await listPackagedSkills(root, { target: ".agents/skills" });
  assert.equal(
    afterForced.skills.find((entry) => entry.name === "solution-research")?.state,
    "managed",
  );
});

test("skill CLI rejects unknown names, uninstalled explicit updates, escaping targets, and symlink targets", async (t) => {
  const root = await fixture(t);

  const listCli = spawnSync(
    process.execPath,
    [cli, "skill", "list", "--json"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.equal(listCli.status, 0, listCli.stderr);
  const parsedList = JSON.parse(listCli.stdout);
  assert.equal(parsedList.skills.length, 5);
  assert.ok(parsedList.skills.every((entry) => entry.state === "available"));

  const notInstalledUpdate = spawnSync(
    process.execPath,
    [cli, "skill", "update", "handoff"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  assert.notEqual(notInstalledUpdate.status, 0);
  assert.match(notInstalledUpdate.stderr, /skill_not_installed/);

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
